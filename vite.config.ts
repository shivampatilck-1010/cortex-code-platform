import { defineConfig } from "vite";
// @ts-ignore
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";
// @ts-ignore
import { cdnAdapter } from "@vinext/cloudflare/cache/cdn-adapter";

export default defineConfig({
  plugins: [
    vinext({
      cache: { cdn: cdnAdapter() },
    }),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
  ],
  worker: {
    format: "es",
    plugins: () => [
      {
        name: "worker-preserve-typeof-window",
        enforce: "post",
        options: {
          order: "post",
          handler(opts) {
            if (opts.transform?.define && "typeof window" in opts.transform.define) {
              delete opts.transform.define["typeof window"];
            }
          },
        },
      },
    ],
  },
  optimizeDeps: {
    exclude: [
      "@huggingface/transformers",
      "onnxruntime-web",
      "onnxruntime-node",
      "sharp",
    ],
  },
  build: {
    sourcemap: false,
    minify: false,
    reportCompressedSize: false,
  },
});
