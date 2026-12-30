import type { HassLike, HassEntity } from "./types";
import css from "./card.css?inline";

const presets = { x2: "Shelly X2", xl: "Shelly XL", tablet: "Tablet" };
const groups = {
  readings: ["sensor", "weather", "binary_sensor"],
  tiles: ["light", "switch", "fan", "input_boolean", "scene", "script"],
  devices: ["cover", "climate", "humidifier", "media_player"],
};
type Group = keyof typeof groups;
type Config = Partial<Record<Group, string[]>> & {
  title?: string;
  preset?: keyof typeof presets;
  clock?: boolean;
  order?: Group[];
};
const labels = {
  title: "Heading", preset: "Display", clock: "Show time", order: "Section order",
  readings: "Readings", tiles: "Quick controls", devices: "Devices",
};
const groupNames = Object.keys(groups) as Group[];
const icons: Record<string, string> = {
  weather: "weather-partly-cloudy", light: "lightbulb-outline", switch: "power-socket-eu",
  fan: "fan", input_boolean: "toggle-switch-outline", script: "play-circle-outline",
  scene: "palette-outline", cover: "blinds", climate: "thermostat", humidifier: "air-humidifier",
  media_player: "speaker", sensor: "gauge", binary_sensor: "radiobox-marked",
};
const unavailable = (e?: HassEntity) => !e || e.state === "unavailable" || e.state === "unknown";
const text = (node: HTMLElement, value: string) => {
  if (node.textContent !== value) node.textContent = value;
};

function configured(config: Config, group: Group) {
  const values = config[group] ?? [];
  if (!Array.isArray(values)) throw new Error(labels[group] + " needs an entity list");
  for (const id of values) {
    if (typeof id !== "string" || !/^[a-z_]+\.[a-z0-9_]+$/.test(id) ||
        !groups[group].includes(id.split(".")[0])) {
      throw new Error("Unsupported entity in " + labels[group]);
    }
  }
  return [...new Set(values)];
}

function reading(hass: HassLike, entity: HassEntity, domain: string) {
  const attrs = entity.attributes;
  if (domain === "weather" && typeof attrs.temperature === "number") {
    return entity.attributes.temperature + " " + (attrs.temperature_unit ?? "°");
  }
  if (domain === "media_player" && entity.state === "playing" && attrs.media_title) {
    return String(attrs.media_title);
  }
  return hass.formatEntityState?.(entity) ??
    (entity.state + (attrs.unit_of_measurement ? " " + attrs.unit_of_measurement : ""));
}

type Item = {
  id: string; group: Group; domain: string; button: HTMLButtonElement;
  label: HTMLElement; value: HTMLElement; icon: HTMLElement; last?: HassEntity | null;
};

let timeFormat: Intl.DateTimeFormat | undefined;

export class DashyCard extends HTMLElement {
  static getStubConfig() { return { title: "Home", preset: "x2", clock: true }; }

  static getConfigForm() {
    return {
      schema: [
        { name: "title", selector: { text: {} } },
        { name: "preset", selector: { select: { mode: "dropdown", options:
          Object.entries(presets).map(([value,label]) => ({ value, label })) } } },
        { name: "clock", selector: { boolean: {} } },
        ...groupNames.map(name => ({
          name, selector: { entity: { multiple: true, filter: [{ domain: groups[name] }] } },
        })),
        { name: "order", selector: { select: { multiple: true, reorder: true,
          options: groupNames.map(value => ({ value, label: labels[value] })) } } },
      ],
      computeLabel: ({ name }: { name: keyof typeof labels }) => labels[name],
      computeHelper: ({ name }: { name: string }) => ({
        readings: "Select weather or sensors. Leave empty to hide this section.",
        tiles: "Tap to toggle a device or run a scene or script.",
        devices: "Tap a row to open the full Home Assistant controls.",
        order: "Choose sections in display order. Remaining sections follow.",
      } as Record<string,string>)[name],
    };
  }

  private root = this.attachShadow({ mode: "open" });
  private items: Item[] = [];
  private current?: HassLike;
  private clock?: HTMLElement;
  private timer?: number;
  private size = 2;

  constructor() {
    super();
    this.root.addEventListener("click", event => {
      const button = (event.target as Element).closest("button");
      const item = this.items.find(entry => entry.button === button);
      if (item && this.current) void this.activate(item, this.current);
    });
  }

  getCardSize() { return this.size; }
  getGridOptions() { return { columns: 12, rows: "auto" }; }

