import {
  BodyError,
  readBodyJson,
} from "@uppercut-labs/read-body-with-size-limit";
import {
  DEFAULT_CLAUDE_MODEL,
  ClaudeGatewayError,
  claudeMessagesStream,
  type AiGatewayEnv,
  type ClaudeContentBlock,
  type ClaudeMessageParam,
  type ClaudeToolResultBlock,
  type ClaudeToolUseBlock,
  type GatewayBinding,
} from "./lib/claude";
import { phase1Steps, progressChangeLine, type PromptStep } from "./flow";
import { phase1GuideSections } from "./phase-1-guide-sections";
import { phaseGuideSections } from "./phase-guide-sections";
import { phaseSteps } from "./phase-steps";
import {
  knownOptionIds,
  phasePageText,
  questionIds,
  type PhaseContext,
  type PhaseStep,
  type QuestionId,
} from "./phase-flow";
import { buildStepPrompt, type StepPrompt } from "./step-prompt";
import siteOrigins from "./site-origin.json";

/**
 * POST /api/chat streams one Claude reply for the guided step the learner is on.
 * A turn with no tool call is the gateway's server-sent events, unchanged.
 * update_progress is checked against that step: a known check is written as a
 * progress event for the browser, and an unknown check is a tool error sent
 * back to the model with no progress event. The browser applies the change.
 */

export const chatPath: string = "/api/chat";
export const chatMaxBytes: number = 32_768;
export const chatMaxTokens: number = 1024;
export const chatRetryAfterSeconds: number = 10;
/** Model calls that may run update_progress, including the first. */
export const chatMaxToolTurns: number = 4;

const chatUnavailable: string =
  "The guide is temporarily unavailable. Please try again or read the full guide.";
const invalidChat: string = "Check the step, progress and messages.";
const progressLimit: number = 600;
const messageLimit: number = 8;
const messageChars: number = 2_000;
const controls: RegExp = /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/;
const loopbackHosts: ReadonlySet<string> = new Set([
  "localhost",
  "127.0.0.1",
  "[::1]",
]);
const previewHost: RegExp =
  /^starter-pack(?:-[a-z0-9]+)*\.uppercut-labs\.workers\.dev$/;
const siteOriginSet: ReadonlySet<string> = new Set(Object.values(siteOrigins));
const stepKeys: ReadonlySet<string> = new Set([
  ...phase1Steps.map((step): string => step.key),
  ...phaseSteps.map((step): string => step.key),
]);
const questionIdSet: ReadonlySet<string> = new Set(questionIds);

type LimitResult = { readonly success: boolean };
interface ChatLimiter {
  limit(options: { readonly key: string }): Promise<LimitResult>;
}
export interface ChatEnv {
  readonly AI_GATEWAY?: GatewayBinding;
  readonly AI_GATEWAY_APP_KEY?: string;
  readonly CHAT_RATE_LIMITER?: ChatLimiter;
}
type ChatMessage = {
  readonly role: "user" | "assistant";
  readonly content: string;
};
type ChatRequest = {
  readonly step: string;
  readonly progress: string;
  readonly messages: readonly ChatMessage[];
  /** Phase 2 and 3 answers: question id to option id. */
  readonly answers: Readonly<Partial<Record<QuestionId, string>>>;
};

