import type { FlowState } from "./flow";

/**
 * One ask-about-this-step session: send, stop, retry, and status.
 * The step page uses it inline. A side panel can render the same session.
 * Progress events are reported through onProgress. This module does not
 * change the learner's checks.
 */

export const stepAskEndpoint = "/api/chat";
export const stepAskWorkingLine = "Reading this step and your progress…";
export const stepAskFailedLine = "The answer did not come through.";
/**
 * What the "Wait, what?" button sends under the latest answer: the learner did
 * not follow, so Starter Bot starts again simpler (beginnerRules in
 * step-prompt.ts, after wait-what by Matt Pocock, MIT).
 */
export const waitWhatQuestion =
  "Wait, what? I don't understand that. Explain it again more simply.";

/** The conversation sits beside the step from this width. Narrower viewports use a dialog. */
export const agentPanelMinWidth = 1280;

export function agentConversationLayout(
  viewportWidth: number,
): "panel" | "dialog" {
  return viewportWidth >= agentPanelMinWidth ? "panel" : "dialog";
}

const progressCap = 600;
const messageCap = 8;

export type StepAskStatus =
  | "idle"
  | "working"
  | "streaming"
  | "stopped"
  | "failed"
  | "done";

export type StepAskTurn = {
  readonly role: "user" | "assistant";
  readonly content: string;
};

export type StepAskSnapshot = {
  readonly status: StepAskStatus;
  readonly turns: readonly StepAskTurn[];
  readonly question: string;
  readonly answer: string;
  readonly error: string;
};

export type StepAskToolCall = {
  readonly id: string;
  readonly name: string;
  readonly input: unknown;
};

export type StepAskProgress = {
  readonly check: string;
  readonly done: boolean;
};

export type StepAskSession = {
  send(question: string): void;
  stop(): void;
  retry(): void;
  status(): StepAskStatus;
  snapshot(): StepAskSnapshot;
};

export type StepAskOptions = {
  /** The step key, from any phase. */
  readonly step: string;
  readonly progress: () => string;
  /** The learner's answers on a Phase 2 or 3 step, so the reply matches the page. */
  readonly answers?: () => Readonly<Record<string, string>> | undefined;
  readonly endpoint?: string;
  readonly fetch?: typeof fetch;
  readonly onChange: (snapshot: StepAskSnapshot) => void;
  readonly onToolCall?: (call: StepAskToolCall) => void;
  readonly onProgress?: (progress: StepAskProgress) => void;
};

type Block = {
  type: "text" | "tool_use" | "other";
  name: string;
  id: string;
  json: string;
};

export function emptyStepAskSnapshot(): StepAskSnapshot {
  return {
    status: "idle",
    turns: [],
    question: "",
    answer: "",
    error: "",
  };
}

/** True while the named working line should show, before any answer text. */
export function stepAskWorkingVisible(snapshot: StepAskSnapshot): boolean {
  return (
    (snapshot.status === "working" || snapshot.status === "streaming") &&
    snapshot.answer.length === 0
  );
}

