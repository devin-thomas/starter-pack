import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import type { PostHog } from "posthog-js";
import { analyticsConfig, analyticsHost } from "../src/analytics-config";
import {
  chooseAnalytics,
  consentKey,
  furthestKey,
  readConsent,
  resetAnalyticsForTests,
  startAnalytics,
  track,
} from "../src/analytics";
import {
  courseLength,
  placeForPath,
  trackAdvance,
  trackFlowEvent,
  trackPhaseEvent,
  trackPhaseFinish,
  trackPlace,
} from "../src/analytics-progress";
import { phase1Steps } from "../src/flow";
import { stepsOf } from "../src/phase-flow";
import { phaseSteps } from "../src/phase-steps";
import { posthogUpstream, routePosthog } from "../src/posthog-proxy";
import { finishOffer } from "../src/FinishOffer";
import worker from "../src/worker";
import type { FeedbackEnv } from "../src/worker";

type Captured = { event: string; properties: Record<string, unknown>; options: Record<string, unknown> };

class FakeStorage {
  items: Map<string, string> = new Map();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
  removeItem(key: string): void {
    this.items.delete(key);
  }
}

type Page = {
  captured: Captured[];
  calls: string[];
  storage: FakeStorage;
  reloads: number;
  loads: number;
  cookies: string[];
  go(path: string): void;
  flush(): Promise<void>;
};

const preview: string = analyticsConfig.previewHosts[0];

function page(hostname: string = "starter.uppercut-labs.com", saved?: string): Page {
  const storage = new FakeStorage();
  if (saved !== undefined) storage.setItem(consentKey, saved);
  const result: Page = {
    captured: [],
    calls: [],
    storage,
    reloads: 0,
    loads: 0,
    cookies: [],
    go(path: string): void {
      location.pathname = path;
    },
    async flush(): Promise<void> {
      for (let i = 0; i < 5; i += 1) await Promise.resolve();
    },
  };
  const location = {
    hostname,
    pathname: "/",
    reload(): void {
      result.reloads += 1;
    },
  };
  const fakePosthog = {
    init(token: string, config: Record<string, unknown>): void {
      result.calls.push(`init:${token}`);
      assert.equal(config["api_host"], "/ingest");
      assert.equal(config["ui_host"], "https://us.posthog.com");
      assert.equal(config["opt_out_capturing_by_default"], true);
      assert.equal(config["opt_out_persistence_by_default"], true);
      assert.equal(config["capture_pageview"], "history_change");
      assert.deepEqual(config["session_recording"], { maskAllInputs: true });
    },
    opt_in_capturing(): void {
      result.calls.push("opt_in");
    },
    opt_out_capturing(): void {
      result.calls.push("opt_out");
    },
    capture(event: string, properties: Record<string, unknown>, options: Record<string, unknown>): void {
      result.captured.push({ event, properties, options });
    },
  };
  Object.assign(globalThis, {
    window: {
      location,
      localStorage: storage,
      sessionStorage: new FakeStorage(),
      scrollY: 0,
      innerHeight: 800,
      addEventListener(): void {},
      removeEventListener(): void {},
    },
    document: {
      documentElement: { scrollHeight: 4000 },
      get cookie(): string {
        return "";
      },
      set cookie(value: string) {
        result.cookies.push(value);
      },
    },
  });
  resetAnalyticsForTests(async (): Promise<PostHog> => {
    result.loads += 1;
    return fakePosthog as unknown as PostHog;
  });
  return result;
}

test("host allowlist: the Starter Pack host and the named preview Worker only", (): void => {
  assert.equal(analyticsHost("starter.uppercut-labs.com"), true);
  assert.equal(analyticsHost(preview), true);
  assert.equal(preview, "starter-pack-add-posthog-analytics.uppercut-labs.workers.dev");
  for (const host of ["starter.devthomas.site", "uppercut-labs.com", "127.0.0.1", "localhost", "starter-pack-v2-preview.uppercut-labs.workers.dev"])
    assert.equal(analyticsHost(host), false, host);
});

test("nothing loads or is captured before a choice, after No thanks, or off the allowed hosts", async (): Promise<void> => {
  for (const [host, saved] of [["starter.uppercut-labs.com", undefined], ["starter.uppercut-labs.com", "denied"], ["127.0.0.1", "granted"]] as const) {
    const visit = page(host, saved);
    startAnalytics();
    visit.go("/start/ai-app");
    trackPlace("/start/ai-app", []);
    trackFlowEvent({ type: "choose", field: "builder", value: "lovable" });
    track("starter_upsell_clicked");
    await visit.flush();
    assert.equal(visit.loads, 0, `${host} ${saved}`);
    assert.deepEqual(visit.captured, []);
    assert.equal(visit.storage.getItem(furthestKey), null);
  }
});

