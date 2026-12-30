import { defineConfig } from "vite";

// Do not import the private panel config or copy its public directory.
export default defineConfig({
  publicDir: false,
  envFile: false,
  plugins: [{
    name: "dashy-isolated-build",
    generateBundle(_, bundle) {
      for (const output of Object.values(bundle)) {
        if (output.type !== "chunk") this.error("Unexpected card asset");
        for (const id of Object.keys(output.modules)) {
          if (!/\/src\/card\.(ts|css\?inline)$/.test(id)) this.error("Unexpected input " + id);
        }
      }
    },
  }],
  build: {
    outDir: "dist/marketplace",
    emptyOutDir: true,
    lib: { entry: "src/card.ts", formats: ["es"], fileName: () => "dashy-card.js" },
    minify: "esbuild",
  },
});
