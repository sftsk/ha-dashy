import { chromium } from "playwright";

import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 854 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 75));
  });
  const origin = "http://127.0.0.1:19832";
  await page.route("**/*", (r) => {
    const path = new URL(r.request().url()).pathname;
    if (path === "/auth/token")
      return r.fulfill({ json: { access_token: "test-access" } });
    if (path === "/dashy-assets/panel.js")
      return r.fulfill({
        path: "dist/integration/panel.js",
        contentType: "text/javascript",
      });
    return r.fulfill({
      path: "dist/integration/kiosk.html",
      contentType: "text/html",
    });
  });
  let subscriptions = 0,
    services = 0,
    socket;
  await page.routeWebSocket("**/api/websocket", (ws) => {
    socket = ws;
    const send = (m) => ws.send(JSON.stringify(m));
    ws.onMessage((data) => {
      const m = JSON.parse(data),
        id = m.id;
      if (m.type === "auth") {
        assert.equal(m.access_token, "test-access");
        return send({ type: "auth_ok" });
      }
      if (m.type === "dashy/dashboard") {
        assert.equal(m.path, "test");
        return send({
          id,
          type: "result",
          success: true,
          result: {
            dashboard: {
              sceneTiles: [
                { entity: "light.test", label: "Test", icon: "power" },
              ],
            },
            layout: { preset: "x2", sections: ["scenes"] },
          },
        });
      }
      send({ id, type: "result", success: true });
      if (m.type === "subscribe_entities") {
        assert.deepEqual(m.entity_ids, ["light.test"]);
        subscriptions++;
        send({
          id,
          type: "event",
          event: { a: { "light.test": { s: "off", a: {} } } },
        });
      }
      if (m.type === "call_service") {
        services++;
        assert.equal(m.service_data.entity_id, "light.test");
        send({
          id: 2,
          type: "event",
          event: { c: { "light.test": { "+": { s: "on" } } } },
        });
      }
    });
    send({ type: "auth_required" });
  });
  await page.addInitScript(() =>
    localStorage.setItem(
      "hassTokens",
      JSON.stringify({ refresh_token: "simulated", expires: 0 }),
    ),
  );
  await page.goto(origin + "/local/dashy-lite.html#test");
  const tile = page.locator(".scene-tile");
  try {
    await tile.click({ timeout: 4000 });
    await page.locator(".scene-tile.is-active").waitFor({ timeout: 2000 });
    assert.equal(services, 1);
    await socket.close();
    await page.waitForTimeout(1700);
    assert.equal(subscriptions, 2);
    assert.equal(await tile.count(), 1);
    assert.deepEqual(errors, []);
    const other = await browser.newPage();
    await other.route("**/*", (r) =>
      r.fulfill({
        path:
          "dist/integration/" +
          (r.request().url().endsWith(".js") ? "panel.js" : "kiosk.html"),
      }),
    );
    await other.routeWebSocket("**/api/websocket", (ws) => {
      ws.onMessage(() => errors.push("Unexpected authentication"));
      ws.send(JSON.stringify({ type: "auth_required" }));
    });
    await other.goto(origin + "/dashy-kiosk/test");
    await other
      .getByText(/Sign in to Home Assistant/)
      .waitFor({ timeout: 3000 });
    assert.deepEqual(errors, []);
    await other.close();
    console.log(
      "PASS saved session refresh, selected states, toggle, reconnect, single view",
    );
  } catch (e) {
    console.log(errors, await page.locator("p").first().textContent());
    throw e;
  }
} finally {
  await browser.close();
}