/** Short progress summary for the chat request, capped at the server limit. */
export function stepAskProgress(
  checked: readonly string[],
  choices: FlowState["choices"] = {},
): string {
  const parts: string[] = [
    checked.length === 0
      ? "No checks done yet."
      : `Checks done: ${checked.join(", ")}.`,
  ];
  if (choices.subscriptions && choices.subscriptions.length > 0)
    parts.push(`Subscriptions: ${choices.subscriptions.join(", ")}.`);
  if (choices.primary) parts.push(`Using: ${choices.primary}.`);
  const answers: string[] = Object.entries(choices.setup ?? {}).map(
    ([key, value]) => `${key}=${value}`,
  );
  if (answers.length > 0) parts.push(`Setup answers: ${answers.join(", ")}.`);
  if (choices.aiApp) parts.push(`Companion app: ${choices.aiApp}.`);
  const text: string = parts.join(" ");
  return text.length > progressCap ? text.slice(0, progressCap) : text;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function copyTurns(turns: readonly StepAskTurn[]): StepAskTurn[] {
  return turns.map(
    (turn: StepAskTurn): StepAskTurn => ({
      role: turn.role,
      content: turn.content,
    }),
  );
}

async function readError(response: Response): Promise<string> {
  try {
    const value: unknown = await response.json();
    if (!isRecord(value)) return stepAskFailedLine;
    const error: unknown = value["error"];
    if (typeof error !== "string") return stepAskFailedLine;
    const text: string = error.trim();
    return text || stepAskFailedLine;
  } catch {
    return stepAskFailedLine;
  }
}

function drainSse(buffer: string): { events: string[]; rest: string } {
  const events: string[] = [];
  let rest: string = buffer;
  while (rest.length > 0) {
    const splitAt: number = rest.indexOf("\n\n");
    if (splitAt < 0) break;
    const raw: string = rest.slice(0, splitAt);
    rest = rest.slice(splitAt + 2);
    const data: string = raw
      .split("\n")
      .filter((line: string): boolean => line.startsWith("data:"))
      .map((line: string): string => line.slice(5).replace(/^ /, ""))
      .join("\n");
    if (data) events.push(data);
  }
  return { events, rest };
}

export function createStepAsk(options: StepAskOptions): StepAskSession {
  const endpoint: string = options.endpoint ?? stepAskEndpoint;
  const fetchImpl: typeof fetch = options.fetch ?? globalThis.fetch;
  let runId: number = 0;
  let abort: AbortController | null = null;
  let status: StepAskStatus = "idle";
  let turns: StepAskTurn[] = [];
  let question: string = "";
  let answer: string = "";
  let error: string = "";
  const blocks: Map<number, Block> = new Map();

  function snapshot(): StepAskSnapshot {
    return {
      status,
      turns: copyTurns(turns),
      question,
      answer,
      error,
    };
  }

  function emit(): void {
    options.onChange(snapshot());
  }

  function commitCurrent(): void {
    if (!question) return;
    if (status === "failed" && !answer) {
      question = "";
      error = "";
      return;
    }
    const next: StepAskTurn[] = [...turns, { role: "user", content: question }];
    if (answer) next.push({ role: "assistant", content: answer });
    turns = next;
    question = "";
    answer = "";
    error = "";
  }

  function applyEvent(id: number, raw: string): void {
    if (id !== runId) return;
    let value: unknown;
    try {
      value = JSON.parse(raw);
    } catch {
      return;
    }
    if (!isRecord(value)) return;
    const type: unknown = value["type"];
    if (type === "progress") {
      const check: unknown = value["check"];
      const done: unknown = value["done"];
      if (typeof check !== "string" || !check || typeof done !== "boolean")
        return;
      options.onProgress?.({ check, done });
      return;
    }
    if (type === "content_block_start") {
      const index: unknown = value["index"];
      const block: unknown = value["content_block"];
      if (typeof index !== "number" || !isRecord(block)) return;
      const blockType: unknown = block["type"];
      if (blockType === "tool_use") {
        const name: unknown = block["name"];
        const blockId: unknown = block["id"];
        blocks.set(index, {
          type: "tool_use",
          name: typeof name === "string" ? name : "",
          id: typeof blockId === "string" ? blockId : "",
          json: "",
        });
      } else {
        blocks.set(index, {
          type: blockType === "text" ? "text" : "other",
          name: "",
          id: "",
          json: "",
        });
      }
      return;
    }
    if (type === "content_block_delta") {
      const delta: unknown = value["delta"];
      if (!isRecord(delta)) return;
      const deltaType: unknown = delta["type"];
      if (deltaType === "text_delta") {
        const text: unknown = delta["text"];
        if (typeof text !== "string" || !text || id !== runId) return;
        answer += text;
        status = "streaming";
        emit();
        return;
      }
      const index: unknown = value["index"];
      if (deltaType === "input_json_delta" && typeof index === "number") {
        const partial: unknown = delta["partial_json"];
        const block: Block | undefined = blocks.get(index);
        if (block && block.type === "tool_use" && typeof partial === "string")
          block.json += partial;
      }
      return;
    }
    if (type !== "content_block_stop") return;
    const index: unknown = value["index"];
    if (typeof index !== "number") return;
    const block: Block | undefined = blocks.get(index);
    if (!block || block.type !== "tool_use" || !options.onToolCall) return;
    let input: unknown = {};
    if (block.json) {
      try {
        input = JSON.parse(block.json);
      } catch {
        input = block.json;
      }
    }
    options.onToolCall({ id: block.id, name: block.name, input });
  }

  async function readStream(
    id: number,
    response: Response,
    signal: AbortSignal,
  ): Promise<void> {
    const reader: ReadableStreamDefaultReader<Uint8Array> | undefined =
      response.body?.getReader();
    if (!reader) throw new Error("empty");
    const onAbort = (): void => {
      void reader.cancel().catch((): void => undefined);
    };
    signal.addEventListener("abort", onAbort);
    const decoder: TextDecoder = new TextDecoder();
    let buffer: string = "";
    try {
      while (id === runId) {
        const chunk: ReadableStreamReadResult<Uint8Array> = await reader.read();
        if (id !== runId) return;
        if (chunk.done) return;
        buffer += decoder
          .decode(chunk.value, { stream: true })
          .replace(/\r\n/g, "\n");
        const drained: { events: string[]; rest: string } = drainSse(buffer);
        buffer = drained.rest;
        for (const event of drained.events) applyEvent(id, event);
      }
    } finally {
      signal.removeEventListener("abort", onAbort);
    }
  }

  function begin(text: string): void {
    runId += 1;
    const id: number = runId;
    abort?.abort();
    const controller: AbortController = new AbortController();
    abort = controller;
    blocks.clear();
    status = "working";
    question = text;
    answer = "";
    error = "";
    emit();
    const progress: string = options.progress().slice(0, progressCap);
    const current: StepAskTurn = { role: "user", content: text };
    const messages: StepAskTurn[] = [...copyTurns(turns), current].slice(
      -messageCap,
    );
    void run(id, controller, progress, messages);
  }

  async function run(
    id: number,
    controller: AbortController,
    progress: string,
    messages: readonly StepAskTurn[],
  ): Promise<void> {
    try {
      const response: Response = await fetchImpl(endpoint, {
        method: "POST",
        headers: {
          accept: "text/event-stream",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          step: options.step,
          progress,
          messages,
          ...(options.answers?.() ? { answers: options.answers() } : {}),
        }),
        signal: controller.signal,
      });
      if (id !== runId) return;
      if (!response.ok) {
        const message: string = await readError(response);
        if (id !== runId) return;
        status = "failed";
        error = message;
        emit();
        return;
      }
      await readStream(id, response, controller.signal);
      if (id !== runId) return;
      status = "done";
      emit();
    } catch {
      if (id !== runId) return;
      status = "failed";
      error = stepAskFailedLine;
      emit();
    }
  }

  function send(next: string): void {
    const text: string = next.trim();
    if (!text) return;
    if (status === "working" || status === "streaming") return;
    commitCurrent();
    begin(text);
  }

  function stop(): void {
    if (status !== "working" && status !== "streaming") return;
    runId += 1;
    abort?.abort();
    status = "stopped";
    emit();
  }

  function retry(): void {
    if (status !== "failed") return;
    const text: string = question.trim();
    if (!text) return;
    begin(text);
  }

  return {
    send,
    stop,
    retry,
    status: (): StepAskStatus => status,
    snapshot,
  };
}

