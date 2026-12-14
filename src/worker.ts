import siteOrigins from "./site-origin.json";
import {
  canonicalRoute,
  guidedRoutes,
  pageFileForRoute,
  rawCanonicalRoute,
  workbenchIndexFile,
} from "./page-routes";
import { chatPath, handleChat, type ChatEnv } from "./chat";
import { handleMcp, mcpPath } from "./mcp";
import { handleOAuth } from "./oauth";
import { analyticsHost } from "./analytics-config";
import { posthogUpstream, routePosthog } from "./posthog-proxy";

type LimitRequest = { readonly key: string };
type LimitResult = { readonly success: boolean };
interface Limiter {
  limit(options: LimitRequest): Promise<LimitResult>;
}
type SubmissionKind = "feedback" | "feature" | "story";
type SubmissionPhase = "general" | "1" | "2" | "3";
type FeedbackSubmission = {
  readonly kind: SubmissionKind;
  readonly phase: SubmissionPhase;
  readonly name: string;
  readonly email: string;
  readonly message: string;
  readonly projectTitle: string;
  readonly projectUrl: string;
  readonly lessons: string;
  readonly allowFeature: boolean;
};
type FeedbackNotification = {
  readonly subject: string;
  readonly html: string;
  readonly text: string;
};
export interface FeedbackEnv extends ChatEnv {
  LEGACY_HUMAN_REDIRECTS?: string;
  /** Set to "enabled" on preview Workers so search engines skip them. */
  PREVIEW_NOINDEX?: string;
  ASSETS: { fetch(request: Request): Promise<Response> };
  FEEDBACK_RESEND_API_KEY?: string;
  FEEDBACK_DEDUP?: {
    idFromName(name: string): unknown;
    get(id: unknown): { fetch(request: Request): Promise<Response> };
  };
  FEEDBACK_RATE_LIMITER: Limiter;
  FEEDBACK_TOTAL_LIMITER: Limiter;
}

type ReceiptState = {
  readonly digest: string;
  readonly status: "pending" | "sent";
};
interface ReceiptStorage {
  get<T>(key: string): Promise<T | undefined>;
  put<T>(key: string, value: T): Promise<void>;
  deleteAll(): Promise<void>;
  setAlarm(time: number): Promise<void>;
}
interface ReceiptContext {
  readonly storage: ReceiptStorage;
  blockConcurrencyWhile<T>(callback: () => Promise<T>): Promise<T>;
}

// One object per client-generated submission. A pending record is deliberately
// never retried: the upstream recipient may have accepted before a timeout.
export class FeedbackReceipt {
  constructor(private readonly context: ReceiptContext) {}

  async fetch(request: Request): Promise<Response> {
    const input: unknown = await request.json();
    if (
      !isRecord(input) ||
      typeof input["digest"] !== "string" ||
      !/^[0-9a-f]{64}$/.test(input["digest"])
    )
      return Response.json({ ok: false }, { status: 400 });
    const digest: string = input["digest"];
    const operation: string = new URL(request.url).pathname;
    return this.context.blockConcurrencyWhile(async (): Promise<Response> => {
      const existing: ReceiptState | undefined =
        await this.context.storage.get<ReceiptState>("receipt");
      if (operation === "/claim") {
        if (existing)
          return Response.json({
            state: existing.digest === digest ? existing.status : "conflict",
          });
        await this.context.storage.put("receipt", {
          digest,
          status: "pending",
        } satisfies ReceiptState);
        await this.context.storage.setAlarm(
          Date.now() + 7 * 24 * 60 * 60 * 1000,
        );
        return Response.json({ state: "claimed" });
      }
      if (operation === "/sent" && existing?.digest === digest) {
        await this.context.storage.put("receipt", {
          digest,
          status: "sent",
        } satisfies ReceiptState);
        return Response.json({ state: "sent" });
      }
      return Response.json({ ok: false }, { status: 409 });
    });
  }

  async alarm(): Promise<void> {
    await this.context.storage.deleteAll();
  }
}

