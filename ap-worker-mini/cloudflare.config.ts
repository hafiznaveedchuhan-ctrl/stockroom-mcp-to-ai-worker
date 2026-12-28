import { bindings, defineConfig, exports } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };
export default defineConfig(({ mode }) => {
  const local = mode !== "production";
  const name = "ap-worker-mini";
  return {
    worker: {
      name,
      entrypoint,
      compatibilityDate: "2026-12-19",
      workersDev: true,
      previewUrls: false,
      observability: {
        enabled: true,
        logs: { enabled: true, invocationLogs: true },
        traces: { enabled: true, headSamplingRate: 1 },
      },
      exports: { UserState: exports.durableObject({ storage: "sqlite" }) },
      env: {
        BETTER_AUTH_URL: bindings.text(
          local
            ? "http://localhost:8787"
            : "https://" + name + ".hafiznaveedchuhan.workers.dev",
        ),
        BETTER_AUTH_SECRET: bindings.secret(),
        REQUEST_STATE_KEY: bindings.secret(),
        AUTH_DB: bindings.d1({
          name: name + "-auth",
          id:
            process.env.AP_MINI_D1_ID ??
            "00000000-0000-0000-0000-000000000000",
        }),
        HYPERDRIVE: bindings.hyperdrive({
          id:
            process.env.AP_MINI_HD_ID ?? "00000000000000000000000000000000",
          dev: {
            connectionString:
              process.env
                .CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE ??
              "postgres://local:" +
                crypto.randomUUID() +
                "@127.0.0.1:5432/ap_mini",
          },
        }),
      },
    },
  };
});
