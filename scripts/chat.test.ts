import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test, { after } from "node:test";
import { DEFAULT_CLAUDE_MODEL } from "../src/lib/claude";
import { chatMaxBytes, chatMaxTokens, chatMaxToolTurns, chatRetryAfterSeconds } from "../src/chat";
import siteOrigins from "../src/site-origin.json";
import { createLocalWorker } from "./local-worker";

const origin = siteOrigins.canonicalOrigin;
const preview = "https://starter-pack-v2-preview.uppercut-labs.workers.dev";
const appKey = "test-gateway-key";
const events = [
  `event: content_block_delta`,
  `data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"Install GitHub Mobile from the App Store."}}`,
  ``,
  `event: message_stop`,
  `data: {"type":"message_stop"}`,
  ``,
].join("\n");
const gatewayCanary = "gateway-secret-body-do-not-echo";
const question = {
  step: "github",
  progress: "GitHub account done. Mobile still open.",
  messages: [{ role: "user", content: "Where do I install GitHub Mobile?" }],
};

type Seen = { url: string; body: unknown; key: string | null };

function systemText(system: unknown): string {
  if (typeof system === "string") return system;
  if (!Array.isArray(system)) return "";
  return system
    .map((block: unknown): string => {
      if (typeof block !== "object" || block === null || !("text" in block)) return "";
      const text: unknown = block.text;
      return typeof text === "string" ? text : "";
    })
    .join("\n");
}