test("Allow loads PostHog once, opts in and sends queued events", async (): Promise<void> => {
  const visit = page(preview);
  assert.equal(readConsent(), null);
  chooseAnalytics("granted");
  track("phase_started", { phase: 1 });
  track("step_viewed", { phase: 1 });
  await visit.flush();
  assert.equal(visit.loads, 1);
  assert.deepEqual(visit.calls, [`init:${analyticsConfig.projectToken}`, "opt_in"]);
  assert.deepEqual(visit.captured.map((item) => item.event), ["phase_started", "step_viewed"]);
  assert.equal(visit.storage.getItem(consentKey), "granted");
});

test("progress: phase, step, furthest point, finish and the upsell", async (): Promise<void> => {
  const visit = page("starter.uppercut-labs.com", "granted");
  startAnalytics();
  await visit.flush();
  const first = phase1Steps[0]?.key ?? "";
  const second = phase1Steps[1]?.key ?? "";
  trackPlace(`/start/${first}`, []);
  trackAdvance(`/start/${first}`, `/start/${second}`);
  trackPlace(`/start/${second}`, []);
  trackAdvance(`/start/${second}`, `/start/${first}`);
  trackPlace(`/start/${first}`, []);
  trackPlace("/start/finish", []);
  trackPhaseFinish(1);
  const lastPhase3 = stepsOf(3, phaseSteps).at(-1)?.key ?? "";
  trackAdvance(`/phase-3/${lastPhase3}`, "/phase-3/finish");
  trackPlace("/phase-3/finish", []);
  trackPhaseFinish(3);
  track("starter_upsell_clicked", { phase: 3, ref: "starter-finish" }, {});
  const events = visit.captured.map((item) => item.event);
  assert.deepEqual(events, [
    "phase_started",
    "step_viewed",
    "progress_reached",
    "step_completed",
    "step_viewed",
    "progress_reached",
    "phase_started",
    "step_viewed",
    "progress_reached",
    "phase_completed",
    "step_completed",
    "progress_reached",
    "phase_completed",
    "finish_screen_viewed",
    "starter_upsell_clicked",
  ]);
  const reached = visit.captured.filter((item) => item.event === "progress_reached");
  assert.deepEqual(reached.at(-1)?.options, { $set: { furthest_phase: 3, furthest_step: "finish", furthest_rank: courseLength } });
  assert.deepEqual(visit.captured[1]?.properties, { phase: 1, step: first, step_index: 1, step_count: phase1Steps.length });
  assert.deepEqual(visit.captured.at(-1)?.options, {});
  assert.equal(visit.storage.getItem(furthestKey), String(courseLength));
});

test("every course place maps from its address", (): void => {
  for (const step of phase1Steps) assert.equal(placeForPath(`/start/${step.key}`)?.phase, 1);
  for (const phase of [2, 3] as const)
    for (const step of stepsOf(phase, phaseSteps)) assert.equal(placeForPath(`/phase-${phase}/${step.key}`)?.step, step.key);
  assert.equal(placeForPath("/start/finish")?.step, "finish");
  assert.equal(placeForPath("/phase-3/finish")?.rank, courseLength);
  assert.equal(placeForPath("/start/not-a-step"), undefined);
  assert.equal(placeForPath("/phase-4/finish"), undefined);
  assert.equal(placeForPath("/"), undefined);
});

