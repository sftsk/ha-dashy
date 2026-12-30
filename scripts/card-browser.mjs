// Isolated CI snapshots. The fixture has no Home Assistant credentials or network dependencies.
import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import "./demo.mjs";
const html=readFileSync("dist/demo.html","utf8");
mkdirSync("screenshots",{recursive:true});
const browser=await chromium.launch();
try {
  for(const [preset,width,height] of [["x2",480,854],["xl",800,1280],["tablet",960,800],["x2",320,720]]) {
    const page=await browser.newPage({viewport:{width,height},locale:"en-GB"});
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.route("**/*",route=>route.request().isNavigationRequest()
      ? route.fulfill({contentType:"text/html",body:html}) : route.abort());
    await page.clock.setFixedTime(new Date("2026-01-01T08:42:00Z"));
    await page.goto("https://dashy.invalid/?preset="+preset);
    await page.getByText("Lounge",{exact:true}).waitFor({timeout:5000});
    assert.deepEqual(errors,[]);
    const card=page.locator("dashy-card");
    assert.equal(await card.locator("button").count(),12);
    assert.ok(await card.locator("ha-card."+preset).isVisible());
    assert.ok(await card.locator("main").evaluate(el=>el.scrollWidth<=el.clientWidth));
    await card.screenshot({path:"screenshots/"+preset+"-"+width+".png"});
    const lounge=card.getByRole("button",{name:/Lounge/});
    await lounge.click();
    assert.equal(await lounge.getAttribute("aria-pressed"),"false");
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally { await browser.close(); }
