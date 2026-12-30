const k = ':host{display:block;min-width:0;color-scheme:dark}*{box-sizing:border-box}ha-card{--gap:10px;--pad:18px;--tile:108px;--type:15px;--reading:30px;--ink:#f7f6f1;--dim:#afb8b9;--mint:#94e4c9;display:block;color:var(--ink);background:#101719;font:500 var(--type)/1.3 system-ui,sans-serif;padding:var(--pad);border:0;border-radius:var(--ha-card-border-radius,18px);container-type:inline-size}ha-card.xl{--gap:13px;--pad:24px;--tile:135px;--type:17px;--reading:36px }ha-card.tablet{--gap:16px;--pad:28px;--tile:155px;--type:18px;--reading:40px }header,section,main,button{display:grid;gap:var(--gap);min-width:0}header{grid-template-columns:minmax(0,1fr) auto;align-items:center;padding:0 0 var(--pad)}h2,time{font-weight:650;font-size:1.55em;margin:0;letter-spacing:-.04em}time{font-variant-numeric:tabular-nums;color:var(--mint);font-weight:500}main{gap:var(--pad)}section{grid-template-columns:repeat(auto-fit,minmax(min(100%,var(--tile)),1fr))}button{background:#202b2e;border:0;border-radius:14px;padding:1em;text-align:left;color:inherit;font:inherit;min-height:48px;align-items:center;cursor:pointer;-webkit-tap-highlight-color:transparent}button:focus-visible{outline:3px solid #ffe4a8;outline-offset:2px}button:active{background:#394b50}button:disabled{opacity:.62;cursor:default}button[aria-busy]{opacity:.75}ha-icon{--mdc-icon-size:1.55em;display:block;color:var(--mint);width:1.55em;height:1.55em}span,strong,h2{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}span{font-weight:600}strong{color:var(--dim);font-size:.88em;font-weight:500}.readings{grid-template-columns:repeat(auto-fit,minmax(min(100%,calc(var(--tile) + 10px)),1fr));gap:0;background:#192325;border-radius:16px;padding:6px}.readings button{background:transparent;gap:6px;padding:.75em}.readings span{color:var(--dim);font-size:.9em;font-weight:500}.readings strong{color:var(--ink);font-size:var(--reading);line-height:1.15;font-weight:600;letter-spacing:-.045em}.readings ha-icon{margin-bottom:.35em}.tiles button{gap:3px;grid-template-rows:auto auto auto}.tiles ha-icon{margin-bottom:.82em}.tiles .active{background:var(--mint);color:#102d25}.tiles .active ha-icon,.tiles .active strong{color:#174d3e}.devices{grid-template-columns:1fr;gap:2px;border-radius:14px;overflow:hidden}.devices button{border-radius:0;grid-template-columns:auto minmax(0,1fr) minmax(0,max-content) auto}.devices button:after{content:"›";color:var(--dim);font-size:1.35em}.devices strong{max-width:32cqw}.devices .active strong{color:var(--mint)}small{color:#ffb6a5}@container (max-width:380px){button{padding:12px}section{grid-template-columns:repeat(auto-fit,minmax(min(100%,100px),1fr))}.readings{grid-template-columns:repeat(auto-fit,minmax(min(100%,92px),1fr))}.readings strong{font-size:1.26em}.readings button{padding:8px}.devices button{gap:7px}}', w = { x2: "Shelly X2", xl: "Shelly XL", tablet: "Tablet" }, v = {
  readings: ["sensor", "weather", "binary_sensor"],
  tiles: ["light", "switch", "fan", "input_boolean", "scene", "script"],
  devices: ["cover", "climate", "humidifier", "media_player"]
}, b = {
  title: "Heading",
  preset: "Display",
  clock: "Show time",
  order: "Section order",
  readings: "Readings",
  tiles: "Quick controls",
  devices: "Devices"
}, f = Object.keys(v), S = {
  weather: "weather-partly-cloudy",
  light: "lightbulb-outline",
  switch: "power-socket-eu",
  fan: "fan",
  input_boolean: "toggle-switch-outline",
  script: "play-circle-outline",
  scene: "palette-outline",
  cover: "blinds",
  climate: "thermostat",
  humidifier: "air-humidifier",
  media_player: "speaker",
  sensor: "gauge",
  binary_sensor: "radiobox-marked"
}, _ = (r) => !r || r.state === "unavailable" || r.state === "unknown", g = (r, t) => {
  r.textContent !== t && (r.textContent = t);
};
function E(r, t) {
  const i = r[t] ?? [];
  if (!Array.isArray(i)) throw new Error(b[t] + " needs an entity list");
  for (const e of i)
    if (typeof e != "string" || !/^[a-z_]+\.[a-z0-9_]+$/.test(e) || !v[t].includes(e.split(".")[0]))
      throw new Error("Unsupported entity in " + b[t]);
  return [...new Set(i)];
}
function C(r, t, i) {
  var o;
  const e = t.attributes;
  return i === "weather" && typeof e.temperature == "number" ? t.attributes.temperature + " " + (e.temperature_unit ?? "°") : i === "media_player" && t.state === "playing" && e.media_title ? String(e.media_title) : ((o = r.formatEntityState) == null ? void 0 : o.call(r, t)) ?? t.state + (e.unit_of_measurement ? " " + e.unit_of_measurement : "");
}
let x;
class z extends HTMLElement {
  constructor() {
    super(), this.root = this.attachShadow({ mode: "open" }), this.items = [], this.size = 2, this.resume = () => {
      window.clearTimeout(this.timer), !(!this.isConnected || document.hidden) && (this.refresh(), this.clock && !this.clock.hidden && this.tick());
    }, this.tick = () => {
      x ?? (x = new Intl.DateTimeFormat(void 0, { hour: "2-digit", minute: "2-digit" })), g(this.clock, x.format(Date.now())), this.timer = window.setTimeout(this.tick, 6e4 - Date.now() % 6e4);
    }, this.root.addEventListener("click", (t) => {
      const i = t.target.closest("button"), e = this.items.find((o) => o.button === i);
      e && this.current && this.activate(e, this.current);
    });
  }
  static getStubConfig() {
    return { title: "Home", preset: "x2", clock: !0 };
  }
  static getConfigForm() {
    return {
      schema: [
        { name: "title", selector: { text: {} } },
        { name: "preset", selector: { select: { mode: "dropdown", options: Object.entries(w).map(([t, i]) => ({ value: t, label: i })) } } },
        { name: "clock", selector: { boolean: {} } },
        ...f.map((t) => ({
          name: t,
          selector: { entity: { multiple: !0, filter: [{ domain: v[t] }] } }
        })),
        { name: "order", selector: { select: {
          multiple: !0,
          reorder: !0,
          options: f.map((t) => ({ value: t, label: b[t] }))
        } } }
      ],
      computeLabel: ({ name: t }) => b[t],
      computeHelper: ({ name: t }) => ({
        readings: "Select weather or sensors. Leave empty to hide this section.",
        tiles: "Tap to toggle a device or run a scene or script.",
        devices: "Tap a row to open the full Home Assistant controls.",
        order: "Choose sections in display order. Remaining sections follow."
      })[t]
    };
  }
  getCardSize() {
    return this.size;
  }
  getGridOptions() {
    return { columns: 12, rows: "auto" };
  }
  setConfig(t) {
    const i = t.preset ?? "x2";
    if (!Object.hasOwn(w, i)) throw new Error("Unknown Dashy display preset");
    const e = t.order ?? [];
    if (!Array.isArray(e) || e.some((s) => !f.includes(s)))
      throw new Error("Invalid Dashy section order");
    const o = [.../* @__PURE__ */ new Set([...e, ...f])].map((s) => ({ group: s, ids: E(t, s) }));
    this.items = [], this.root.innerHTML = "<style>" + k + '</style><ha-card><header><h2></h2><time></time></header><main></main><small role="status" hidden></small></ha-card>';
    const c = this.root.querySelector("ha-card");
    c.className = i, g(this.root.querySelector("h2"), t.title ?? "Home"), this.clock = this.root.querySelector("time"), this.clock.hidden = t.clock === !1;
    const l = this.root.querySelector("main");
    for (const { group: s, ids: d } of o) {
      if (!d.length) continue;
      const m = document.createElement("section");
      m.className = s, m.setAttribute("aria-label", b[s]);
      for (const n of d) {
        const a = document.createElement("button");
        a.type = "button";
        const p = document.createElement("ha-icon"), h = document.createElement("span"), u = document.createElement("strong");
        a.append(p, h, u), m.append(a), this.items.push({ id: n, group: s, domain: n.split(".")[0], button: a, icon: p, label: h, value: u });
      }
      l.append(m);
    }
    this.items.length || (l.textContent = "Edit Dashy to select your entities."), this.size = 2 + Math.ceil(this.items.length / 2), this.resume();
  }
  set hass(t) {
    this.current = t, this.isConnected && !document.hidden && this.refresh();
  }
  connectedCallback() {
    document.addEventListener("visibilitychange", this.resume), this.resume();
  }
  disconnectedCallback() {
    document.removeEventListener("visibilitychange", this.resume), window.clearTimeout(this.timer), queueMicrotask(() => {
      if (!this.isConnected) {
        this.current = void 0;
        for (const t of this.items) t.last = void 0;
      }
    });
  }
  refresh() {
    const t = this.current;
    if (t)
      for (const i of this.items) {
        const { id: e, domain: o, button: c, label: l, value: s, icon: d, group: m } = i, n = t.states[e] ?? null;
        if (n === i.last) continue;
        i.last = n;
        const a = n == null ? void 0 : n.attributes, p = o === "scene" || o === "script", h = !n || n.state === "unavailable" || !p && _(n), u = (n == null ? void 0 : n.state) === "on" || (n == null ? void 0 : n.state) === "playing";
        g(l, String((a == null ? void 0 : a.friendly_name) || e.split(".")[1].replaceAll("_", " "))), g(s, h ? "Unavailable" : p ? u ? "Running" : "Run" : C(t, n, o));
        const y = String((a == null ? void 0 : a.icon) || "mdi:" + S[o]);
        d.getAttribute("icon") !== y && d.setAttribute("icon", y), c.disabled !== h && (c.disabled = h), c.classList.toggle("active", u && m !== "readings"), m === "tiles" && !p && c.getAttribute("aria-pressed") !== String(u) && c.setAttribute("aria-pressed", String(u));
      }
  }
  async activate(t, i) {
    const { button: e, id: o, group: c, domain: l } = t;
    if (e.disabled || e.hasAttribute("aria-busy")) return;
    if (c !== "tiles") {
      this.dispatchEvent(new CustomEvent("hass-more-info", {
        bubbles: !0,
        composed: !0,
        detail: { entityId: o }
      }));
      return;
    }
    const s = this.root.querySelector("small");
    s.hidden = !0, e.setAttribute("aria-busy", "true");
    try {
      const d = l === "scene" || l === "script";
      await i.callService(d ? l : "homeassistant", d ? "turn_on" : "toggle", { entity_id: o });
    } catch {
      g(s, "Could not control " + t.label.textContent + ". Try again."), s.hidden = !1;
    } finally {
      e.removeAttribute("aria-busy");
    }
  }
}
if (!customElements.get("dashy-card")) {
  customElements.define("dashy-card", z);
  const r = window;
  (r.customCards ?? (r.customCards = [])).push({
    type: "dashy-card",
    name: "Dashy",
    description: "Lightweight controls and readings for a wall display."
  });
}
export {
  z as DashyCard
};