function chatReply(status: number, error: string): Response {
  let headers: Record<string, string> = {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (status === 429) headers["Retry-After"] = String(chatRetryAfterSeconds);
  return Response.json({ ok: false, error }, { status, headers });
}

function bodyMessage(error: BodyError): string {
  switch (error.code) {
    case "body_too_large":
      return "That message is too large.";
    case "invalid_content_length":
    case "missing_body":
    case "invalid_utf8":
    case "invalid_json":
      return "The message could not be read.";
    case "unsupported_media_type":
    case "unsupported_content_encoding":
      return "Send a JSON message.";
    default: {
      const unreachable: never = error.code;
      return unreachable;
    }
  }
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStepKey(value: string): boolean {
  return stepKeys.has(value);
}

/** Known question ids with known option ids; anything else is invalid. */
function parseAnswers(value: unknown): Partial<Record<QuestionId, string>> {
  if (value === undefined) return {};
  if (!isRecord(value)) throw new Error(invalidChat);
  const entries = Object.entries(value);
  if (entries.length > questionIds.length) throw new Error(invalidChat);
  let answers: Partial<Record<QuestionId, string>> = {};
  for (const [key, option] of entries) {
    if (!questionIdSet.has(key) || typeof option !== "string")
      throw new Error(invalidChat);
    const id = key as QuestionId;
    if (!knownOptionIds(id).has(option)) throw new Error(invalidChat);
    answers[id] = option;
  }
  return answers;
}

function isRole(value: string): value is ChatMessage["role"] {
  return value === "user" || value === "assistant";
}

export function chatOriginAllowed(
  url: URL,
  originHeader: string | null,
): boolean {
  if (originHeader !== url.origin) return false;
  if (siteOriginSet.has(url.origin)) return true;
  if (loopbackHosts.has(url.hostname)) return url.protocol === "http:";
  return previewHost.test(url.hostname) && url.protocol === "https:";
}

function parseChat(value: unknown): ChatRequest {
  if (!isRecord(value)) throw new Error(invalidChat);
  const step: unknown = value["step"];
  const progress: unknown = value["progress"];
  const messages: unknown = value["messages"];
  if (typeof step !== "string" || !isStepKey(step))
    throw new Error(invalidChat);
  if (
    typeof progress !== "string" ||
    progress.length > progressLimit ||
    controls.test(progress)
  )
    throw new Error(invalidChat);
  if (
    !Array.isArray(messages) ||
    messages.length === 0 ||
    messages.length > messageLimit
  )
    throw new Error(invalidChat);
  let parsed: ChatMessage[] = [];
  for (const message of messages) {
    if (!isRecord(message)) throw new Error(invalidChat);
    const role: unknown = message["role"];
    const content: unknown = message["content"];
    if (typeof role !== "string" || !isRole(role)) throw new Error(invalidChat);
    if (typeof content !== "string" || controls.test(content))
      throw new Error(invalidChat);
    const text: string = content.trim();
    if (!text || text.length > messageChars) throw new Error(invalidChat);
    parsed.push({ role, content: text });
  }
  const answers = parseAnswers(value["answers"]);
  return { step, progress: progress.trim(), messages: parsed, answers };
}

function stepRecord(key: string): PromptStep | undefined {
  return (
    phase1Steps.find((entry): boolean => entry.key === key) ??
    phaseSteps.find((entry: PhaseStep): boolean => entry.key === key)
  );
}

function phaseStepRecord(key: string): PhaseStep | undefined {
  return phaseSteps.find((entry: PhaseStep): boolean => entry.key === key);
}

function shippedGuideSection(step: PromptStep): string | undefined {
  const phase: 1 | 2 | 3 = step.phase ?? 1;
  const table: Readonly<Record<string, string>> =
    phase === 1 ? phase1GuideSections : phaseGuideSections[phase];
  const text: string | undefined = table[step.guideAnchor];
  if (text === undefined || text.trim() === "") return undefined;
  return text;
}

type OpenBlock = {
  type: "text" | "tool_use";
  id: string;
  name: string;
  text: string;
  json: string;
  input: unknown;
};

type ParsedUse = {
  readonly id: string;
  readonly name: string;
  readonly input: unknown;
};

type ModelTurn = {
  readonly content: readonly ClaudeContentBlock[];
  readonly toolUses: readonly ParsedUse[];
  readonly text: string;
};

type ProgressUpdate = {
  readonly check: string;
  readonly done: boolean;
};

type ResolvedTool = {
  readonly progress: ProgressUpdate | undefined;
  readonly result: ClaudeToolResultBlock;
};

type ProgressValidation =
  | {
      readonly ok: true;
      readonly check: string;
      readonly done: boolean;
      readonly label: string;
    }
  | { readonly ok: false; readonly error: string };

const progressIdLimit: number = 80;
const unsafeId: RegExp = /[\u0000-\u001f]/;

function sseJson(raw: string): unknown[] {
  const values: unknown[] = [];
  const normalized: string = raw.replace(/\r\n/g, "\n");
  for (const frame of normalized.split("\n\n")) {
    const data: string = frame
      .split("\n")
      .filter((line: string): boolean => line.startsWith("data:"))
      .map((line: string): string => line.slice(5).replace(/^ /, ""))
      .join("\n");
    if (!data || data === "[DONE]") continue;
    try {
      values.push(JSON.parse(data) as unknown);
    } catch {
      // A non-JSON event is not a tool call.
    }
  }
  return values;
}

function readToolInput(block: OpenBlock): unknown {
  if (block.json.trim() !== "") {
    try {
      return JSON.parse(block.json) as unknown;
    } catch {
      return undefined;
    }
  }
  return block.input;
}

function copyRecord(
  value: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  return { ...value };
}

function readModelTurn(raw: string): ModelTurn {
  const blocks = new Map<number, OpenBlock>();
  let looseText: string = "";
  for (const value of sseJson(raw)) {
    if (!isRecord(value)) continue;
    const type: unknown = value["type"];
    if (type === "content_block_start") {
      const index: unknown = value["index"];
      const block: unknown = value["content_block"];
      if (typeof index !== "number" || !isRecord(block)) continue;
      const blockType: unknown = block["type"];
      if (blockType === "tool_use") {
        blocks.set(index, {
          type: "tool_use",
          id: typeof block["id"] === "string" ? block["id"] : "",
          name: typeof block["name"] === "string" ? block["name"] : "",
          text: "",
          json: "",
          input: block["input"],
        });
      } else if (blockType === "text") {
        blocks.set(index, {
          type: "text",
          id: "",
          name: "",
          text: typeof block["text"] === "string" ? block["text"] : "",
          json: "",
          input: undefined,
        });
      }
      continue;
    }
    if (type !== "content_block_delta") continue;
    const delta: unknown = value["delta"];
    if (!isRecord(delta)) continue;
    const index: unknown = value["index"];
    const deltaType: unknown = delta["type"];
    if (deltaType === "text_delta" && typeof delta["text"] === "string") {
      if (typeof index !== "number") {
        looseText += delta["text"];
        continue;
      }
      const current: OpenBlock | undefined = blocks.get(index);
      if (current !== undefined && current.type === "text") {
        current.text += delta["text"];
      } else if (current === undefined) {
        blocks.set(index, {
          type: "text",
          id: "",
          name: "",
          text: delta["text"],
          json: "",
          input: undefined,
        });
      }
      continue;
    }
    if (
      deltaType === "input_json_delta" &&
      typeof index === "number" &&
      typeof delta["partial_json"] === "string"
    ) {
      const current: OpenBlock | undefined = blocks.get(index);
      if (current !== undefined && current.type === "tool_use")
        current.json += delta["partial_json"];
    }
  }
  const content: ClaudeContentBlock[] = [];
  const toolUses: ParsedUse[] = [];
  let text: string = "";
  const indexes: number[] = [...blocks.keys()].sort(
    (left: number, right: number): number => left - right,
  );
  for (const index of indexes) {
    const block: OpenBlock | undefined = blocks.get(index);
    if (block === undefined) continue;
    if (block.type === "text") {
      text += block.text;
      if (block.text) content.push({ type: "text", text: block.text });
      continue;
    }
    const input: unknown = readToolInput(block);
    const record: Record<string, unknown> = isRecord(input)
      ? copyRecord(input)
      : {};
    const tool: ClaudeToolUseBlock = {
      type: "tool_use",
      id: block.id,
      name: block.name,
      input: record,
    };
    content.push(tool);
    toolUses.push({ id: block.id, name: block.name, input });
  }
  if (looseText) {
    text += looseText;
    content.push({ type: "text", text: looseText });
  }
  return { content, toolUses, text };
}

function textDeltaEvent(text: string): string {
  return `event: content_block_delta\ndata: ${JSON.stringify({
    type: "content_block_delta",
    index: 0,
    delta: { type: "text_delta", text },
  })}\n\n`;
}

function progressSse(progress: ProgressUpdate): string {
  return `event: progress\ndata: ${JSON.stringify({
    type: "progress",
    check: progress.check,
    done: progress.done,
  })}\n\n`;
}

function unknownCheckError(check: string): string {
  if (!check || check.length > progressIdLimit || unsafeId.test(check))
    return "Unknown check.";
  return `Unknown check: ${check}.`;
}

function validateProgress(
  step: PromptStep,
  input: unknown,
): ProgressValidation {
  if (!isRecord(input)) return { ok: false, error: "Unknown check." };
  const check: unknown = input["check"];
  const done: unknown = input["done"];
  if (typeof check !== "string") return { ok: false, error: "Unknown check." };
  const match: PromptStep["checks"][number] | undefined = step.checks.find(
    (item): boolean => item.id === check,
  );
  if (match === undefined)
    return { ok: false, error: unknownCheckError(check) };
  if (typeof done !== "boolean")
    return { ok: false, error: "Say whether the check is done." };
  return { ok: true, check, done, label: match.label };
}

function toolError(id: string, content: string): ClaudeToolResultBlock {
  return { type: "tool_result", tool_use_id: id, content, is_error: true };
}

function resolveProgressTool(step: PromptStep, use: ParsedUse): ResolvedTool {
  if (use.name !== "update_progress")
    return { progress: undefined, result: toolError(use.id, "Unknown tool.") };
  const parsed: ProgressValidation = validateProgress(step, use.input);
  if (!parsed.ok)
    return { progress: undefined, result: toolError(use.id, parsed.error) };
  return {
    progress: { check: parsed.check, done: parsed.done },
    result: {
      type: "tool_result",
      tool_use_id: use.id,
      content: progressChangeLine(parsed.label, parsed.done),
    },
  };
}

async function releaseBody(response: Response): Promise<void> {
  if (!response.body) return;
  await response.body.cancel().catch((): undefined => undefined);
}

export async function handleChat(
  request: Request,
  env: ChatEnv,
): Promise<Response> {
  if (request.method !== "POST")
    return chatReply(405, "Send a message to ask about this step.");
  const url: URL = new URL(request.url);
  if (!chatOriginAllowed(url, request.headers.get("Origin")))
    return chatReply(403, "Please ask from the Starter Pack site.");
  const ip: string | null = request.headers.get("CF-Connecting-IP");
  if (!ip) return chatReply(403, "Please ask from the Starter Pack site.");
  if (!env.CHAT_RATE_LIMITER) return chatReply(503, chatUnavailable);
  try {
    if (!(await env.CHAT_RATE_LIMITER.limit({ key: ip })).success)
      return chatReply(
        429,
        "Too many questions. Please wait a moment and try again.",
      );
  } catch {
    return chatReply(503, chatUnavailable);
  }
  let value: unknown;
  try {
    value = await readBodyJson(request, {
      maxBytes: chatMaxBytes,
      allowMissing: false,
    });
  } catch (error) {
    if (error instanceof BodyError)
      return chatReply(error.status, bodyMessage(error));
    throw error;
  }
  const gateway: GatewayBinding | undefined = env.AI_GATEWAY;
  const key: string | undefined = env.AI_GATEWAY_APP_KEY;
  if (!gateway || !key) return chatReply(503, chatUnavailable);
  let parsed: ChatRequest;
  try {
    parsed = parseChat(value);
  } catch {
    return chatReply(400, invalidChat);
  }
  const step: PromptStep | undefined = stepRecord(parsed.step);
  const guideSection: string | undefined =
    step === undefined ? undefined : shippedGuideSection(step);
  if (step === undefined || guideSection === undefined)
    return chatReply(503, chatUnavailable);
  const phaseStep: PhaseStep | undefined = phaseStepRecord(parsed.step);
  const context: PhaseContext = {
    phase1: {},
    answers: parsed.answers,
    texts: {},
    checked: [],
  };
  const prompt: StepPrompt = buildStepPrompt({
    step,
    guideSection,
    progress: parsed.progress,
    ...(phaseStep ? { page: phasePageText(phaseStep, context) } : {}),
  });
  const messages: ClaudeMessageParam[] = parsed.messages.map(
    (message: ChatMessage): ClaudeMessageParam => ({
      role: message.role,
      content: message.content,
    }),
  );
  const ready: AiGatewayEnv = { AI_GATEWAY: gateway, AI_GATEWAY_APP_KEY: key };
  let transcript: ClaudeMessageParam[] = messages;
  const parts: string[] = [];
  let contentType: string = "text/event-stream; charset=utf-8";
  try {
    for (let turn = 0; turn < chatMaxToolTurns; turn += 1) {
      const response: Response = await claudeMessagesStream(ready, {
        model: DEFAULT_CLAUDE_MODEL,
        max_tokens: chatMaxTokens,
        system: [...prompt.system],
        messages: transcript,
        tools: [...prompt.tools],
        tool_choice: { type: "auto" },
      });
      const header: string | null = response.headers.get("content-type");
      if (header) contentType = header;
      const raw: string = await response.clone().text();
      const modelTurn: ModelTurn = readModelTurn(raw);
      if (modelTurn.toolUses.length === 0) {
        if (turn === 0) return response;
        await releaseBody(response);
        parts.push(raw);
        break;
      }
      await releaseBody(response);
      if (modelTurn.text) parts.push(textDeltaEvent(modelTurn.text));
      const results: ClaudeToolResultBlock[] = [];
      for (const use of modelTurn.toolUses) {
        const resolved: ResolvedTool = resolveProgressTool(step, use);
        if (resolved.progress) parts.push(progressSse(resolved.progress));
        results.push(resolved.result);
      }
      transcript = [
        ...transcript,
        { role: "assistant", content: [...modelTurn.content] },
        { role: "user", content: results },
      ];
    }
  } catch (error) {
    const status: number =
      error instanceof ClaudeGatewayError ? error.status : 0;
    console.error("chat_unavailable", status);
    return chatReply(503, chatUnavailable);
  }
  return new Response(parts.join(""), {
    status: 200,
    headers: { "content-type": contentType },
  });
}
