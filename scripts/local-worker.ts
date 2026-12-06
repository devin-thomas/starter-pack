import { build } from "esbuild";
import { Miniflare, convertV4MiniflareOptions, type V4WorkerOptions } from "miniflare";
import { unstable_getMiniflareWorkerOptions } from "wrangler";

type GatewayFetch = (request: Request) => Response | Promise<Response>;
type ServiceDesignator = NonNullable<V4WorkerOptions["serviceBindings"]>[string];

function withGateway(declared: unknown, gateway: GatewayFetch): NonNullable<V4WorkerOptions["serviceBindings"]> {
  const services: Record<string, ServiceDesignator> = {};
  if (typeof declared !== "object" || declared === null) {
    throw new Error("The local worker has no service bindings to stub.");
  }
  for (const [name, binding] of Object.entries(declared)) services[name] = binding as ServiceDesignator;
  services["AI_GATEWAY"] = gateway;
  return services;
}

export async function createLocalWorker(
  redirects = "disabled",
  options: {
    bindings?: Record<string, string>;
    gateway?: GatewayFetch;
    stripCfConnectingIp?: boolean;
  } = {},
) {
  const output = await build({ entryPoints: ["src/worker.ts"], bundle: true, write: false, format: "esm", platform: "browser" });
  // The bundle has no external text/data modules; Miniflare's v4 adapter rejects module rules.
  const { workerOptions: { modulesRules: _moduleRules, ...workerOptions } } = unstable_getMiniflareWorkerOptions("wrangler.jsonc");
  // The configured gateway service is not part of this repo. Local checks use a stub.
  const gateway: GatewayFetch =
    options.gateway ??
    (async () =>
      new Response("The guide is temporarily unavailable.", {
        status: 503,
        headers: { "content-type": "text/plain; charset=utf-8" },
      }));
  return new Miniflare(
    convertV4MiniflareOptions({
      ...workerOptions,
      modules: true,
      script: output.outputFiles[0].text,
      bindings: { LEGACY_HUMAN_REDIRECTS: redirects, ...options.bindings },
      serviceBindings: withGateway(workerOptions.serviceBindings, gateway),
      ...(options.stripCfConnectingIp === undefined ? {} : { stripCfConnectingIp: options.stripCfConnectingIp }),
    }),
  );
}
