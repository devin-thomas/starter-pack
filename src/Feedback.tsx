import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type {
  ChangeEvent,
  Dispatch,
  FormEvent,
  ReactElement,
  RefObject,
  SetStateAction,
} from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type FeedbackKind = "feedback" | "feature" | "story";
type SubmissionIdle = { readonly kind: "idle" };
type SubmissionSending = { readonly kind: "sending" };
type SubmissionSuccess = { readonly kind: "success" };
type SubmissionError = { readonly kind: "error"; readonly message: string };
type SubmissionState =
  | SubmissionIdle
  | SubmissionSending
  | SubmissionSuccess
  | SubmissionError;

type FeedbackPayload = {
  readonly kind: FeedbackKind;
  readonly phase: string;
  readonly name: string;
  readonly email: string;
  readonly message: string;
  readonly projectTitle: string;
  readonly projectUrl: string;
  readonly lessons: string;
  readonly allowFeature: boolean;
  readonly website: string;
};

type FeedbackRequest = {
  readonly controller: AbortController;
  readonly timeoutId: number;
};

export function Feedback(): ReactElement {
  const id: string = useId();
  const [kind, setKind]: [
    FeedbackKind,
    Dispatch<SetStateAction<FeedbackKind>>,
  ] = useState<FeedbackKind>("feedback");
  const [state, setState]: [
    SubmissionState,
    Dispatch<SetStateAction<SubmissionState>>,
  ] = useState<SubmissionState>({ kind: "idle" });
  const status: RefObject<HTMLDivElement | null> =
    useRef<HTMLDivElement | null>(null);
  const retryIdentity: RefObject<{ digest: string; id: string } | null> =
    useRef(null);
  const activeRequest: RefObject<FeedbackRequest | null> =
    useRef<FeedbackRequest | null>(null);

  useEffect((): void => {
    if (state.kind === "error" || state.kind === "success")
      status.current?.focus();
  }, [state]);

  useLayoutEffect((): (() => void) => {
    return (): void => {
      let request: FeedbackRequest | null = activeRequest.current;
      activeRequest.current = null;
      if (request !== null) {
        window.clearTimeout(request.timeoutId);
        request.controller.abort();
      }
    };
  }, []);

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (activeRequest.current !== null) return;
    let data: FormData = new FormData(event.currentTarget);
    const read: (name: string) => string = (name: string): string =>
      String(data.get(name) ?? "").trim();
    const payload: FeedbackPayload = {
      kind,
      phase: read("phase"),
      name: read("name"),
      email: read("email"),
      message: read("message"),
      projectTitle: kind === "story" ? read("projectTitle") : "",
      projectUrl: kind === "story" ? read("projectUrl") : "",
      lessons: kind === "story" ? read("lessons") : "",
      allowFeature: kind === "story" && data.get("allowFeature") === "on",
      website: read("website"),
    };
    if (!payload.message || (kind === "story" && !payload.projectTitle)) {
      setState({
        kind: "error",
        message:
          "Add a message and, for a project story, a project name before sending.",
      });
      status.current?.focus();
      return;
    }
    let controller: AbortController = new AbortController();
    let request: FeedbackRequest = {
      controller,
      timeoutId: window.setTimeout((): void => controller.abort(), 30_000),
    };
    activeRequest.current = request;
    setState({ kind: "sending" });
    void deliver(payload, request).catch((cause: unknown): void => {
      console.error("Unexpected feedback submission failure.", cause);
    });
  }

  async function deliver(
    payload: FeedbackPayload,
    request: FeedbackRequest,
  ): Promise<void> {
    try {
      const bytes: ArrayBuffer = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(JSON.stringify(payload)),
      );
      const digest: string = [...new Uint8Array(bytes)]
        .map((byte: number): string => byte.toString(16).padStart(2, "0"))
        .join("");
      if (retryIdentity.current?.digest !== digest) {
        let saved: unknown;
        try {
          saved = JSON.parse(
            sessionStorage.getItem("starter-feedback-retry") ?? "null",
          );
        } catch {
          saved = null;
        }
        const prior =
          saved &&
          typeof saved === "object" &&
          "digest" in saved &&
          "id" in saved &&
          saved.digest === digest &&
          typeof saved.id === "string" &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
            saved.id,
          )
            ? saved.id
            : crypto.randomUUID();
        retryIdentity.current = { digest, id: prior };
        try {
          sessionStorage.setItem(
            "starter-feedback-retry",
            JSON.stringify(retryIdentity.current),
          );
        } catch {
          /* Memory still protects this page. */
        }
      }
      if (activeRequest.current !== request) return;
      const submissionId: string = retryIdentity.current.id;
      let response: Response = await fetch("/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": submissionId,
        },
        body: JSON.stringify(payload),
        signal: request.controller.signal,
      });
      if (!response.ok) {
        throw new Error(response.status === 429 ? "rate-limit" : "delivery");
      }
      const result: unknown = await response.json();
      if (
        !result ||
        typeof result !== "object" ||
        !("ok" in result) ||
        result.ok !== true
      ) {
        throw new Error("delivery");
      }
      if (activeRequest.current !== request) return;
      retryIdentity.current = null;
      try {
        sessionStorage.removeItem("starter-feedback-retry");
      } catch {
        /* Storage is optional. */
      }
      setState({ kind: "success" });
    } catch (cause: unknown) {
      if (activeRequest.current !== request) return;
      const message: string =
        cause instanceof Error && cause.message === "rate-limit"
          ? "Too many messages were sent recently. Please wait a few minutes and try again. Your text is still here."
          : "We could not confirm delivery. Your text is still here. A delayed notification may still arrive. To avoid sending a duplicate, please email starter@uppercut-labs.com instead of retrying this message.";
      setState({ kind: "error", message });
    } finally {
      window.clearTimeout(request.timeoutId);
      if (activeRequest.current === request) activeRequest.current = null;
    }
  }

  return (
    <div className="feedback-page">
      <div className="page-heading">
        <h1>Feedback</h1>
        <p>
          Share feedback, suggest a feature, or tell us what you made and
          learned along the way.
        </p>
      </div>
      <p className="feedback-contact">
        Prefer email? Write to{" "}
        <a href="mailto:starter@uppercut-labs.com">starter@uppercut-labs.com</a>
        .
      </p>
      <div
        ref={status}
        tabIndex={-1}
        className={`feedback-status feedback-status--${state.kind}`}
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {state.kind === "sending" && "Sending your message..."}
        {state.kind === "error" && state.message}
        {state.kind === "success" &&
          "Thank you. Your message was sent to the Starter Pack team."}
      </div>
      {state.kind === "success" ? (
        <button
          className={cn(
            buttonVariants({ variant: "outline", size: "lg" }),
            "secondary-action",
          )}
          type="button"
          onClick={(): void => {
            setState({ kind: "idle" });
            setKind("feedback");
          }}
        >
          Send another message
        </button>
      ) : (
        <form
          className="feedback-form"
          method="post"
          action="/api/feedback"
          onSubmit={submit}
          aria-describedby={`${id}-privacy`}
        >
          <noscript>
            <p className="feedback-privacy">
              This form needs JavaScript to send. You can email
              starter@uppercut-labs.com instead.
            </p>
          </noscript>
          <fieldset disabled={state.kind === "sending"}>
            <legend className="feedback-sr-only">
              Your message to Starter Pack
            </legend>
            <div className="feedback-row">
              <label htmlFor={`${id}-kind`}>
                I’d like to
                <select
                  id={`${id}-kind`}
                  name="kind"
                  value={kind}
                  onChange={(event: ChangeEvent<HTMLSelectElement>): void => {
                    const value: string = event.currentTarget.value;
                    if (
                      value === "feedback" ||
                      value === "feature" ||
                      value === "story"
                    )
                      setKind(value);
                  }}
                >
                  <option value="feedback">Give feedback</option>
                  <option value="feature">Request a feature</option>
                  <option value="story">Share a project or story</option>
                </select>
              </label>
              <label htmlFor={`${id}-phase`}>
                Which part of the process?
                <select id={`${id}-phase`} name="phase" defaultValue="general">
                  <option value="general">General / multiple phases</option>
                  <option value="1">Phase 1</option>
                  <option value="2">Phase 2</option>
                  <option value="3">Phase 3</option>
                </select>
              </label>
            </div>
            {kind === "story" && (
              <div className="feedback-story">
                <label htmlFor={`${id}-project`}>
                  Project name (required)
                  <input
                    id={`${id}-project`}
                    name="projectTitle"
                    required
                    maxLength={160}
                    autoComplete="off"
                  />
                </label>
                <label htmlFor={`${id}-url`}>
                  Project link (optional)
                  <input
                    id={`${id}-url`}
                    name="projectUrl"
                    type="url"
                    pattern="https?://.+"
                    maxLength={2000}
                    placeholder="https://..."
                    aria-describedby={`${id}-url-help`}
                  />
                </label>
                <p id={`${id}-url-help`} className="feedback-help">
                  A public website, repository, or demo. Use an http:// or
                  https:// link that you are comfortable sharing.
                </p>
              </div>
            )}
            <label htmlFor={`${id}-message`}>
              {kind === "story"
                ? "Tell us your story (required)"
                : kind === "feature"
                  ? "What would you like to see? (required)"
                  : "Your feedback (required)"}
              <textarea
                id={`${id}-message`}
                name="message"
                required
                maxLength={6000}
                rows={6}
                aria-describedby={`${id}-message-help`}
              />
            </label>
            <p id={`${id}-message-help`} className="feedback-help">
              {kind === "story"
                ? "What did you make, who is it for, and how did the process help?"
                : kind === "feature"
                  ? "What are you trying to do, and what would make it easier?"
                  : "What worked well, or where did you get stuck? Include the page or step if you can."}{" "}
              Up to 6,000 characters.
            </p>
            {kind === "story" && (
              <label htmlFor={`${id}-lessons`}>
                What did you learn? (optional)
                <textarea
                  id={`${id}-lessons`}
                  name="lessons"
                  maxLength={4000}
                  rows={4}
                  placeholder="A surprise, a challenge you overcame, or advice for the next person."
                />
              </label>
            )}
            <div className="feedback-row">
              <label htmlFor={`${id}-name`}>
                Name (optional)
                <input
                  id={`${id}-name`}
                  name="name"
                  autoComplete="name"
                  maxLength={100}
                />
              </label>
              <label htmlFor={`${id}-email`}>
                Email for a reply (optional)
                <input
                  id={`${id}-email`}
                  name="email"
                  type="email"
                  autoComplete="email"
                  spellCheck={false}
                  maxLength={254}
                />
              </label>
            </div>
            {kind === "story" && (
              <label className="feedback-consent" htmlFor={`${id}-feature`}>
                <input
                  id={`${id}-feature`}
                  name="allowFeature"
                  type="checkbox"
                />
                <span>
                  You may feature my submitted story, project link, and name on
                  Starter Pack. My email will never be published. (Optional)
                </span>
              </label>
            )}
            <div className="feedback-trap" aria-hidden="true">
              <label htmlFor={`${id}-website`}>Leave this field empty</label>
              <input
                id={`${id}-website`}
                name="website"
                tabIndex={-1}
                autoComplete="off"
              />
            </div>
            <p id={`${id}-privacy`} className="feedback-privacy">
              Your submission is processed by Cloudflare and emailed through
              Resend to Devin’s Starter Pack inbox. It stays private unless you
              give permission to feature your story. Nothing is published
              automatically. Please leave out passwords, API keys, private
              conversations, and progress files.{" "}
              <a href="/about#feedback-and-project-stories">
                How submissions are handled
              </a>
            </p>
            <button
              className={cn(buttonVariants({ size: "lg" }), "primary-action")}
              type="submit"
            >
              {state.kind === "sending" ? "Sending..." : "Send message"}
            </button>
          </fieldset>
        </form>
      )}
    </div>
  );
}
