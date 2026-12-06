/**
 * Claude through the Uppercut AI Gateway (agent mode).
 *
 * The preview Worker never holds a provider key. It reaches the gateway through the
 * `AI_GATEWAY` service binding (entrypoint `AgentEntrypoint`) and authenticates with its
 * own `AI_GATEWAY_APP_KEY` secret. Request bodies are the Anthropic Messages API as-is:
 * any model, `system`, `tools`, `tool_choice`, `stream`.
 *
 * Use from server code only (src/worker.ts and modules it imports), never from the browser.
 */

export interface GatewayBinding {
  fetch(input: Request | string, init?: RequestInit): Promise<Response>;
}
export interface AiGatewayEnv {
  AI_GATEWAY: GatewayBinding;
  AI_GATEWAY_APP_KEY: string;
}

export type ClaudeRole = "user" | "assistant";
/** Anthropic prompt-cache breakpoint. The prefix through this block is cached. */
export type ClaudeCacheControl = { type: "ephemeral" };
export type ClaudeTextBlock = {
  type: "text";
  text: string;
  cache_control?: ClaudeCacheControl;
};
export type ClaudeToolUseBlock = {
  type: "tool_use";
  id: string;
  name: string;
  input: Record<string, unknown>;
};
export type ClaudeToolResultBlock = {
  type: "tool_result";
  tool_use_id: string;
  content: string | ClaudeTextBlock[];
  is_error?: boolean;
};
export type ClaudeContentBlock =
  | ClaudeTextBlock
  | ClaudeToolUseBlock
  | ClaudeToolResultBlock
  | { type: string; [key: string]: unknown };
export type ClaudeMessageParam = {
  role: ClaudeRole;
  content: string | ClaudeContentBlock[];
};
export type ClaudeTool = {
  name: string;
  description?: string;
  input_schema: Record<string, unknown>;
  cache_control?: ClaudeCacheControl;
};
export type ClaudeToolChoice =
  | { type: "auto" | "any" | "none"; disable_parallel_tool_use?: boolean }
  | { type: "tool"; name: string; disable_parallel_tool_use?: boolean };
export type ClaudeMessagesRequest = {
  model: string;
  max_tokens: number;
  messages: ClaudeMessageParam[];
  system?: string | ClaudeTextBlock[];
  tools?: ClaudeTool[];
  tool_choice?: ClaudeToolChoice;
  temperature?: number;
  stop_sequences?: string[];
  metadata?: { user_id?: string };
  [key: string]: unknown;
};
export type ClaudeMessage = {
  id: string;
  type: "message";
  role: "assistant";
  model: string;
  content: ClaudeContentBlock[];
  stop_reason: string | null;
  usage: {
    input_tokens: number;
    output_tokens: number;
    [key: string]: unknown;
  };
};

/** Cheap, current default for quick actions; pass any Claude model id to override. */
export const DEFAULT_CLAUDE_MODEL = "claude-haiku-5-5";

export class ClaudeGatewayError extends Error {
  constructor(
    readonly status: number,
    readonly body: string,
  ) {
    super(`AI gateway request failed with ${status}`);
  }
}

/** Raw call to any agent-mode gateway path, e.g. "/v1/anthropic/messages". */
export function gatewayFetch(
  env: AiGatewayEnv,
  path: string,
  init: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {},
): Promise<Response> {
  const headers: Record<string, string> = {
    ...init.headers,
    "x-uppercut-app-key": env.AI_GATEWAY_APP_KEY,
  };
  const request: RequestInit = { method: init.method ?? "POST", headers };
  if (init.body !== undefined) {
    headers["content-type"] = "application/json";
    request.body = JSON.stringify(init.body);
  }
  return env.AI_GATEWAY.fetch(`https://gateway.internal${path}`, request);
}

/** One non-streaming Messages API call. */
export async function claudeMessages(
  env: AiGatewayEnv,
  body: ClaudeMessagesRequest,
  options: { beta?: string } = {},
): Promise<ClaudeMessage> {
  const headers: Record<string, string> = {};
  if (options.beta) headers["anthropic-beta"] = options.beta;
  const response = await gatewayFetch(env, "/v1/anthropic/messages", {
    body: { ...body, stream: false },
    headers,
  });
  if (!response.ok)
    throw new ClaudeGatewayError(response.status, await response.text());
  return (await response.json()) as ClaudeMessage;
}

/**
 * Streaming Messages API call. Returns the gateway's server-sent-event Response
 * unchanged, so a route can `return` it directly to its own caller.
 */
export async function claudeMessagesStream(
  env: AiGatewayEnv,
  body: ClaudeMessagesRequest,
  options: { beta?: string } = {},
): Promise<Response> {
  const headers: Record<string, string> = { accept: "text/event-stream" };
  if (options.beta) headers["anthropic-beta"] = options.beta;
  const response = await gatewayFetch(env, "/v1/anthropic/messages", {
    body: { ...body, stream: true },
    headers,
  });
  if (!response.ok)
    throw new ClaudeGatewayError(response.status, await response.text());
  return response;
}

export type AgentTool = ClaudeTool & {
  run(input: Record<string, unknown>): Promise<unknown> | unknown;
};

/**
 * Minimal agent loop: call Claude, run any requested tools, feed results back,
 * repeat until Claude stops asking for tools or `maxTurns` is reached.
 */
export async function runClaudeAgent(
  env: AiGatewayEnv,
  options: {
    messages: ClaudeMessageParam[];
    tools: AgentTool[];
    model?: string;
    system?: string;
    maxTokens?: number;
    maxTurns?: number;
  },
): Promise<{ final: ClaudeMessage; messages: ClaudeMessageParam[] }> {
  const messages = [...options.messages];
  const tools = options.tools.map(({ name, description, input_schema }) =>
    description === undefined
      ? { name, input_schema }
      : { name, description, input_schema },
  );
  const maxTurns = options.maxTurns ?? 8;
  for (let turn = 0; ; turn++) {
    const request: ClaudeMessagesRequest = {
      model: options.model ?? DEFAULT_CLAUDE_MODEL,
      max_tokens: options.maxTokens ?? 1024,
      messages,
      tools,
    };
    if (options.system !== undefined) request.system = options.system;
    const reply = await claudeMessages(env, request);
    messages.push({ role: "assistant", content: reply.content });
    const uses = reply.content.filter(
      (block): block is ClaudeToolUseBlock => block.type === "tool_use",
    );
    if (
      reply.stop_reason !== "tool_use" ||
      uses.length === 0 ||
      turn + 1 >= maxTurns
    )
      return { final: reply, messages };
    const results: ClaudeToolResultBlock[] = [];
    for (const use of uses) {
      const tool = options.tools.find(
        (candidate) => candidate.name === use.name,
      );
      try {
        if (!tool) throw new Error(`Unknown tool ${use.name}`);
        const output = await tool.run(use.input);
        results.push({
          type: "tool_result",
          tool_use_id: use.id,
          content: typeof output === "string" ? output : JSON.stringify(output),
        });
      } catch (error) {
        results.push({
          type: "tool_result",
          tool_use_id: use.id,
          content: error instanceof Error ? error.message : "Tool failed",
          is_error: true,
        });
      }
    }
    messages.push({ role: "user", content: results });
  }
}