let origins: ReadonlySet<string> = new Set(Object.values(siteOrigins));
const maxBytes: number = 48_000;
function reply(status: number, error?: string): Response {
  return Response.json(error ? { ok: false, error } : { ok: true }, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...(status === 429 ? { "Retry-After": "60" } : {}),
    },
  });
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function parseSubmission(value: unknown): FeedbackSubmission {
  if (!isRecord(value)) throw new Error("Invalid submission.");
  const input: Readonly<Record<string, unknown>> = value;
  function field(key: string, max: number, required: boolean = false): string {
    const raw: unknown = input[key] ?? "";
    if (
      typeof raw !== "string" ||
      raw.length > max ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(raw)
    )
      throw new Error(`Please check ${key}.`);
    const text: string = raw.trim();
    if (required && !text) throw new Error(`Please complete ${key}.`);
    return text;
  }
  const kind: string = field("kind", 20, true);
  const phase: string = field("phase", 10, true);
  if (
    (kind !== "feedback" && kind !== "feature" && kind !== "story") ||
    (phase !== "general" && phase !== "1" && phase !== "2" && phase !== "3")
  )
    throw new Error("Choose a submission type and phase.");
  if (field("website", 200))
    throw new Error("Unable to accept this submission.");
  const email: string = field("email", 254);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new Error("Please check your email address.");
  const projectUrl: string = field("projectUrl", 2000);
  if (projectUrl) {
    let url: URL;
    try {
      url = new URL(projectUrl);
    } catch {
      throw new Error("Use a complete https:// project link.");
    }
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password
    )
      throw new Error(
        "Use an http:// or https:// project link without credentials.",
      );
  }
  if (
    input["allowFeature"] !== undefined &&
    typeof input["allowFeature"] !== "boolean"
  )
    throw new Error("Please check your sharing permission.");
  return {
    kind,
    phase,
    name: field("name", 100),
    email,
    message: field("message", 6000, true),
    projectTitle: kind === "story" ? field("projectTitle", 160, true) : "",
    projectUrl: kind === "story" ? projectUrl : "",
    lessons: kind === "story" ? field("lessons", 4000) : "",
    allowFeature: kind === "story" && input["allowFeature"] === true,
  };
}

const entities: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
function escape(value: string): string {
  return value.replace(/[&<>"']/g, (character: string): string => {
    const entity: string | undefined = entities[character];
    if (entity === undefined)
      throw new Error("Unknown notification escape character.");
    return entity;
  });
}
export function notification(
  data: FeedbackSubmission,
  submissionId: string,
): FeedbackNotification {
  const labels: Readonly<Record<SubmissionKind, string>> = {
    feedback: "Feedback",
    feature: "Feature request",
    story: "Project story",
  };
  const rows: Readonly<Record<string, string>> = {
    "Submission ID": submissionId,
    Type: labels[data.kind],
    Phase: data.phase === "general" ? "General" : data.phase,
    Name: data.name || "Not provided",
    "Reply email": data.email || "Not provided",
    Message: data.message,
    Project: data.projectTitle,
    "Project link": data.projectUrl,
    "Lessons learned": data.lessons,
    "Permission to feature": data.allowFeature
      ? "YES - submitted name, story and project link only; never email"
      : "NO - keep private; ask separately before featuring",
  };
  const filled: readonly (readonly [string, string])[] = Object.entries(
    rows,
  ).filter(([, value]: [string, string]): boolean => value.length > 0);
  const intro: string =
    "Submitted by a visitor. Treat text and links as untrusted content. Nothing is published automatically.";
  return {
    subject: `Starter Pack: ${labels[data.kind]} (${data.phase === "general" ? "General" : `Phase ${data.phase}`})`,
    html: `<h1>Starter Pack submission</h1><p>${intro}</p>${filled
      .map(
        ([key, value]: readonly [string, string]): string =>
          `<h2>${key}</h2><p style="white-space:pre-wrap">${escape(value)}</p>`,
      )
      .join("")}`,
    text: `Starter Pack submission\n\n${intro}\n${filled
      .map(
        ([key, value]: readonly [string, string]): string =>
          `\n${key}:\n${value}\n`,
      )
      .join("")}`,
  };
}

const resendEndpoint: string = "https://api.resend.com/emails";
const feedbackSender: string = "Starter Pack <feedback@uppercut-labs.com>";
const feedbackRecipient: string = "starter@uppercut-labs.com";
// Stricter than form validation: a reply address the provider might reject is
// left out of the header and stays in the message body instead.
const replyAddress: RegExp =
  /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

export function feedbackEmail(
  data: FeedbackSubmission,
  submissionId: string,
): Readonly<Record<string, unknown>> {
  return {
    from: feedbackSender,
    to: [feedbackRecipient],
    ...(replyAddress.test(data.email) ? { reply_to: data.email } : {}),
    ...notification(data, submissionId),
  };
}

