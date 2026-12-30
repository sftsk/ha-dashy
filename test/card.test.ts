import {afterEach, expect, it, vi} from "vitest";
import {DashyCard} from "../src/card";
import type {HassLike} from "../src/types";

const entity = (id: string, state: string, name=id) =>
  ({entity_id:id, state, attributes:{friendly_name:name}});
function mount() {
  const panel = new DashyCard();
  const hass: HassLike = {callService: vi.fn().mockResolvedValue(undefined), states:{
    "sensor.air":entity("sensor.air","21","<img src=x>"),
    "light.hall":entity("light.hall","off"),
    "scene.bed":entity("scene.bed","unknown"),
    "cover.blinds":entity("cover.blinds","open"),
  }};
  panel.setConfig({readings:["sensor.air"],tiles:["light.hall","scene.bed"],devices:["cover.blinds"]});
  panel.hass = hass;
  document.body.append(panel);
  const root = panel.shadowRoot!;
  return {panel, root, hass, buttons: [...root.querySelectorAll("button")]};
}
afterEach(()=>{
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
it("registers an independent native editor and never locks page scrolling",()=>{
  const {root,panel}=mount();
  expect(DashyCard.getConfigForm().schema.map(x=>x.name)).toEqual(["title","preset","clock","readings","tiles","devices","order"]);
  expect(document.body.style.overflow).toBe("");
  expect(root.querySelector("img")).toBeNull();
  expect(root.textContent).toContain("<img src=x>");
  expect(root.querySelectorAll("button")).toHaveLength(4);
  expect(panel.getGridOptions().columns).toBe(12);
});
it.each(["x2","xl","tablet"] as const)("applies %s, reorders and hides unused sections",preset=>{
  const {root,panel}=mount();
  panel.setConfig({preset,clock:false,tiles:["light.hall","light.hall"],readings:["sensor.air"],order:["tiles"]});
  expect(root.querySelector("ha-card")?.className).toBe(preset);
  expect(root.querySelector("time")?.hidden).toBe(true);
  expect([...root.querySelectorAll("section")].map(s=>s.className)).toEqual(["tiles","readings"]);
  expect(root.querySelectorAll("button")).toHaveLength(2);
});
it("accepts only explicitly supported domains and no arbitrary actions",()=>{
  const {panel}=mount();
  for(const id of ["lock.door","light.*","light.a,b","sensor.air","all","switch."]){
    expect(()=>panel.setConfig({tiles:[id]})).toThrow();
  }
});
it("keeps unavailable controls inert, dispatches local info and guards pending calls",async()=>{
  const {panel,hass,buttons}=mount();
  const info=vi.fn();
  panel.addEventListener("hass-more-info",info);
  buttons[3].click();
  expect(info.mock.calls[0][0].detail.entityId).toBe("cover.blinds");
  buttons[1].click(); buttons[1].click(); buttons[2].click();
  expect(hass.callService).toHaveBeenCalledTimes(2);
  expect(hass.callService).toHaveBeenCalledWith("homeassistant","toggle",{entity_id:"light.hall"});
  expect(hass.callService).toHaveBeenCalledWith("scene","turn_on",{entity_id:"scene.bed"});
  await Promise.resolve();
  panel.hass={...hass,states:{}};
  buttons[1].click();
  expect(buttons[1].disabled).toBe(true);
  expect(hass.callService).toHaveBeenCalledTimes(2);
});
it("shows a failed service without optimistic false success",async()=>{
  const {root,hass,buttons}=mount();
  vi.mocked(hass.callService).mockRejectedValueOnce(new Error("offline"));
  buttons[1].click(); await Promise.resolve(); await Promise.resolve();
  expect(root.querySelector("small")?.hidden).toBe(false);
  expect(buttons[1].getAttribute("aria-pressed")).toBe("false");
});
it("mutates nothing for unrelated updates and preserves focus on changed states",()=>{
  const {panel,hass,buttons,root}=mount();
  const observer=new MutationObserver(()=>{});
  observer.observe(root,{childList:true,subtree:true,attributes:true,characterData:true});
  buttons[1].focus();
  for(let i=0;i<1000;i++) panel.hass={...hass,states:{...hass.states,"sensor.other":entity("sensor.other",String(i))}};
  expect(observer.takeRecords()).toHaveLength(0);
  panel.hass={...hass,states:{...hass.states,"light.hall":entity("light.hall","on")}};
  expect(root.activeElement).toBe(buttons[1]);
  expect(buttons[1].getAttribute("aria-pressed")).toBe("true");
  observer.disconnect();
});
it("has zero hidden or detached timers and catches up on return",()=>{
  vi.useFakeTimers();
  const hidden=vi.spyOn(document,"hidden","get").mockReturnValue(false);
  const {panel,buttons,hass}=mount();
  expect(vi.getTimerCount()).toBe(1);
  hidden.mockReturnValue(true);
  document.dispatchEvent(new Event("visibilitychange"));
  expect(vi.getTimerCount()).toBe(0);
  panel.hass={...hass,states:{}};
  expect(buttons[1].disabled).toBe(false);
  hidden.mockReturnValue(false);
  document.dispatchEvent(new Event("visibilitychange"));
  expect(buttons[1].disabled).toBe(true);
  expect(vi.getTimerCount()).toBe(1);
  panel.setConfig({clock:false});
  expect(vi.getTimerCount()).toBe(0);
  panel.setConfig(DashyCard.getStubConfig() as {clock:boolean});
  panel.remove();
  expect(vi.getTimerCount()).toBe(0);
});
it("keeps the active controls when moved in the dashboard",()=>{
  vi.useFakeTimers();
  const {panel,buttons,hass}=mount();
  document.body.append(panel);
  buttons[1].click();
  expect(hass.callService).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(1);
});

it("renders missing entities once and recovers when they appear", () => {
  const {panel, hass, root} = mount();
  panel.setConfig({tiles: ["light.new"]});
  const button = root.querySelector("button")!;
  expect(button.disabled).toBe(true);
  expect(button.textContent).toContain("Unavailable");
  const observer = new MutationObserver(() => {});
  observer.observe(root, {subtree:true, attributes:true, childList:true});
  panel.hass = {...hass};
  expect(observer.takeRecords()).toHaveLength(0);
  observer.disconnect();
  panel.hass = {...hass, states: {"light.new": entity("light.new", "on")}};
  expect(button.disabled).toBe(false);
  expect(button.getAttribute("aria-pressed")).toBe("true");
});
