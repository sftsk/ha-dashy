import {afterEach, expect, it, vi} from "vitest";
import "../src/main";
import {DashyRouter} from "../src/integration";
import type {DashyDashboardPanel} from "../src/panel";

const weather = {entity_id:"weather.test", state:"sunny", attributes:{temperature:20}};
const light = {entity_id:"light.desk", state:"on", attributes:{}};
const player = {entity_id:"media_player.den", state:"idle", attributes:{media_title:"Test",media_duration:80}};
const hass = {
  states:{[weather.entity_id]:weather, [light.entity_id]:light, [player.entity_id]:player},
  callService: vi.fn().mockResolvedValue(undefined),
};
function mount(preset = "x2") {
  vi.useFakeTimers();
  const panel = document.createElement("dashy-panel-view") as DashyDashboardPanel;
  panel.panel = {config:{
    layout:{preset, sections:["scenes","weather","media"]},
    dashboard:{
      weather:{entity:weather.entity_id},
      sceneTiles:[{entity:light.entity_id,label:"Desk",icon:"power"}],
      media:{players:[{entity:player.entity_id,label:"Den"}]},
    },
  }};
  panel.hass = hass;
  document.body.append(panel);
  return panel;
}
afterEach(()=>{
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
it.each(["x2", "xl", "tablet"])("mounts %s alongside the standalone panel with ordered sections",preset=>{
  const panel = mount(preset);
  expect(customElements.get("dashy-dashboard-panel")).not.toBe(panel.constructor);
  expect(panel.dataset.display).toBe(preset);
  const root = panel.shadowRoot!;
  expect([...root.querySelectorAll("main > section")].map(s=>s.getAttribute("data-region")))
    .toEqual(["scenes","weather","media"]);
  const button = root.querySelector("button")!;
  panel.hass = {...hass,states:{...hass.states,[weather.entity_id]:{...weather,state:"rainy"}}};
  expect(root.textContent).toContain("Rainy");
  expect(root.querySelector("button")).toBe(button);
  button.click();
  expect(hass.callService).toHaveBeenCalledWith("homeassistant","toggle",{entity_id:light.entity_id});
});
it("schedules only a minute tick while idle, wakes for playback and stops when hidden",()=>{
  const hidden = vi.spyOn(document,"hidden","get").mockReturnValue(false);
  const panel = mount();
  expect(vi.getTimerCount()).toBe(1);
  panel.hass = {...hass,states:{...hass.states,[player.entity_id]:{...player,state:"playing"}}};
  expect(vi.getTimerCount()).toBe(2);
  panel.hass = hass;
  expect(vi.getTimerCount()).toBe(1);
  const time = panel.shadowRoot!.querySelector("time, .time")!;
  const before = time.textContent;
  hidden.mockReturnValue(true);
  document.dispatchEvent(new Event("visibilitychange"));
  expect(vi.getTimerCount()).toBe(0);
  vi.advanceTimersByTime(120000);
  hidden.mockReturnValue(false);
  document.dispatchEvent(new Event("visibilitychange"));
  expect(time.textContent).not.toBe(before);
  panel.remove();
  expect(vi.getTimerCount()).toBe(0);
});
it("replaces a mounted layout and drops hidden controls",()=>{
  const panel = mount();
  panel.panel = {config:{layout:{preset:"tablet", sections:["weather"]},dashboard:{weather:{entity:"weather.test"}}}};
  expect(panel.shadowRoot!.querySelector("button")).toBeNull();
  expect(panel.shadowRoot!.textContent).toContain("Sunny");
  expect(vi.getTimerCount()).toBe(1);
});

it("lists links under the registered prefix and mounts only the selected dashboard", async()=>{
  vi.useFakeTimers();
  const router = new DashyRouter();
  const callWS = vi.fn().mockResolvedValueOnce([{path:"den", title:"Den"}])
    .mockResolvedValueOnce({layout:{preset:"xl",sections:["weather"]},dashboard:{weather:{entity:weather.entity_id}}})
    .mockRejectedValueOnce(new Error("not_found"));
  router.hass = {...hass,callWS};
  router.route = {prefix:"/dashy-panel",path:""};
  document.body.append(router);
  await Promise.resolve();
  expect(router.querySelector("a")?.pathname).toBe("/dashy-panel/den");
  expect(vi.getTimerCount()).toBe(0);
  router.route = {prefix:"/dashy-panel",path:"/den/"};
  await Promise.resolve();
  expect(callWS).toHaveBeenLastCalledWith({type:"dashy/dashboard",path:"den"});
  const view = router.querySelector("dashy-panel-view")!;
  expect(view.shadowRoot?.textContent).toContain("Sunny");
  expect(vi.getTimerCount()).toBe(1);
  router.hass = {...hass,callWS};
  expect(callWS).toHaveBeenCalledTimes(2);
  router.route = {prefix:"/dashy-panel",path:"/missing"};
  await Promise.resolve();
  expect(router.querySelector("a")?.pathname).toBe("/dashy-panel/");
  expect(view.isConnected).toBe(false);
  expect(vi.getTimerCount()).toBe(0);
});

it("ignores late responses after switching dashboards",async()=>{
  const router = new DashyRouter();
  let resolve!: (value:unknown)=>void;
  const callWS = vi.fn().mockReturnValueOnce(new Promise(r=>{resolve=r}))
    .mockResolvedValueOnce([{path:"desk",title:"Desk"}]);
  router.route = {prefix:"/dashy",path:"/den"};
  router.hass = {...hass,callWS};
  document.body.append(router);
  router.route = {prefix:"/dashy",path:"/"};
  await Promise.resolve();
  resolve({layout:{preset:"xl",sections:[]},dashboard:{}});
  await Promise.resolve();
  expect(router.querySelector("a")?.pathname).toBe("/dashy/desk");
  expect(router.querySelector("dashy-panel-view")).toBeNull();
});