/** A ready-made question for a learner who is stuck. */
export type StuckPrompt = {
  /** What the button says. */
  readonly label: string;
  /** What Starter Bot receives. */
  readonly question: string;
};

/**
 * The questions behind "Stuck? Ask Starter Bot", for any step of any phase:
 * walk through the step, recover from an error, explain it again, or say
 * where the learner is in the pack. Each one is a whole question, so the
 * learner does not need to know what to ask.
 */
export function stuckPrompts(step: {
  readonly title: string;
}): readonly StuckPrompt[] {
  return [
    {
      label: "Walk me through this step",
      question: `I'm stuck on "${step.title}". Walk me through it one action at a time, and ask me what I see on my screen before the next action.`,
    },
    {
      label: "Something went wrong",
      question: `Something went wrong on "${step.title}". Help me work out what happened and what to try next. Ask me for the exact message I see.`,
    },
    { label: "Wait, what?", question: waitWhatQuestion },
    {
      label: "Where am I in Starter Pack?",
      question:
        "Where am I in Starter Pack? Tell me what I have done so far, what this step is for, and what comes after it.",
    },
  ];
}

/** Words a learner can give their own agent when they are stuck. */
export function stuckAgentMessage(phase: 1 | 2 | 3, title: string): string {
  return `I'm doing Starter Pack, Phase ${phase}, on the step "${title}", and I'm stuck. Ask me what I see on my screen, then give me one small action at a time in plain words.`;
}
