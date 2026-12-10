import type { CaptureResult, PostHog } from "posthog-js";
import { analyticsConfig, analyticsHost } from "./analytics-config";
import { cleanUrlProperties } from "./analytics-url";

// Optional PostHog analytics. Nothing loads or reaches /ingest until the visitor clicks
// "Allow analytics" on the consent bar; "No thanks" or no choice means nothing is captured.

export type ConsentChoice = "granted" | "denied";
export type EventProperties = Readonly<
  Record<string, string | number | boolean>
>;
type CaptureOptions = {
  readonly beacon?: boolean;
  readonly set?: EventProperties;
};
type Pending = readonly [string, EventProperties, CaptureOptions];

export const consentKey: string = "uppercut.analytics-consent.v1";
// The furthest point reached, kept only while analytics is allowed.
export const furthestKey: string = "starter.analytics-furthest.v1";

let client: PostHog | null = null;
let loading: boolean = false;
let pending: Pending[] = [];
let choice: ConsentChoice | null = null;
let listeners: Set<() => void> = new Set();
let loadPosthog: () => Promise<PostHog> = (): Promise<PostHog> =>
  import("posthog-js").then(({ posthog }): PostHog => posthog);

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function analyticsAvailable(): boolean {
  return (
    typeof window !== "undefined" && analyticsHost(window.location.hostname)
  );
}

export function readConsent(): ConsentChoice | null {
  if (choice !== null) return choice;
  try {
    const saved: string | null | undefined = storage()?.getItem(consentKey);
    if (saved === "granted" || saved === "denied") choice = saved;
  } catch {
    // Ask again when storage is unavailable.
  }
  return choice;
}

/** True when this host runs analytics and the visitor allowed it. */
export function active(): boolean {
  return analyticsAvailable() && readConsent() === "granted";
}

function send(posthog: PostHog, [event, properties, options]: Pending): void {
  posthog.capture(event, properties, {
    ...(options.beacon ? { transport: "sendBeacon" as const } : {}),
    ...(options.set ? { $set: options.set } : {}),
  });
}

function load(): void {
  if (client !== null || loading) return;
  loading = true;
  void loadPosthog().then((posthog: PostHog): void => {
    posthog.init(analyticsConfig.projectToken, {
      api_host: analyticsConfig.apiHost,
      // Share the id across uppercut-labs.com subdomains. Preview hosts sit under workers.dev, a public
      // suffix where the parent-domain cookie check is rejected (Firefox logs an error), so stay host-only there.
      cross_subdomain_cookie: /(^|\.)uppercut-labs\.com$/.test(
        window.location.hostname,
      ),
      ui_host: analyticsConfig.uiHost,
      // Stay off until the opt-in below, and keep no cookies or storage while off.
      opt_out_capturing_by_default: true,
      opt_out_persistence_by_default: true,
      capture_pageview: "history_change",
      capture_pageleave: true,
      person_profiles: "always",
      disable_surveys: true,
      disable_conversations: true,
      disable_product_tours: true,
      disable_web_experiments: true,
      advanced_disable_feature_flags: true,
      mask_personal_data_properties: true,
      session_recording: { maskAllInputs: true },
      before_send(event: CaptureResult | null): CaptureResult | null {
        if (event === null) return null;
        cleanUrlProperties(event.properties);
        cleanUrlProperties(event.$set);
        cleanUrlProperties(event.$set_once);
        return event;
      },
    });
    // Still allowed? The visitor may have declined while the module loaded.
    if (!active()) {
      posthog.opt_out_capturing();
      return;
    }
    posthog.opt_in_capturing();
    client = posthog;
    for (const item of pending.splice(0)) send(posthog, item);
  });
}

/** Starts PostHog on page load when this browser already allowed analytics. */
export function startAnalytics(): void {
  if (active()) load();
}

export function subscribeConsent(listener: () => void): () => void {
  listeners.add(listener);
  return (): void => {
    listeners.delete(listener);
  };
}

function isPosthogKey(name: string): boolean {
  return name.startsWith("ph_") || name.startsWith("__ph_");
}

function forgetPosthog(): void {
  try {
    for (const store of [window.localStorage, window.sessionStorage]) {
      for (const key of Object.keys(store))
        if (isPosthogKey(key) || key === furthestKey) store.removeItem(key);
    }
  } catch {
    // Storage may be unavailable; the saved decline still keeps PostHog from loading again.
  }
  for (const cookie of document.cookie.split(";")) {
    const name: string = cookie.split("=")[0]?.trim() ?? "";
    if (!isPosthogKey(name)) continue;
    for (const domain of [
      "",
      `; Domain=${window.location.hostname}`,
      "; Domain=uppercut-labs.com",
    ])
      document.cookie = `${name}=; Max-Age=0; Path=/${domain}; SameSite=Lax; Secure`;
  }
}

export function chooseAnalytics(value: ConsentChoice): void {
  const wasRunning: boolean = client !== null || loading;
  choice = value;
  try {
    storage()?.setItem(consentKey, value);
  } catch {
    // The current-page choice still works.
  }
  for (const listener of listeners) listener();
  if (value === "granted") {
    startAnalytics();
    return;
  }
  pending = [];
  if (!wasRunning) return;
  client?.opt_out_capturing();
  forgetPosthog();
  // Unload PostHog's listeners, timers and recorder; the saved decline prevents reloading it.
  window.location.reload();
}

/** Captures an event when analytics is allowed; otherwise does nothing. */
export function track(
  event: string,
  properties: EventProperties = {},
  options: CaptureOptions = {},
): void {
  if (!active()) return;
  if (client !== null) send(client, [event, properties, options]);
  else {
    pending.push([event, properties, options]);
    load();
  }
}

/** Test hook: forget module state between cases, with a stand-in for posthog-js. */
export function resetAnalyticsForTests(loader: () => Promise<PostHog>): void {
  loadPosthog = loader;
  client = null;
  loading = false;
  pending = [];
  choice = null;
  listeners = new Set();
}

export function pendingEventsForTests(): readonly Pending[] {
  return pending;
}