test("choice points send ids only, never free text or links", async (): Promise<void> => {
  const visit = page("starter.uppercut-labs.com", "granted");
  startAnalytics();
  await visit.flush();
  const step = phase1Steps[0]?.key ?? "";
  visit.go(`/start/${step}`);
  trackFlowEvent({ type: "choose", field: "aiApp", value: "claude" });
  trackFlowEvent({ type: "choose", field: "builder", value: "lovable" });
  trackFlowEvent({ type: "subscriptions", value: ["xai", "anthropic"] });
  trackFlowEvent({ type: "primary", value: "anthropic" });
  trackFlowEvent({ type: "answer", key: "google.remote", value: "ready" });
  trackFlowEvent({ type: "works", value: "yes" });
  trackFlowEvent({ type: "online", value: "live" });
  trackFlowEvent({ type: "harness", value: "codex" });
  trackFlowEvent({ type: "app-link", url: "https://secret.example.com/app", share: false });
  trackFlowEvent({ type: "app-about", value: "My private idea" });
  trackFlowEvent({ type: "continue" });
  trackPhaseEvent({ type: "answer", question: "p3-lane", value: "web" });
  trackPhaseEvent({ type: "text", id: "project-idea", value: "secret words" });
  trackPhaseEvent({ type: "link", id: "project-url", url: "https://secret.example.com", share: true });
  const picks = visit.captured.map((item) => [item.properties["choice_point"], item.properties["option"]]);
  assert.deepEqual(picks, [
    ["ai_app", "claude"],
    ["builder", "lovable"],
    ["subscriptions", "anthropic,xai"],
    ["primary_subscription", "anthropic"],
    ["setup_google_remote", "ready"],
    ["app_works", "yes"],
    ["app_online", "live"],
    ["phase_2_agent", "codex"],
    ["share_app", "no"],
    ["p3_lane", "web"],
  ]);
  assert.ok(visit.captured.every((item) => item.event === "option_selected"));
  assert.equal(visit.captured[0]?.properties["step"], step);
  assert.ok(!JSON.stringify(visit.captured).includes("secret"));
  assert.ok(!JSON.stringify(visit.captured).includes("private"));
});

test("declining after allowing opts out, forgets PostHog state and reloads", async (): Promise<void> => {
  const visit = page("starter.uppercut-labs.com", "granted");
  startAnalytics();
  await visit.flush();
  visit.storage.setItem(furthestKey, "4");
  visit.storage.setItem(`ph_${analyticsConfig.projectToken}_posthog`, "{}");
  chooseAnalytics("denied");
  assert.equal(visit.calls.at(-1), "opt_out");
  assert.equal(visit.reloads, 1);
  assert.equal(visit.storage.getItem(consentKey), "denied");
  track("step_viewed");
  assert.equal(visit.captured.length, 0);
});

test("the finish offer keeps its ?ref=starter-finish link", (): void => {
  assert.equal(finishOffer.href, "https://uppercut-labs.com/?ref=starter-finish");
});

test("/ingest maps assets to us-assets and the rest to us.i.posthog.com", (): void => {
  const upstream = (path: string): string | undefined => posthogUpstream(new URL(`https://starter.uppercut-labs.com${path}`))?.toString();
  assert.equal(upstream("/ingest/static/recorder.js?v=1"), "https://us-assets.i.posthog.com/static/recorder.js?v=1");
  assert.equal(upstream("/ingest/array/phc_x/config.js"), "https://us-assets.i.posthog.com/array/phc_x/config.js");
  assert.equal(upstream("/ingest/e/?ver=1"), "https://us.i.posthog.com/e/?ver=1");
  assert.equal(upstream("/ingestion"), undefined);
});

test("the proxy forwards the body and visitor address and drops cookies", async (): Promise<void> => {
  let seen: Request | undefined;
  let body = "";
  const response = await routePosthog(
    new Request("https://starter.uppercut-labs.com/ingest/e/?compression=gzip-js", {
      method: "POST",
      body: "payload",
      headers: { cookie: "a=b", "cf-connecting-ip": "203.0.113.9", "content-type": "text/plain" },
    }),
    async (request: Request): Promise<Response> => {
      seen = request;
      body = await request.text();
      return new Response("{}", { headers: { "set-cookie": "x=1" } });
    },
  );
  assert.equal(seen?.url, "https://us.i.posthog.com/e/?compression=gzip-js");
  assert.equal(body, "payload");
  assert.equal(seen?.headers.get("x-forwarded-for"), "203.0.113.9");
  assert.equal(seen?.headers.get("cookie"), null);
  assert.equal(response?.headers.get("set-cookie"), null);
  assert.equal(response?.headers.get("cache-control"), "no-store");
});

test("the Worker only proxies /ingest on the analytics hosts", async (): Promise<void> => {
  const env = {
    ASSETS: {
      async fetch(): Promise<Response> {
        return new Response("asset", { status: 200 });
      },
    },
  } as unknown as FeedbackEnv;
  const local = await worker.fetch(new Request("https://starter.devthomas.site/ingest/e/", { method: "POST", body: "x" }), env);
  assert.notEqual(local.status, 200);
});

test("the about page describes PostHog, replay, opt-in and how to change it", async (): Promise<void> => {
  const about = await readFile("content/pages/about.md", "utf8");
  for (const phrase of ["PostHog", "Allow analytics", "session replays", "masked", "Analytics preferences", "furthest step", "No thanks"])
    assert.ok(about.includes(phrase), phrase);
  assert.ok(!about.includes("aggregate analytics"));
});