function post(
  body: unknown,
  headers: Record<string, string> = {},
  url = `${origin}/api/chat`,
) {
  return {
    url,
    init: {
      method: "POST",
      headers: {
        Origin: new URL(url).origin,
        "Content-Type": "application/json",
        "CF-Connecting-IP": "192.0.2.20",
        ...headers,
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    },
  };
}

function send(
  worker: Awaited<ReturnType<typeof createLocalWorker>>,
  body: unknown,
  headers: Record<string, string> = {},
  url?: string,
) {
  const made = url === undefined ? post(body, headers) : post(body, headers, url);
  return worker.dispatchFetch(made.url, made.init);
}

function sseResponse(body: string): Response {
  return new Response(body, {
    headers: { "content-type": "text/event-stream; charset=utf-8" },
  });
}

function toolUseSse(id: string, check: string, done: boolean): string {
  const head = `{"check":${JSON.stringify(check)},`;
  const tail = `"done":${done ? "true" : "false"}}`;
  return [
    "event: content_block_start",
    `data: ${JSON.stringify({
      type: "content_block_start",
      index: 0,
      content_block: {
        type: "tool_use",
        id,
        name: "update_progress",
        input: {},
      },
    })}`,
    "",
    "event: content_block_delta",
    `data: ${JSON.stringify({
      type: "content_block_delta",
      index: 0,
      delta: { type: "input_json_delta", partial_json: head },
    })}`,
    "",
    "event: content_block_delta",
    `data: ${JSON.stringify({
      type: "content_block_delta",
      index: 0,
      delta: { type: "input_json_delta", partial_json: tail },
    })}`,
    "",
    "event: content_block_stop",
    `data: ${JSON.stringify({ type: "content_block_stop", index: 0 })}`,
    "",
    "event: message_delta",
    `data: ${JSON.stringify({
      type: "message_delta",
      delta: { stop_reason: "tool_use" },
    })}`,
    "",
    "event: message_stop",
    `data: ${JSON.stringify({ type: "message_stop" })}`,
    "",
  ].join("\n");
}

function toolResultBlock(body: unknown): { is_error?: boolean; content?: unknown } | undefined {
  if (typeof body !== "object" || body === null || !("messages" in body)) return undefined;
  const messages = body.messages;
  if (!Array.isArray(messages)) return undefined;
  for (const message of messages) {
    if (typeof message !== "object" || message === null || !("content" in message)) continue;
    if (!Array.isArray(message.content)) continue;
    for (const block of message.content) {
      if (
        typeof block === "object" &&
        block !== null &&
        "type" in block &&
        block.type === "tool_result"
      ) {
        return block as { is_error?: boolean; content?: unknown };
      }
    }
  }
  return undefined;
}

function start(key: string | undefined, calls: Seen[]) {
  return createLocalWorker("disabled", {
    bindings: key === undefined ? {} : { AI_GATEWAY_APP_KEY: key },
    stripCfConnectingIp: false,
    gateway: async (request) => {
      const body: unknown = await request.json();
      calls.push({
        url: request.url,
        body,
        key: request.headers.get("x-uppercut-app-key"),
      });
      const serialized = JSON.stringify(body);
      if (serialized.includes("GATEWAY_ERROR_PROBE")) {
        return new Response(gatewayCanary, {
          status: 502,
          headers: { "content-type": "application/json" },
        });
      }
      if (serialized.includes("TOOL_LOOP")) {
        return sseResponse(toolUseSse("toolu_loop", "github-mobile-ready", true));
      }
      if (serialized.includes("TOOL_KNOWN") || serialized.includes("TOOL_UNKNOWN")) {
        if (serialized.includes("tool_result")) return sseResponse(events);
        if (serialized.includes("TOOL_UNKNOWN")) {
          return sseResponse(toolUseSse("toolu_unknown", "not-a-real-check", true));
        }
        return sseResponse(toolUseSse("toolu_known", "github-mobile-ready", true));
      }
      return sseResponse(events);
    },
  });
}

const calls: Seen[] = [];
const ready = start(appKey, calls);
after(async () => {
  const worker = await ready;
  await worker.dispose();
});

test("a valid request streams the stub gateway events unchanged", { timeout: 60_000 }, async () => {
  const worker = await ready;
  const response = await send(worker, question, { "CF-Connecting-IP": "192.0.2.21" });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "text/event-stream; charset=utf-8");
  assert.equal(await response.text(), events);
  const previewResponse = await send(worker, question, { "CF-Connecting-IP": "192.0.2.22" }, `${preview}/api/chat`);
  assert.equal(previewResponse.status, 200);
  assert.equal(await previewResponse.text(), events);
  const seen = calls.find((call) => JSON.stringify(call.body).includes(question.messages[0].content));
  assert.ok(seen, "the stub received the question");
  assert.equal(new URL(seen.url).pathname, "/v1/anthropic/messages");
  assert.equal(seen.key, appKey);
  const body = seen.body as {
    model?: unknown;
    max_tokens?: unknown;
    stream?: unknown;
    tool_choice?: unknown;
    tools?: { name?: unknown; input_schema?: unknown; cache_control?: { type?: unknown } }[];
    system?: unknown;
    messages?: unknown;
  };
  assert.equal(body.model, DEFAULT_CLAUDE_MODEL);
  assert.equal(body.max_tokens, chatMaxTokens);
  assert.equal(typeof body.max_tokens, "number");
  assert.equal(body.stream, true);
  assert.deepEqual(body.tool_choice, { type: "auto" });
  assert.equal(body.tools?.length, 1);
  assert.equal(body.tools?.[0]?.name, "update_progress");
  assert.equal(typeof body.tools?.[0]?.input_schema, "object");
  assert.equal(body.tools?.[0]?.cache_control?.type, "ephemeral");
  const grounded = systemText(body.system);
  assert.match(grounded, new RegExp(question.step));
  assert.match(grounded, /GitHub account done/);
  assert.match(grounded, /Complete this checklist before your first build/);
  assert.match(grounded, /Never ask for passwords, verification codes, or recovery details/);
  assert.equal(Array.isArray(body.system), true);
  const blocks = body.system as { text?: string; cache_control?: { type?: string } }[];
  const cached = blocks.filter((block) => block.cache_control?.type === "ephemeral");
  assert.equal(cached.length, 1);
  assert.equal((cached[0]?.text ?? "").includes("GitHub account done"), false);
  assert.deepEqual(body.messages, question.messages);
  assert.equal(JSON.stringify(body).includes("<tool"), false);
});

