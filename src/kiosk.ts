import type { DashyDashboardPanel } from "./panel";
import type { HassLike } from "./types";
import { entityIds, mergeStates } from "./kiosk-state";

const path = location.pathname.startsWith("/dashy-kiosk/")
  ? location.pathname.slice("/dashy-kiosk/".length)
  : location.hash.slice(1);
const status = document.querySelector("p")!;
const dialog = document.querySelector("dialog")!;
const link = document.querySelector("a")!;
const signedOut =
  "Sign in to Home Assistant on this device, save the login, then reload.";
let retry = 1000;
let timer = 0;
let active: WebSocket | undefined;
let running = true;
let refresh = false;

function message(text: string) {
  status.textContent = text;
  status.hidden = false;
  link.hidden = false;
  dialog.close();
  document.querySelector("dashy-panel-view")?.remove();
}

// Use the current same-origin HA login. Never copy credentials to a new
// storage key, accept them from the URL, or send them to a configured host.
async function access() {
  const login = JSON.parse(localStorage.getItem("hassTokens") || "null");
  if (
    !login ||
    (login.hassUrl && new URL(login.hassUrl).origin !== location.origin)
  )
    return;
  if (!refresh && login.access_token && login.expires > Date.now() + 10000)
    return login.access_token;
  if (!login.refresh_token) return;
  const response = await fetch("/auth/token", {
    method: "POST",
    redirect: "error",
    mode: "same-origin",
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: login.refresh_token,
      client_id: login.clientId || location.origin + "/",
    }),
  });
  if (response.status === 400 || response.status === 401) return;
  if (!response.ok) throw Error();
  return (await response.json()).access_token;
}

function reconnect() {
  message("Waiting for Home Assistant…");
  clearTimeout(timer);
  if (running) timer = window.setTimeout(connect, retry);
  retry = Math.min(30000, retry * 2);
}

function connect() {
  if (!running || active) return;
  const ws = new WebSocket(
    location.origin.replace(/^http/, "ws") + "/api/websocket",
  );
  active = ws;
  const view = document.createElement(
    "dashy-panel-view",
  ) as DashyDashboardPanel;
  let states: HassLike["states"] = {};
  let allowed = new Set<string>();
  let seq = 0,
    subscription = -1;
  let fatal = "";
  const pending = new Map<
    number,
    { resolve: (v: unknown) => void; reject: () => void; timeout: number }
  >();
  function request(body: Record<string, unknown>) {
    return new Promise<unknown>((resolve, reject) => {
      if (ws.readyState !== WebSocket.OPEN || active !== ws)
        return reject(Error());
      const id = ++seq;
      const timeout = window.setTimeout(() => {
        pending.delete(id);
        reject(Error());
      }, 15000);
      pending.set(id, { resolve, reject: () => reject(Error()), timeout });
      ws.send(JSON.stringify({ ...body, id }));
    });
  }
  const callService: HassLike["callService"] = (domain, service, data) =>
    request({
      type: "call_service",
      domain,
      service,
      service_data: data ?? {},
    });
  const update = () => {
    view.hass = { states, callWS: request, callService };
    if (!view.isConnected) {
      status.hidden = link.hidden = true;
      document.body.append(view);
      retry = 1000;
      refresh = false;
    }
  };
  view.addEventListener("hass-more-info", (e) => {
    const item = states[(e as CustomEvent).detail.entityId];
    if (!item) return;
    dialog.querySelector("strong")!.textContent = String(
      item.attributes.friendly_name ?? item.entity_id,
    );
    dialog.querySelector("span")!.textContent =
      item.state + " " + (item.attributes.unit_of_measurement ?? "");
    dialog.showModal();
  });
  let watchdog = window.setTimeout(() => ws.close(), 25000);
  let heartbeat = 0;
  ws.onmessage = async (e) => {
    if (active !== ws) return;
    try {
      const m = JSON.parse(e.data);
      if (m.type === "auth_required") {
        const token = await access();
        if (!token) {
          fatal = signedOut;
          ws.close();
          return;
        }
        if (ws.readyState === WebSocket.OPEN)
          ws.send(JSON.stringify({ type: "auth", access_token: token }));
      } else if (m.type === "auth_invalid") {
        if (refresh) fatal = signedOut;
        refresh = true;
        ws.close();
      } else if (m.type === "auth_ok") {
        const config = (await request({ type: "dashy/dashboard", path })) as {
          dashboard: unknown;
        };
        if (!config?.dashboard) {
          fatal = "Dashboard unavailable.";
          ws.close();
          return;
        }
        view.panel = { config };
        const ids = entityIds(config.dashboard);
        allowed = new Set(ids);
        if (ids.length) {
          subscription = seq + 1;
          await request({ type: "subscribe_entities", entity_ids: ids });
        } else update();
        if (active !== ws) return;
        heartbeat = window.setInterval(() => {
          void request({ type: "ping" }).catch(() => ws.close());
        }, 45000);
        if (!ids.length || view.isConnected) clearTimeout(watchdog);
      } else if (m.type === "event" && m.id === subscription) {
        clearTimeout(watchdog);
        states = mergeStates(states, m.event, allowed);
        update();
      } else if (m.type === "result" || m.type === "pong") {
        const job = pending.get(m.id);
        if (!job) return;
        clearTimeout(job.timeout);
        pending.delete(m.id);
        if (m.success === false) {
          if (m.id === 1) fatal = "Dashboard unavailable. Check its URL name.";
          job.reject();
        } else job.resolve(m.result);
      }
    } catch {
      ws.close();
    }
  };
  ws.onclose = () => {
    clearTimeout(watchdog);
    clearInterval(heartbeat);
    for (const job of pending.values()) {
      clearTimeout(job.timeout);
      job.reject();
    }
    pending.clear();
    view.remove();
    if (active !== ws) return;
    active = undefined;
    if (fatal) message(fatal);
    else reconnect();
  };
}

if (
  /^[a-z0-9]+(-[a-z0-9]+)*$/.test(path) &&
  path.length <= 64 &&
  customElements.get("dashy-panel-view")
) {
  link.href = "/dashy/" + path;
  addEventListener("pagehide", () => {
    running = false;
    clearTimeout(timer);
    active?.close();
    active = undefined;
  });
  addEventListener("pageshow", (e) => {
    if (e.persisted) {
      running = true;
      connect();
    }
  });
  addEventListener("storage", (e) => {
    if (!e.key || e.key === "hassTokens") {
      active?.close();
      if (!active) connect();
    }
  });
  addEventListener("hashchange", () => location.reload());
  connect();
} else message("Check the dashboard URL and that Dashy is installed.");
