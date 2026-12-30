import { DashyDashboardPanel } from "./panel";
import type { HassLike } from "./types";

type Route = { prefix: string; path: string };
type Link = { path: string; title: string };

// HA owns navigation. Only the active dashboard gets a renderer and timers.
export class DashyRouter extends HTMLElement {
  private current?: HassLike;
  private location?: Route;
  private view?: DashyDashboardPanel;
  private request = 0;

  set hass(value: HassLike | undefined) {
    const ready = !!this.current?.callWS;
    this.current = value;
    if (this.view) this.view.hass = value;
    else if (!ready && value?.callWS) void this.load();
  }

  get hass() { return this.current; }

  set route(value: Route) {
    if (this.location?.path === value.path && this.location.prefix === value.prefix) return;
    this.location = value;
    void this.load();
  }

  connectedCallback() {
    this.style.display = "block";
    void this.load();
  }

  disconnectedCallback() {
    this.request++;
    this.view = undefined;
    this.replaceChildren();
  }

  private async load() {
    if (!this.isConnected || !this.location || !this.current?.callWS) return;
    const token = ++this.request;
    this.view = undefined;
    this.replaceChildren();
    const prefix = this.location.prefix.replace(/\/$/, "");
    const path = this.location.path.replace(/^\/|\/$/g, "");
    try {
      const result = await this.current.callWS({type:"dashy/dashboard", path});
      if (token !== this.request) return;
      if (Array.isArray(result)) {
        this.links(prefix, result as Link[]);
        return;
      }
      const view = document.createElement("dashy-panel-view") as DashyDashboardPanel;
      view.panel = {config:result};
      view.hass = this.current;
      this.view = view;
      this.replaceChildren(view);
    } catch {
      if (token === this.request) this.links(prefix, [{path:"", title:"Dashboard unavailable · Open Dashy"}]);
    }
  }

  private links(prefix: string, links: Link[]) {
    const nav = document.createElement("nav");
    nav.style.cssText = "padding:24px;display:grid;gap:12px;overflow:auto;max-height:90vh";
    const title = document.createElement("h1");
    title.textContent = "Dashy";
    nav.append(title);
    for (const item of links) {
      const link = document.createElement("a");
      link.href = prefix + "/" + item.path;
      link.textContent = item.title;
      link.style.cssText = "padding:18px;border-radius:12px;color:inherit;background:var(--card-background-color);font-size:20px";
      nav.append(link);
    }
    this.replaceChildren(nav);
  }
}

if (!customElements.get("dashy-marketplace-panel")) {
  customElements.define("dashy-panel-view", class extends DashyDashboardPanel {});
  customElements.define("dashy-marketplace-panel", DashyRouter);
}