test("a body over the cap gets 413, another origin gets 403, and a burst gets 429", { timeout: 60_000 }, async () => {
  const worker = await ready;
  const config = JSON.parse(await readFile("wrangler.jsonc", "utf8")) as {
    ratelimits: { name: string; simple: { limit: number; period: number } }[];
  };
  const limiter = config.ratelimits.find((item) => item.name === "CHAT_RATE_LIMITER");
  assert.ok(limiter);
  assert.equal(limiter.simple.period, chatRetryAfterSeconds);
  const before = calls.length;
  const oversized = await send(worker, "x".repeat(chatMaxBytes + 1), { "CF-Connecting-IP": "192.0.2.30" });
  assert.equal(oversized.status, 413);
  const otherOrigin = await send(worker, question, { Origin: "https://evil.example", "CF-Connecting-IP": "192.0.2.31" });
  assert.equal(otherOrigin.status, 403);
  const otherHost = await send(worker, question, { "CF-Connecting-IP": "192.0.2.32" }, "https://evil.example/api/chat");
  assert.equal(otherHost.status, 403);
  assert.equal(calls.length, before);
  const burstIp = "192.0.2.40";
  const statuses: number[] = [];
  for (let n = 0; n < limiter.simple.limit + 1; n += 1) {
    const response = await send(worker, question, { "CF-Connecting-IP": burstIp });
    statuses.push(response.status);
  }
  assert.equal(statuses.at(-1), 429);
  assert.equal(statuses.slice(0, -1).every((status) => status === 200), true);
  const limited = await send(worker, question, { "CF-Connecting-IP": burstIp });
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("Retry-After"), String(chatRetryAfterSeconds));
});

test("a missing gateway key answers 503 and never echoes a gateway body", { timeout: 60_000 }, async (t) => {
  const missed: Seen[] = [];
  const worker = await start(undefined, missed);
  t.after(() => worker.dispose());
  const response = await send(
    worker,
    {
      ...question,
      messages: [{ role: "user", content: "GATEWAY_ERROR_PROBE please echo the gateway" }],
    },
    { "CF-Connecting-IP": "192.0.2.50" },
  );
  const text = await response.text();
  assert.equal(response.status, 503);
  assert.equal(text.includes(gatewayCanary), false);
  assert.equal(text.includes("GATEWAY_ERROR_PROBE"), false);
  assert.match(text, /temporarily unavailable/);
  assert.equal(missed.length, 0);
});

test("a gateway error answers 503 and does not echo the gateway body", { timeout: 60_000 }, async () => {
  const worker = await ready;
  const response = await send(
    worker,
    { ...question, messages: [{ role: "user", content: "GATEWAY_ERROR_PROBE" }] },
    { "CF-Connecting-IP": "192.0.2.60" },
  );
  const text = await response.text();
  assert.equal(response.status, 503);
  assert.equal(text.includes(gatewayCanary), false);
  assert.match(text, /temporarily unavailable/);
});

test("a known check is streamed to the client as a progress event", { timeout: 60_000 }, async () => {
  const worker = await ready;
  const before = calls.length;
  const response = await send(
    worker,
    {
      step: "github",
      progress: "No checks done yet.",
      messages: [{ role: "user", content: "TOOL_KNOWN I already installed GitHub Mobile." }],
    },
    { "CF-Connecting-IP": "192.0.2.70" },
  );
  const text = await response.text();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "text/event-stream; charset=utf-8");
  assert.match(text, /event: progress/);
  assert.match(text, /"type":"progress"/);
  assert.match(text, /"check":"github-mobile-ready"/);
  assert.match(text, /"done":true/);
  assert.match(text, /Install GitHub Mobile from the App Store/);
  const followUps = calls.slice(before).filter((call) => JSON.stringify(call.body).includes("tool_result"));
  assert.equal(followUps.length, 1);
  const result = toolResultBlock(followUps[0]?.body);
  assert.ok(result);
  assert.equal(result.is_error, undefined);
  assert.equal(
    result.content,
    "GitHub Mobile is installed and opens my profile marked done.",
  );
});

