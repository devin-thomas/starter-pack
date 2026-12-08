import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import {
  askDraftStorageKey,
  composerSuggestions,
  readAskDraft,
  writeAskDraft,
} from "../src/ask-draft";
import { phase1Steps } from "../src/flow";
import type { StorageLike } from "../src/flow-store";
import { StepPage } from "../src/StepPage";
import {
  agentConversationLayout,
  agentPanelMinWidth,
  createStepAsk,
  stepAskFailedLine,
  stepAskProgress,
  stepAskWorkingLine,
  stepAskWorkingVisible,
} from "../src/step-ask";
import type { StepAskSnapshot, StepAskToolCall } from "../src/step-ask";

function delta(text: string): string {
  return `event: content_block_delta\ndata: ${JSON.stringify({
    type: "content_block_delta",
    index: 0,
    delta: { type: "text_delta", text },
  })}\n\n`;
}

function sse(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { "content-type": "text/event-stream" },
  });
}

async function waitFor(ready: () => boolean): Promise<void> {
  const start: number = Date.now();
  while (!ready()) {
    if (Date.now() - start > 1000) throw new Error("timed out");
    await new Promise((resolve: (value: void) => void): void => {
      setTimeout(resolve, 5);
    });
  }
}

test("the working line is named and sending marks working before the reply", async () => {
  assert.equal(stepAskWorkingLine, "Reading this step and your progress…");
  assert.equal(stepAskWorkingLine.includes("..."), false);
  const bodies: unknown[] = [];
  let rejectFetch: (error: unknown) => void = (): void => undefined;
  const session = createStepAsk({
    step: "github",
    progress: (): string => stepAskProgress(["github-account"]),
    fetch: (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((resolve, reject): void => {
        bodies.push(JSON.parse(String(init?.body)));
        rejectFetch = reject;
        init?.signal?.addEventListener("abort", (): void => {
          reject(new DOMException("Aborted", "AbortError"));
        });
      }),
    onChange: (): void => undefined,
  });
  const started: number = performance.now();
  session.send("Where do I install GitHub Mobile?");
  const elapsed: number = performance.now() - started;
  assert.equal(session.status(), "working");
  assert.equal(stepAskWorkingVisible(session.snapshot()), true);
  assert.ok(elapsed < 100, `working status took ${elapsed}ms`);
  const body = bodies[0] as {
    step: string;
    progress: string;
    messages: { role: string; content: string }[];
  };
  assert.equal(body.step, "github");
  assert.equal(body.progress, "Checks done: github-account.");
  assert.deepEqual(body.messages, [
    { role: "user", content: "Where do I install GitHub Mobile?" },
  ]);
  session.stop();
  assert.equal(session.status(), "stopped");
  rejectFetch(new DOMException("Aborted", "AbortError"));
});

test("stop keeps the text received so far", async () => {
  const encoder: TextEncoder = new TextEncoder();
  let push: (text: string) => void = (): void => undefined;
  const stream: ReadableStream<Uint8Array> = new ReadableStream({
    start(controller: ReadableStreamDefaultController<Uint8Array>): void {
      controller.enqueue(encoder.encode(delta("Install GitHub Mobile.")));
      push = (text: string): void => {
        controller.enqueue(encoder.encode(text));
      };
    },
  });
  const session = createStepAsk({
    step: "github",
    progress: (): string => "No checks done yet.",
    fetch: async (): Promise<Response> =>
      new Response(stream, {
        status: 200,
        headers: { "content-type": "text/event-stream" },
      }),
    onChange: (): void => undefined,
  });
  session.send("Where?");
  await waitFor(
    (): boolean => session.snapshot().answer === "Install GitHub Mobile.",
  );
  const stoppedAt: number = performance.now();
  session.stop();
  assert.ok(performance.now() - stoppedAt < 100);
  assert.equal(session.status(), "stopped");
  assert.equal(session.snapshot().answer, "Install GitHub Mobile.");
  try {
    push(delta(" This should not appear."));
  } catch {
    // The aborted stream can reject a late chunk.
  }
  await new Promise((resolve: (value: void) => void): void => {
    setTimeout(resolve, 30);
  });
  assert.equal(session.status(), "stopped");
  assert.equal(session.snapshot().answer, "Install GitHub Mobile.");
  assert.equal(session.snapshot().answer.includes("should not appear"), false);
});

test("a failed request keeps a plain error and retry sends the same step", async () => {
  const bodies: unknown[] = [];
  const session = createStepAsk({
    step: "neon",
    progress: (): string => stepAskProgress([]),
    fetch: async (
      _input: RequestInfo | URL,
      init?: RequestInit,
    ): Promise<Response> => {
      bodies.push(JSON.parse(String(init?.body)));
      return new Response(
        JSON.stringify({
          ok: false,
          error: "The guide is temporarily unavailable.",
        }),
        { status: 503, headers: { "content-type": "application/json" } },
      );
    },
    onChange: (): void => undefined,
  });
  session.send("What is Neon for?");
  await waitFor((): boolean => session.status() === "failed");
  assert.equal(
    session.snapshot().error,
    "The guide is temporarily unavailable.",
  );
  assert.equal(session.snapshot().error.includes("toast"), false);
  session.retry();
  await waitFor((): boolean => bodies.length === 2);
  assert.equal(bodies.length, 2);
  for (const body of bodies) {
    const parsed = body as { step: string; messages: { content: string }[] };
    assert.equal(parsed.step, "neon");
    assert.equal(parsed.messages[0]?.content, "What is Neon for?");
  }
});

test("a network failure uses the plain fallback line", async () => {
  const session = createStepAsk({
    step: "github",
    progress: (): string => "No checks done yet.",
    fetch: async (): Promise<Response> => {
      throw new Error("socket hang up");
    },
    onChange: (): void => undefined,
  });
  session.send("Hello");
  await waitFor((): boolean => session.status() === "failed");
  assert.equal(session.snapshot().error, stepAskFailedLine);
});

test("tool calls are handed off and do not land in the answer", async () => {
  const calls: StepAskToolCall[] = [];
  const raw: string = [
    `event: content_block_delta`,
    `data: ${JSON.stringify({
      type: "content_block_delta",
      index: 0,
      delta: { type: "text_delta", text: "GitHub Mobile is the app." },
    })}`,
    ``,
    `event: content_block_start`,
    `data: ${JSON.stringify({
      type: "content_block_start",
      index: 1,
      content_block: {
        type: "tool_use",
        id: "toolu_1",
        name: "update_progress",
        input: {},
      },
    })}`,
    ``,
    `event: content_block_delta`,
    `data: ${JSON.stringify({
      type: "content_block_delta",
      index: 1,
      delta: {
        type: "input_json_delta",
        partial_json: '{"check":"github-mobile-ready","done":true}',
      },
    })}`,
    ``,
    `event: content_block_stop`,
    `data: ${JSON.stringify({ type: "content_block_stop", index: 1 })}`,
    ``,
    `event: message_stop`,
    `data: ${JSON.stringify({ type: "message_stop" })}`,
    ``,
  ].join("\n");
  const session = createStepAsk({
    step: "github",
    progress: (): string => "No checks done yet.",
    fetch: async (): Promise<Response> => sse(raw),
    onChange: (): void => undefined,
    onToolCall: (call: StepAskToolCall): void => {
      calls.push(call);
    },
  });
  session.send("Mark mobile done");
  await waitFor((): boolean => session.status() === "done");
  assert.equal(session.snapshot().answer, "GitHub Mobile is the app.");
  assert.equal(
    session.snapshot().answer.includes("github-mobile-ready"),
    false,
  );
  assert.deepEqual(calls, [
    {
      id: "toolu_1",
      name: "update_progress",
      input: { check: "github-mobile-ready", done: true },
    },
  ]);
});

test("a progress event is handed to the page and stays out of the answer", async () => {
  const seen: { check: string; done: boolean }[] = [];
  const raw: string = [
    "event: progress",
    `data: ${JSON.stringify({
      type: "progress",
      check: "github-mobile-ready",
      done: true,
    })}`,
    "",
    "event: content_block_delta",
    `data: ${JSON.stringify({
      type: "content_block_delta",
      index: 0,
      delta: { type: "text_delta", text: "Marked." },
    })}`,
    "",
    "event: message_stop",
    `data: ${JSON.stringify({ type: "message_stop" })}`,
    "",
  ].join("\n");
  const session = createStepAsk({
    step: "github",
    progress: (): string => "No checks done yet.",
    fetch: async (): Promise<Response> => sse(raw),
    onChange: (): void => undefined,
    onProgress: (progress): void => {
      seen.push(progress);
    },
  });
  session.send("I already have GitHub Mobile");
  await waitFor((): boolean => session.status() === "done");
  assert.deepEqual(seen, [{ check: "github-mobile-ready", done: true }]);
  assert.equal(session.snapshot().answer, "Marked.");
  assert.equal(session.snapshot().answer.includes("github-mobile-ready"), false);
});

test("a later question sends the earlier answer and the same step key", async () => {
  const bodies: {
    step: string;
    messages: { role: string; content: string }[];
  }[] = [];
  const session = createStepAsk({
    step: "cloudflare",
    progress: (): string => "No checks done yet.",
    fetch: async (
      _input: RequestInfo | URL,
      init?: RequestInit,
    ): Promise<Response> => {
      const body = JSON.parse(String(init?.body)) as {
        step: string;
        messages: { role: string; content: string }[];
      };
      bodies.push(body);
      const answer: string =
        bodies.length === 1 ? "Use the free plan." : "Yes.";
      return sse(delta(answer));
    },
    onChange: (): void => undefined,
  });
  session.send("Which plan?");
  await waitFor((): boolean => session.status() === "done");
  session.send("Does the free plan include DNS?");
  await waitFor((): boolean => session.snapshot().answer === "Yes.");
  assert.equal(bodies[1]?.step, "cloudflare");
  assert.deepEqual(bodies[1]?.messages, [
    { role: "user", content: "Which plan?" },
    { role: "assistant", content: "Use the free plan." },
    { role: "user", content: "Does the free plan include DNS?" },
  ]);
});

test("a blank question is not sent", async () => {
  let calls: number = 0;
  const session = createStepAsk({
    step: "github",
    progress: (): string => "No checks done yet.",
    fetch: async (): Promise<Response> => {
      calls += 1;
      return sse(delta("nope"));
    },
    onChange: (): void => undefined,
  });
  session.send("   ");
  assert.equal(session.status(), "idle");
  assert.equal(calls, 0);
});

test("the step page keeps the question field closed until Ask is opened", () => {
  const github = phase1Steps.find((step) => step.key === "github");
  assert.ok(github);
  const html: string = renderToString(
    createElement(StepPage, {
      step: github,
      backHref: "/start/ai-app",
      checked: [],
      choices: {},
      direction: 1,
      focusHeading: false,
      onToggle: (): void => undefined,
      onContinue: (): void => undefined,
      onBack: (): void => undefined,
    }),
  );
  assert.match(html, /class="[^"]*\bstep-ask-open"/);
  assert.match(html, /data-composer="closed"/);
  // The conversation, its composer and its starting points open on the
  // client; the server renders only the button that opens them.
  assert.match(html, />Ask Starter Bot</);
  assert.doesNotMatch(html, /<textarea/);
  assert.doesNotMatch(html, /class="step-ask-form"/);
  assert.match(html, /data-step="github"/);
  assert.match(html, /aria-label="Ask about this step"/);
  assert.ok(github.suggestions.length >= 1 && github.suggestions.length <= 3);
  assert.doesNotMatch(html, /type="password"/);
  assert.doesNotMatch(html, />Sign in</);
  assert.doesNotMatch(html, /Reading this step and your progress…/);
  assert.doesNotMatch(html, /step-ask-panel/);
  assert.doesNotMatch(html, /role="dialog"/);
  assert.match(html, /data-layout="dialog"/);
  const idle: StepAskSnapshot = {
    status: "idle",
    turns: [],
    question: "",
    answer: "",
    error: "",
  };
  assert.equal(stepAskWorkingVisible(idle), false);
});

function memoryStorage(): StorageLike & { readonly raw: Map<string, string> } {
  const raw = new Map<string, string>();
  return {
    raw,
    getItem(key: string): string | null {
      return raw.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      raw.set(key, value);
    },
  };
}

test("an unsent question is kept per step and cleared when sent", () => {
  const storage = memoryStorage();
  assert.equal(readAskDraft("neon", storage), "");
  writeAskDraft("neon", "I already have a Neon account", storage);
  writeAskDraft("cloudflare", "Do I need a domain?", storage);
  assert.equal(readAskDraft("neon", storage), "I already have a Neon account");
  assert.equal(readAskDraft("cloudflare", storage), "Do I need a domain?");
  const saved = JSON.parse(storage.raw.get(askDraftStorageKey) ?? "") as {
    version: number;
    drafts: Record<string, string>;
  };
  assert.equal(saved.version, 1);
  writeAskDraft("neon", "", storage);
  assert.equal(readAskDraft("neon", storage), "");
  assert.equal(readAskDraft("cloudflare", storage), "Do I need a domain?");
});

test("a broken draft record reads as empty and does not throw on write", () => {
  const storage = memoryStorage();
  storage.setItem(askDraftStorageKey, "{not json");
  assert.equal(readAskDraft("github", storage), "");
  writeAskDraft("github", "Where do I install it?", storage);
  assert.equal(readAskDraft("github", storage), "Where do I install it?");
  const throwing: StorageLike = {
    getItem(): string | null {
      throw new Error("SecurityError: storage blocked");
    },
    setItem(): void {
      throw new Error("SecurityError: storage blocked");
    },
  };
  assert.equal(readAskDraft("github", throwing), "");
  assert.doesNotThrow(() => writeAskDraft("github", "Still here", throwing));
  assert.equal(readAskDraft("github", null), "");
});

test("suggestions stay under an empty composer and stop at three", () => {
  const questions = ["One?", "Two?", "Three?", "Four?"];
  assert.deepEqual(composerSuggestions("", questions, false), [
    "One?",
    "Two?",
    "Three?",
  ]);
  assert.deepEqual(composerSuggestions("   ", questions, false), [
    "One?",
    "Two?",
    "Three?",
  ]);
  assert.deepEqual(
    composerSuggestions("I already have a Neon account", questions, false),
    [],
  );
  assert.deepEqual(composerSuggestions("", questions, true), []);
});

test("the conversation is a panel from 1280px and a dialog below that", () => {
  assert.equal(agentPanelMinWidth, 1280);
  assert.equal(agentConversationLayout(1280), "panel");
  assert.equal(agentConversationLayout(1920), "panel");
  assert.equal(agentConversationLayout(1279), "dialog");
  assert.equal(agentConversationLayout(390), "dialog");
  const css = readFileSync(
    new URL("../src/step-ask.css", import.meta.url),
    "utf8",
  );
  assert.match(css, /@media \(min-width: 1280px\)/);
  // The step and the panel are one centered pair; the panel is 30% of the
  // window, at most 560px so its text keeps a readable measure.
  assert.match(
    css,
    /grid-template-columns: minmax\(0, 720px\) min\(30vw, 560px\);[^}]*justify-content: center/,
  );
});
