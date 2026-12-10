// PostHog settings for Starter Pack. The project token is public by design: it only lets a
// browser send events to project 715248 (US cloud), which uppercut-labs.com shares. PostHog's
// $host property tells the two sites apart.
export const analyticsConfig = {
  projectToken: "phc_mz7awheqL6zxHBt4irdwvJTyffTSWo9rsiGVDD3d8Njv",
  // Same-origin reverse proxy in the Worker (src/posthog-proxy.ts).
  apiHost: "/ingest",
  uiHost: "https://us.posthog.com",
  // The consent bar and analytics only run on these hosts.
  siteHosts: ["starter.uppercut-labs.com"],
  // The add-posthog-analytics preview Worker, so events can be checked before release. Its
  // events carry this $host, so they are easy to filter out.
  previewHosts: [
    "starter-pack-add-posthog-analytics.uppercut-labs.workers.dev",
  ],
} as const;

export function analyticsHost(hostname: string): boolean {
  return (
    (analyticsConfig.siteHosts as readonly string[]).includes(hostname) ||
    (analyticsConfig.previewHosts as readonly string[]).includes(hostname)
  );
}
