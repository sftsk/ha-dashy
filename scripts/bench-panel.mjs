// Isolated local Chromium, same synthetic states and layout for each renderer.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { build } from "vite";
import { chromium } from "playwright";

const entry = process.argv[2] ?? "src/main.ts";
assert.ok(existsSync(entry));
const [{ output }] = await build({
  configFile:false, publicDir:false, envFile:false, logLevel:"error",
  define:{__DASHY_BUNDLED_DASHBOARD_CONFIG__:"null"},
  build:{write:false,lib:{entry,formats:["es"]}},
});
const baseline = output[0].code;
const panel = readFileSync("dist/integration/panel.js","utf8");
const sample = JSON.parse(readFileSync("dashy.config.sample.json","utf8"));
const dashboard = {
  weather:sample.weather,
  environment:{temperatureEntity:sample.environment.temperatureEntity,
    humidityEntity:sample.environment.humidityEntity,maxSamples:24},
  sceneTiles:sample.sceneTiles.slice(0,6), controls:sample.controls, media:{players:sample.media.players},
};
const sections = ["weather","environment","scenes","controls","media"];
mkdirSync("screenshots",{recursive:true});
console.log("Standalone panel entry:",entry,"gzip bytes:",gzipSync(baseline).length,"integration:",gzipSync(panel).length);
const browser = await chromium.launch();
try {
  for (const [preset,width,height] of [["legacy",480,854],["x2",480,854],["xl",800,1280],["tablet",960,800]]) {
    const page = await browser.newPage({viewport:{width,height},locale:"en-GB",offline:true});
    const errors = [];
    page.on("pageerror",error=>errors.push(error.message));
    const legacy = preset==="legacy";
    const script = legacy ? baseline : panel;
    const tag = legacy ? "dashy-dashboard-panel" : "dashy-marketplace-panel";
    await page.setContent('<style>body{margin:0}</style>');
    await page.addScriptTag({type:"module",content:script});
    await page.evaluate(async ({tag,dashboard,sections,preset,legacy})=>{
      await customElements.whenDefined(tag);
      const el = document.createElement(tag);
      if (legacy) el.panel = {config:{dashboard}};
      else el.route = {prefix:"/dashy",path:"/kitchen"};
      const states = {};
      function add(id,state,attributes={}) {
        states[id]={entity_id:id,state,attributes};
      }
      add(dashboard.weather.entity,"sunny",{temperature:14,humidity:59});
      add(dashboard.environment.temperatureEntity,"21.2");
      add(dashboard.environment.humidityEntity,"45");
      for(const row of [...dashboard.sceneTiles,...dashboard.controls]) add(row.entity,"off");
      for(const row of dashboard.media.players) add(row.entity,"idle");
      el.hass = {states,callService:async()=>{},callWS:async()=>({dashboard,layout:{preset,sections}})};
      document.body.append(el);
    },{tag,dashboard,sections,preset,legacy});
    const main=page.locator("main");
    assert.equal(await main.locator(":scope > section").count(),5);
    assert.ok(await main.evaluate(el=>el.scrollWidth<=el.clientWidth));
    await page.screenshot({path:"screenshots/panel-"+preset+".png"});
    if (width===480) {
      const session = await page.context().newCDPSession(page);
      const heap=async()=>{
        await session.send("HeapProfiler.collectGarbage");
        return Math.round((await session.send("Runtime.getHeapUsage")).usedSize/1024);
      };
      const before = await heap();
      const timings = await page.evaluate(({tag,id})=>{
        const el=document.querySelector(tag);
        const root=el.shadowRoot ?? el.querySelector("dashy-panel-view").shadowRoot;
        const observer=new MutationObserver(()=>{});
        observer.observe(root,{childList:true,subtree:true,attributes:true,characterData:true});
        function run(entity,n) {
          const start=performance.now();
          for(let i=0;i<n;i++) {
            const old=el.hass;
            el.hass={...old,states:{...old.states,[entity]:{entity_id:entity,state:i%2?"on":"off",attributes:{}}}};
            if (entity===id) observer.takeRecords();
          }
          return +(performance.now()-start).toFixed(1);
        }
        run("sensor.other",1000);
        const unrelatedMs=run("sensor.other",50000);
        const mutations=observer.takeRecords().length;
        const changedMs=run(id,1000);
        observer.disconnect();
        return {unrelatedMs,mutations,changedMs,nodes:root.querySelectorAll("*").length};
      },{tag,id:dashboard.sceneTiles[0].entity});
      assert.equal(timings.mutations,0);
      assert.ok(await main.locator(".scene-tile.is-active").count());
      console.log(preset,{...timings,beforeKiB:before,afterKiB:await heap()});
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally { await browser.close(); }
