import { defineConfig, transformWithEsbuild } from "vite";
import { gzipSync } from "node:zlib";

export default defineConfig({
  publicDir: false,
  envFile: false,
  define: { __DASHY_BUNDLED_DASHBOARD_CONFIG__: "null" },
  plugins: [{
    name: "public-panel",
    async renderChunk(code) {
      // Library mode preserves whitespace by default. This is a final browser module.
      return transformWithEsbuild(code, "panel.js", {minify: true, target: "es2022"});
    },
    generateBundle(_, bundle) {
      const outputs = Object.values(bundle);
      const file = outputs[0];
      if (outputs.length !== 1 || file.type !== "chunk") this.error("Expected one module");
      for (const id of Object.keys(file.modules)) {
        if (!/\/src\/(integration|panel|chart|icons|config|media|services)\.ts$/.test(id)) {
          this.error("Unexpected panel input " + id);
        }
      }
      if (/sample_|dashy\.config|PRIVATE_BUILD_CANARY|dashy-card|dashy-dashboard-panel|__DASHY_BUNDLED/.test(file.code)) {
        this.error("Unexpected private, sample or legacy input");
      }
      if (gzipSync(file.code).length > 20 * 1024) this.error("Panel exceeds 20 KiB gzip");
    },
  }],
  build: {
    outDir: "dist/integration",
    emptyOutDir: true,
    lib: { entry: "src/integration.ts", formats: ["es"], fileName: () => "panel.js" },
  },
});