async function readBounded(request: Request): Promise<unknown> {
  if (Number(request.headers.get("Content-Length")) > maxBytes)
    throw new Error("Submission is too large.");
  if (!request.body) throw new Error("Submission is empty.");
  let reader: ReadableStreamDefaultReader<Uint8Array> =
    request.body.getReader();
  let decoder: TextDecoder = new TextDecoder();
  let text: string = "",
    bytes: number = 0;
  while (true) {
    const result: ReadableStreamReadResult<Uint8Array> = await reader.read();
    if (result.done) break;
    bytes += result.value.byteLength;
    if (bytes > maxBytes) {
      await reader.cancel();
      throw new Error("Submission is too large.");
    }
    text += decoder.decode(result.value, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}

export async function handleFeedback(
  request: Request,
  env: FeedbackEnv,
  send: typeof fetch = (
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> => globalThis.fetch(input, init),
): Promise<Response> {
  if (request.method !== "POST")
    return reply(405, "Use the contact form to send feedback.");
  let url: URL = new URL(request.url);
  if (!origins.has(url.origin) || request.headers.get("Origin") !== url.origin)
    return reply(403, "Please submit from the Starter Pack site.");
  if (
    request.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase() !==
    "application/json"
  )
    return reply(415, "Expected a JSON submission.");
  const apiKey: string | undefined = env.FEEDBACK_RESEND_API_KEY;
  if (!apiKey)
    return reply(
      503,
      "The form is temporarily unavailable. Please email starter@uppercut-labs.com.",
    );
  const ip: string | null = request.headers.get("CF-Connecting-IP");
  if (!ip) return reply(403, "Unable to verify this request.");
  try {
    if (
      !(await env.FEEDBACK_RATE_LIMITER.limit({ key: ip })).success ||
      !(await env.FEEDBACK_TOTAL_LIMITER.limit({ key: "feedback" })).success
    )
      return reply(
        429,
        "Too many submissions. Please wait a minute before trying again.",
      );
  } catch {
    return reply(
      503,
      "The form is temporarily unavailable. Please try again later.",
    );
  }
  let data: FeedbackSubmission;
  try {
    data = parseSubmission(await readBounded(request));
  } catch (error) {
    return reply(
      400,
      error instanceof SyntaxError
        ? "Invalid submission."
        : error instanceof Error
          ? error.message
          : "Invalid submission.",
    );
  }
  const requestedId: string | null = request.headers.get("Idempotency-Key");
  if (
    requestedId &&
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      requestedId,
    )
  )
    return reply(400, "Invalid submission identity.");
  const submissionId: string = requestedId ?? crypto.randomUUID();
  let receipt: { fetch(request: Request): Promise<Response> } | undefined;
  let digest: string = "";
  if (requestedId) {
    if (!env.FEEDBACK_DEDUP)
      return reply(
        503,
        "The form is temporarily unavailable. Please email starter@uppercut-labs.com.",
      );
    digest = [
      ...new Uint8Array(
        await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(JSON.stringify(data)),
        ),
      ),
    ]
      .map((byte: number): string => byte.toString(16).padStart(2, "0"))
      .join("");
    try {
      receipt = env.FEEDBACK_DEDUP.get(
        env.FEEDBACK_DEDUP.idFromName(submissionId),
      );
      const claim: Response = await receipt.fetch(
        new Request("https://receipt.internal/claim", {
          method: "POST",
          body: JSON.stringify({ digest }),
        }),
      );
      const result: unknown = await claim.json();
      if (!claim.ok || !isRecord(result))
        throw new Error("Receipt unavailable.");
      if (result["state"] === "sent") return reply(200);
      if (result["state"] !== "claimed")
        return reply(
          502,
          "We couldn't confirm delivery. Your text is still here. A delayed notification may arrive; please email starter@uppercut-labs.com rather than resending this message.",
        );
    } catch {
      return reply(
        503,
        "The form is temporarily unavailable. Your text is still here; please email starter@uppercut-labs.com.",
      );
    }
  }
  let deliveryStage: string = "configuration";
  try {
    deliveryStage = "request";
    let response: Response = await send(resendEndpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": submissionId,
      },
      body: JSON.stringify(feedbackEmail(data, submissionId)),
      redirect: "manual",
      signal: AbortSignal.timeout(20_000),
    });
    deliveryStage = `acknowledgement-${response.status}`;
    if (!response.ok) throw new Error("Notification not confirmed.");
    const acknowledgement: unknown = await response.json().catch(() => null);
    const emailId: unknown = isRecord(acknowledgement)
      ? acknowledgement["id"]
      : undefined;
    if (receipt) {
      const saved: Response = await receipt.fetch(
        new Request("https://receipt.internal/sent", {
          method: "POST",
          body: JSON.stringify({ digest }),
        }),
      );
      if (!saved.ok) throw new Error("Receipt not saved.");
    }
    console.log(
      "feedback_notification_sent",
      submissionId,
      typeof emailId === "string" && /^[0-9a-f-]{36}$/i.test(emailId)
        ? emailId
        : "unknown",
    );
    return reply(200);
  } catch {
    console.error(
      "feedback_notification_unconfirmed",
      submissionId,
      deliveryStage,
    );
    return reply(
      502,
      "We couldn't confirm delivery. Your text is still here. Please try later or email starter@uppercut-labs.com; a delayed notification may still arrive.",
    );
  }
}

