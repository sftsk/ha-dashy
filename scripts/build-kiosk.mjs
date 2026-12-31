import { build } from "esbuild";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
const { outputFiles, metafile } = await build({
  entryPoints: ["src/kiosk.ts"],
  bundle: true,
  format: "iife",
  target: "es2020",
  write: false,
  metafile: true,
  minify: true,
  charset: "ascii",
});
if (
  Object.keys(metafile.inputs).some(
    (path) => !["src/kiosk.ts", "src/kiosk-state.ts"].includes(path),
  )
)
  throw Error("Unexpected kiosk input");
const code = outputFiles[0].text.trim();
if (/<\/script|PRIVATE_BUILD_CANARY|dashy\.config|sample_/i.test(code))
  throw Error("Unsafe kiosk bundle");
const hash = createHash("sha256").update(code).digest("base64");
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'sha256-${hash}'; connect-src 'self'; img-src 'self' data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Dashy Lite</title>
<style>body{margin:0;background:#101114;color:white;font:18px system-ui}p,a{margin:18px;color:inherit}dialog{border:none;border-radius:20px;padding:24px}dialog>*{display:block;margin:10px auto}button{padding:12px 30px}</style>
</head><body><p role="status">Connecting to Home Assistant…</p><a href="/">Open Home Assistant</a>
<dialog><strong></strong><span></span><form method="dialog"><button>Close</button></form></dialog>
<script type="module" src="/dashy-assets/panel.js"></script>
<script type="module">${code}</script></body></html>`;
writeFileSync("dist/integration/kiosk.html", html);