  setConfig(config: Config) {
    const preset = config.preset ?? "x2";
    if (!Object.hasOwn(presets, preset)) throw new Error("Unknown Dashy display preset");
    const order = config.order ?? [];
    if (!Array.isArray(order) || order.some(group => !groupNames.includes(group))) {
      throw new Error("Invalid Dashy section order");
    }
    const sections = [...new Set([...order, ...groupNames])].map(group =>
      ({ group, ids: configured(config, group) }));
    this.items = [];
    // Only static strings enter the template. Entity data is always text.
    this.root.innerHTML = '<style>' + css + '</style><ha-card><header><h2></h2><time></time></header><main></main><small role="status" hidden></small></ha-card>';
    const card = this.root.querySelector("ha-card")!;
    card.className = preset;
    text(this.root.querySelector("h2")!, config.title ?? "Home");
    this.clock = this.root.querySelector("time")!;
    this.clock.hidden = config.clock === false;
    const main = this.root.querySelector("main")!;
    for (const { group, ids } of sections) {
      if (!ids.length) continue;
      const section = document.createElement("section");
      section.className = group;
      section.setAttribute("aria-label", labels[group]);
      for (const id of ids) {
        const button = document.createElement("button");
        button.type = "button";
        const icon = document.createElement("ha-icon");
        const label = document.createElement("span");
        const value = document.createElement("strong");
        button.append(icon, label, value);
        section.append(button);
        this.items.push({ id, group, domain: id.split(".")[0], button, icon, label, value });
      }
      main.append(section);
    }
    if (!this.items.length) main.textContent = "Edit Dashy to select your entities.";
    this.size = 2 + Math.ceil(this.items.length / 2);
    this.resume();
  }

  set hass(value: HassLike) {
    this.current = value;
    if (this.isConnected && !document.hidden) this.refresh();
  }

  connectedCallback() {
    document.addEventListener("visibilitychange", this.resume);
    this.resume();
  }
  disconnectedCallback() {
    document.removeEventListener("visibilitychange", this.resume);
    window.clearTimeout(this.timer);
    // A dashboard can synchronously reparent the card during editing.
    queueMicrotask(() => {
      if (this.isConnected) return;
      this.current = undefined;
      for (const item of this.items) item.last = undefined;
    });
  }

  private resume = () => {
    window.clearTimeout(this.timer);
    if (!this.isConnected || document.hidden) return;
    this.refresh();
    if (this.clock && !this.clock.hidden) this.tick();
  };
  private tick = () => {
    timeFormat ??= new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });
    text(this.clock!, timeFormat.format(Date.now()));
    this.timer = window.setTimeout(this.tick, 60000 - Date.now() % 60000);
  };

  private refresh() {
    const hass = this.current;
    if (!hass) return;
    for (const item of this.items) {
      const { id, domain, button, label, value, icon, group } = item;
      // null means the entity is missing. undefined means we have never rendered it.
      const entity = hass.states[id] ?? null;
      if (entity === item.last) continue;
      item.last = entity;
      const attrs = entity?.attributes;
      const run = domain === "scene" || domain === "script";
      const blocked = !entity || entity.state === "unavailable" || (!run && unavailable(entity));
      const active = entity?.state === "on" || entity?.state === "playing";
      text(label, String(attrs?.friendly_name || id.split(".")[1].replaceAll("_", " ")));
      text(value, blocked ? "Unavailable" : run ? (active ? "Running" : "Run") : reading(hass, entity, domain));
      const glyph = String(attrs?.icon || "mdi:" + icons[domain]);
      if (icon.getAttribute("icon") !== glyph) icon.setAttribute("icon", glyph);
      if (button.disabled !== blocked) button.disabled = blocked;
      button.classList.toggle("active", active && group !== "readings");
      if (group === "tiles" && !run && button.getAttribute("aria-pressed") !== String(active)) {
        button.setAttribute("aria-pressed", String(active));
      }
    }
  }

  private async activate(item: Item, hass: HassLike) {
    const { button, id, group, domain } = item;
    if (button.disabled || button.hasAttribute("aria-busy")) return;
    if (group !== "tiles") {
      this.dispatchEvent(new CustomEvent("hass-more-info", {
        bubbles: true, composed: true, detail: { entityId: id },
      }));
      return;
    }
    const status = this.root.querySelector("small")!;
    status.hidden = true;
    button.setAttribute("aria-busy", "true");
    try {
      const run = domain === "scene" || domain === "script";
      await hass.callService(run ? domain : "homeassistant", run ? "turn_on" : "toggle", {entity_id: id});
    } catch {
      text(status, "Could not control " + item.label.textContent + ". Try again.");
      status.hidden = false;
    } finally {
      button.removeAttribute("aria-busy");
    }
  }
}

if (!customElements.get("dashy-card")) {
  customElements.define("dashy-card", DashyCard);
  const win = window as Window & { customCards?: object[] };
  (win.customCards ??= []).push({
    type: "dashy-card", name: "Dashy", description: "Lightweight controls and readings for a wall display.",
  });
}