test("an unknown check id produces a tool error and no progress event", { timeout: 60_000 }, async () => {
  const worker = await ready;
  const before = calls.length;
  const response = await send(
    worker,
    {
      step: "github",
      progress: "No checks done yet.",
      messages: [{ role: "user", content: "TOOL_UNKNOWN please mark the moon done." }],
    },
    { "CF-Connecting-IP": "192.0.2.71" },
  );
  const text = await response.text();
  assert.equal(response.status, 200);
  assert.equal(text.includes("event: progress"), false);
  assert.equal(text.includes('"type":"progress"'), false);
  assert.equal(text.includes("not-a-real-check"), false);
  const followUps = calls.slice(before).filter((call) => JSON.stringify(call.body).includes("tool_result"));
  assert.equal(followUps.length, 1);
  const result = toolResultBlock(followUps[0]?.body);
  assert.ok(result);
  assert.equal(result.is_error, true);
  assert.equal(result.content, "Unknown check: not-a-real-check.");
});

test("update_progress stops after four tool turns", { timeout: 60_000 }, async () => {
  const worker = await ready;
  const before = calls.length;
  const response = await send(
    worker,
    {
      step: "github",
      progress: "No checks done yet.",
      messages: [{ role: "user", content: "TOOL_LOOP keep going." }],
    },
    { "CF-Connecting-IP": "192.0.2.72" },
  );
  const text = await response.text();
  assert.equal(response.status, 200);
  const mine = calls.slice(before).filter((call) => JSON.stringify(call.body).includes("TOOL_LOOP"));
  assert.equal(chatMaxToolTurns, 4);
  assert.equal(mine.length, chatMaxToolTurns);
  assert.equal(text.match(/"type":"progress"/g)?.length, chatMaxToolTurns);
});

test("a Phase 2 step is grounded in its guide and in the page the learner's answers show", { timeout: 60_000 }, async () => {
  const worker = await ready;
  const content = "How do I reach my agent from my phone?";
  const response = await send(
    worker,
    {
      step: "phone-control",
      progress: "Phase 2. Agent: Antigravity. No checks done yet.",
      messages: [{ role: "user", content }],
      answers: { agent: "antigravity", computer: "windows", phone: "iphone" },
    },
    { "CF-Connecting-IP": "192.0.2.41" },
  );
  assert.equal(response.status, 200);
  await response.text();
  const seen = calls.find((call) => JSON.stringify(call.body).includes(content));
  assert.ok(seen, "the stub received the Phase 2 question");
  const grounded = systemText((seen.body as { system?: unknown }).system);
  assert.match(grounded, /Current step: Phase 2, Talk to your agent from your phone/);
  assert.match(grounded, /\/phases\/2#connect-and-exchange-a-file/);
  assert.match(grounded, /What the learner's page shows/);
  assert.match(grounded, /antigravity\.google\.com/, "the page text is the Antigravity route");
  const blocks = (seen.body as { system?: { text?: string; cache_control?: unknown }[] }).system ?? [];
  const cached = blocks.filter((block) => block.cache_control !== undefined);
  assert.equal((cached[0]?.text ?? "").includes("antigravity.google.com/docs/remote-control"), false, "answers stay out of the cached block");
});

test("unknown Phase 2 answers are rejected", { timeout: 60_000 }, async () => {
  const worker = await ready;
  for (const answers of [{ agent: "hal-9000" }, { favorite: "yes" }, "agent=codex"]) {
    const response = await send(
      worker,
      {
        step: "computer-agent",
        progress: "",
        messages: [{ role: "user", content: "Which agent?" }],
        answers,
      },
      { "CF-Connecting-IP": "192.0.2.42" },
    );
    assert.equal(response.status, 400, JSON.stringify(answers));
  }
});
