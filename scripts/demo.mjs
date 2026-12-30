import {readFileSync,writeFileSync} from "node:fs";
// Offline fixture, never imported by the distributed module. Stand-ins for HA icons.
const sample = [
  ["weather.demo_outside","Outside","cloudy","cloud",{temperature:14,temperature_unit:"°C"}],
  ["sensor.demo_inside","Inside","21.5","temp",{unit_of_measurement:"°C"}],
  ["sensor.demo_humidity","Humidity","46","drop",{unit_of_measurement:"%"}],
  ["light.demo_sofa","Lounge","on","light"],["light.demo_table","Dining","off","light"],
  ["light.demo_porch","Porch","off","light"],["switch.demo_coffee","Coffee","on","cup"],
  ["scene.demo_reading","Reading","unknown","book"],["scene.demo_night","Night","unknown","moon"],
  ["cover.demo_shade","Blinds","open","shade"],["climate.demo_home","Heating","heat","temp"],
  ["media_player.demo_den","Kitchen","playing","speaker",{media_title:"Morning radio"}],
];
const paths={
  light:"M8 15a7 7 0 1 1 8 0l-1 2H9z M10 21h4",
  cup:"M3 5h14v8a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6z M17 7h2a3 3 0 0 1 0 6h-2M3 22h15",
  temp:"M10 13V5a3 3 0 0 1 6 0v8a5 5 0 1 1-6 0 M13 16v2",
  moon:"M19 16A9 9 0 0 1 9 4a9 9 0 1 0 10 12z",
  drop:"M12 2C9 7 5 10 5 15a7 7 0 0 0 14 0c0-5-4-8-7-13Z",
  book:"M2 5q5-2 10 1 5-3 10-1v15q-5-2-10-1-5-1-10 1z M12 6v13",
  shade:"M3 3h18v13H3z M4 8h16 M4 12h16 M12 16v5 M10 21h4",
  speaker:"M5 2h14v20H5z M8 14a4 4 0 1 1 8 0 4 4 0 1 1-8 0 M12 6h.1",
  cloud:"M7 19a5 5 0 1 1 0-10 6 6 0 0 1 12 2 4 4 0 0 1-1 8z",
};
const code=readFileSync("dist/marketplace/dashy-card.js","utf8");
const fixture=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Dashy · offline demo</title>
<style>body{margin:0;background:#101719}body{max-width:980px;margin:auto}ha-icon{display:block}</style>
<dashy-card></dashy-card>
<script type="module">
${code}
const sample=${JSON.stringify(sample)}, paths=${JSON.stringify(paths)};
customElements.define("ha-icon",class extends HTMLElement{
  static observedAttributes=["icon"];attributeChangedCallback(){this.setAttribute("aria-hidden","true");this.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[this.getAttribute("icon")]+'"/></svg>'}
});
const el=document.querySelector("dashy-card");
const ids=sample.map(row=>row[0]);
const params=new URLSearchParams(location.search);
const preset=params.get('preset')||'x2';
const cfg={preset,title:"At home",clock:true, readings:ids.slice(0,3),tiles:ids.slice(3,9),devices:ids.slice(9)};
const states=Object.fromEntries(sample.map(([entity_id,friendly_name,state,icon,attrs])=>[entity_id,{entity_id,state,attributes:{friendly_name,icon,...attrs}}]));
const mock={states,formatEntityState(e){return e.attributes.unit_of_measurement?e.state+' '+e.attributes.unit_of_measurement:e.state[0].toUpperCase()+e.state.slice(1)},async callService(domain,service,data){
  if(service==='toggle'){const id=data.entity_id; states[id]={...states[id],state:states[id].state==='on'?'off':'on'};el.hass=mock}
}};
el.hass=mock;el.setConfig(cfg);
</script>`;
writeFileSync("dist/demo.html",fixture);
