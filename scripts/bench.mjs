import { JSDOM } from "jsdom";
import assert from "node:assert/strict";
const {window:w}=new JSDOM("<body></body>", {pretendToBeVisual:true});
for (const key of ["window","document","customElements","HTMLElement","Element"]) globalThis[key]=w[key];
await import("../dist/marketplace/dashy-card.js");
const card=document.createElement("dashy-card");
const tiles=Array.from({length:8},(_,i)=>"light.tile_"+i);
const readings=["weather.home","sensor.indoor","sensor.humidity"];
const devices=["cover.office","media_player.kitchen","climate.home"];
const ids=[...tiles,...readings,...devices];
const states=Object.fromEntries(ids.map(id=>[id,{entity_id:id,state:"off",attributes:{}}]));
const hass={states};
card.setConfig({tiles,readings,devices,clock:false});
document.body.append(card);
card.hass=hass;
const ro=card.shadowRoot;
const nodes=ro.querySelectorAll("*").length;
const observer=new w.MutationObserver(()=>{});
observer.observe(ro,{subtree:true,childList:true,attributes:true,characterData:true});
function measure(){
  global.gc();
  return Math.round(process.memoryUsage().heapUsed/1024);
}
function unrelated(n) {
  for(let i=0;i<n;++i){
    states["sensor.other"]={state:String(i),attributes:{}};
    card.hass={...hass};
  }
}
unrelated(1000);
const before=measure();
const start=performance.now();
unrelated(50000);
const elapsed=Math.round(performance.now()-start);
const after=measure();
assert.equal(observer.takeRecords().length,0);
const original=ro.querySelector(".tiles button");
for(let i=0;i<2000;++i){
  states[tiles[0]]={...states[tiles[0]],state:i%2?"on":"off"};
  card.hass=hass;
  observer.takeRecords();
  if(i%100===0) await new Promise(resolve=>setImmediate(resolve));
}
assert.equal(ro.querySelectorAll("*").length,nodes);
assert.equal(ro.querySelector(".tiles button"),original);
console.log({tiles:ids.length,nodes,unrelatedUpdates:50000,elapsedMs:elapsed,mutations:0,beforeKiB:before,afterKiB:after,realUpdates:2000,afterRealKiB:measure()});
observer.disconnect();
card.remove();
w.close();