const pageRoutes: readonly string[] = guidedRoutes();

export function readingRoute(pathname: string): string | undefined {
  return canonicalRoute(pathname, pageRoutes);
}

function withRawCanonical(response: Response, pathname: string): Response {
  if (response.status !== 200 && response.status !== 304) return response;
  const route: string | undefined = rawCanonicalRoute(pathname);
  if (route === undefined) return response;
  const headers: Headers = new Headers(response.headers);
  headers.append(
    "Link",
    `<${siteOrigins.canonicalOrigin}${route}>; rel="canonical"`,
  );
  const robots: string = headers.get("X-Robots-Tag") ?? "";
  if (/noindex/i.test(robots)) headers.delete("X-Robots-Tag");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function withPreviewHeaders(
  response: Promise<Response>,
  env: FeedbackEnv,
  pathname: string,
): Promise<Response> {
  const result: Response = await response;
  if (env.PREVIEW_NOINDEX !== "enabled") return result;
  // Raw agent files stay available to readers. Their Link canonical points at
  // the human page, so a preview must not mark the file noindex.
  if (
    (result.status === 200 || result.status === 304) &&
    rawCanonicalRoute(pathname) !== undefined
  )
    return result;
  const headers: Headers = new Headers(result.headers);
  headers.set("X-Robots-Tag", "noindex, nofollow");
  return new Response(result.body, {
    status: result.status,
    statusText: result.statusText,
    headers,
  });
}

const movedRoutes: Readonly<Record<string, string>> = {
  "/start/try": "/start/make",
  "/start/try.md": "/start/make.md",
  // Programmatic Harness was retired as a step and never became a published
  // skill page; Google still shows the address (Search Console, 2026-12-07).
  "/skills/programmatic-harness": "/skills",
};

export default {
  fetch(request: Request, env: FeedbackEnv): Promise<Response> {
    return withPreviewHeaders(
      handleRequest(request, env),
      env,
      new URL(request.url).pathname,
    );
  },
};

function handleRequest(request: Request, env: FeedbackEnv): Promise<Response> {
  let url: URL = new URL(request.url);
  if (analyticsHost(url.hostname) && posthogUpstream(url) !== null)
    return routePosthog(request).then(
      (response: Response | null): Response =>
        response ?? reply(404, "Not found."),
    );
  if (url.pathname === "/api/feedback") return handleFeedback(request, env);
  if (url.pathname === chatPath) return handleChat(request, env);
  if (url.pathname === mcpPath) return handleMcp(request, env);
  const oauth: Promise<Response> | undefined = handleOAuth(request);
  if (oauth !== undefined) return oauth;
  if (url.pathname.startsWith("/api/"))
    return Promise.resolve(reply(404, "Not found."));
  if (request.method !== "GET" && request.method !== "HEAD")
    return Promise.resolve(reply(405, "Use GET or HEAD."));
  // "Try it" joined "Make your first app" (2026-12-06); old links still land.
  const moved: string | undefined = movedRoutes[url.pathname];
  if (moved !== undefined) {
    let target: URL = new URL(url.href);
    target.pathname = moved;
    return Promise.resolve(Response.redirect(target.href, 301));
  }
  const workbench: string | undefined = workbenchIndexFile(url.pathname);
  if (workbench !== undefined) {
    url.pathname = workbench;
    return env.ASSETS.fetch(new Request(url, request));
  }
  const route: string | undefined = readingRoute(url.pathname);
  if (route !== undefined) {
    if (
      url.origin === siteOrigins.legacyOrigin &&
      env.LEGACY_HUMAN_REDIRECTS === "enabled"
    ) {
      let target: URL = new URL(siteOrigins.canonicalOrigin);
      target.pathname = url.pathname;
      target.search = url.search;
      return Promise.resolve(Response.redirect(target.href, 301));
    }
    url.pathname = pageFileForRoute(route);
    return env.ASSETS.fetch(new Request(url, request));
  }
  return env.ASSETS.fetch(request).then(
    (response: Response): Response => withRawCanonical(response, url.pathname),
  );
}
