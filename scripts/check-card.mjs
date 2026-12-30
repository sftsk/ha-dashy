import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { gzipSync } from "node:zlib";

const filename = "dashy-card.js";
const dir = "dist/marketplace";
assert.deepEqual(readdirSync(dir), [filename]);
const code = readFileSync(dir + "/" + filename, "utf8");
assert.ok(code.includes("dashy-card") && code.includes("getConfigForm"));
assert.doesNotMatch(code, /dashy-dashboard-panel|dashy\.config|sample_|PRIVATE_BUILD_CANARY|__DASHY_BUNDLED/);
const compressed = gzipSync(code).length;
console.log(Buffer.byteLength(code), "bytes /", compressed, "gzip");
assert.ok(compressed <= 6144, "Card exceeded 6 KiB gzip budget");
