import { trackOption } from "./analytics-progress";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent, ReactElement, RefObject } from "react";
import { createPortal } from "react-dom";
import { Modal } from "@uppercut-labs/react-modal-dialog";
import {
  BotIcon,
  CheckIcon,
  CopyIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
  XIcon,
} from "lucide-react";
import { ReplyText } from "./ReplyText";
import {
  askDraftStorageKey,
  composerSuggestions,
  readAskDraft,
  writeAskDraft,
} from "./ask-draft";
import type { AskStep, FlowState } from "./flow";
import {
  agentPanelMinWidth,
  createStepAsk,
  emptyStepAskSnapshot,
  stepAskProgress,
  stepAskWorkingLine,
  stepAskWorkingVisible,
  stuckPrompts,
  waitWhatQuestion,
} from "./step-ask";
import type {
  StepAskProgress,
  StepAskSession,
  StepAskSnapshot,
  StepAskTurn,
} from "./step-ask";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type StepAskProps = {
  readonly step: AskStep;
  readonly checked: readonly string[];
  /** Replaces the Phase 1 progress summary on Phase 2 and 3 steps. */
  readonly progressText?: string;
  /** The learner's answers on a Phase 2 or 3 step. */
  readonly answers?: Readonly<Record<string, string>>;
  /** Words the learner can give their own agent or AI app when stuck. */
  readonly stuckMessage?: { readonly to: string; readonly text: string };
  /** The learner's subscription answers, so the bot knows which route they are on. */
  readonly choices?: FlowState["choices"];
  readonly onProgress?: (progress: StepAskProgress) => void;
};

/** One question and the answer to it, as the thread shows them. */
type Exchange = {
  readonly question: string;
  readonly answer: string;
  /** False while the answer is still arriving. */
  readonly settled: boolean;
};

function exchanges(snapshot: StepAskSnapshot): readonly Exchange[] {
  const list: Exchange[] = [];
  const turns: readonly StepAskTurn[] = snapshot.turns;
  for (let index = 0; index < turns.length; index += 1) {
    const turn: StepAskTurn | undefined = turns[index];
    if (!turn || turn.role !== "user") continue;
    const next: StepAskTurn | undefined = turns[index + 1];
    const answer: string = next?.role === "assistant" ? next.content : "";
    list.push({ question: turn.content, answer, settled: true });
  }
  if (snapshot.question) {
    list.push({
      question: snapshot.question,
      answer: snapshot.answer,
      settled: snapshot.status === "done" || snapshot.status === "stopped",
    });
  }
  return list;
}

/** Who answers: the Starter Pack's agent, named as an AI. */
function StarterBotIdentity({
  titleId,
}: {
  readonly titleId?: string;
}): ReactElement {
  return (
    <div className="step-ask-identity">
      <span className="step-ask-bot" aria-hidden="true">
        <BotIcon />
      </span>
      <p>
        <strong id={titleId}>Starter Bot</strong>
        <span>Powered by Claude</span>
      </p>
    </div>
  );
}

function useAgentPanel(): boolean {
  const [panel, setPanel] = useState(false);
  useEffect((): (() => void) => {
    const media = window.matchMedia(`(min-width: ${agentPanelMinWidth}px)`);
    const apply = (): void => setPanel(media.matches);
    apply();
    media.addEventListener("change", apply);
    return (): void => media.removeEventListener("change", apply);
  }, []);
  return panel;
}

function useMainSlot(): HTMLElement | null {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect((): void => {
    setSlot(document.getElementById("main"));
  }, []);
  return slot;
}

type Rating = "helpful" | "not-helpful";
type RatingState =
  | { readonly kind: "idle" }
  | { readonly kind: "sending"; readonly rating: Rating }
  | { readonly kind: "sent"; readonly rating: Rating }
  | { readonly kind: "failed"; readonly rating: Rating };

/** Copy and a rating, under an answer that has finished arriving. */
function AnswerActions({
  step,
  exchange,
  onWaitWhat,
}: {
  readonly step: AskStep;
  readonly exchange: Exchange;
  /** Asks for the answer again in simpler words; only on the latest answer. */
  readonly onWaitWhat?: (() => void) | undefined;
}): ReactElement {
  const [copied, setCopied] = useState<"idle" | "copied" | "failed">("idle");
  const [rating, setRating] = useState<RatingState>({ kind: "idle" });
  const key = useRef<string>("");

  async function copy(): Promise<void> {
    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(exchange.answer);
      setCopied("copied");
    } catch {
      setCopied("failed");
    }
  }

  async function rate(next: Rating): Promise<void> {
    if (rating.kind === "sending" || rating.kind === "sent") return;
    trackOption("starter_bot_rating", next, { step: step.key });
    if (!key.current) key.current = crypto.randomUUID();
    setRating({ kind: "sending", rating: next });
    const verdict: string = next === "helpful" ? "helpful" : "not helpful";
    const message: string = [
      `Starter Bot answer on the ${step.title} step (${step.key}): ${verdict}.`,
      "",
      `Question: ${exchange.question.slice(0, 1000)}`,
      "",
      `Answer: ${exchange.answer.slice(0, 4000)}`,
    ].join("\n");
    try {
      const response: Response = await fetch("/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": key.current,
        },
        body: JSON.stringify({
          kind: "feedback",
          phase: "1",
          name: "",
          email: "",
          message,
          website: "",
        }),
        signal: AbortSignal.timeout(30_000),
      });
      const result: unknown = response.ok ? await response.json() : null;
      const ok: boolean =
        typeof result === "object" &&
        result !== null &&
        "ok" in result &&
        result.ok === true;
      setRating({ kind: ok ? "sent" : "failed", rating: next });
    } catch {
      setRating({ kind: "failed", rating: next });
    }
  }

  const chosen: Rating | null = rating.kind === "idle" ? null : rating.rating;
  const locked: boolean = rating.kind === "sending" || rating.kind === "sent";
  const iconButton: string = cn(
    buttonVariants({ variant: "ghost", size: "icon" }),
    "step-ask-action",
  );
  return (
    <div className="step-ask-actions">
      {onWaitWhat && (
        <button
          type="button"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "step-ask-wait-what",
          )}
          title="Ask Starter Bot to explain that again, more simply"
          onClick={onWaitWhat}
        >
          Wait, what?
        </button>
      )}
      <button
        type="button"
        className={iconButton}
        aria-label={copied === "copied" ? "Answer copied" : "Copy answer"}
        title={copied === "copied" ? "Answer copied" : "Copy answer"}
        onClick={(): void => void copy()}
      >
        {copied === "copied" ? (
          <CheckIcon aria-hidden="true" />
        ) : (
          <CopyIcon aria-hidden="true" />
        )}
      </button>
      <button
        type="button"
        className={iconButton}
        aria-label="Helpful"
        title="Helpful"
        aria-pressed={chosen === "helpful"}
        disabled={locked && chosen !== "helpful"}
        onClick={(): void => void rate("helpful")}
      >
        <ThumbsUpIcon aria-hidden="true" />
      </button>
      <button
        type="button"
        className={iconButton}
        aria-label="Not helpful"
        title="Not helpful"
        aria-pressed={chosen === "not-helpful"}
        disabled={locked && chosen !== "not-helpful"}
        onClick={(): void => void rate("not-helpful")}
      >
        <ThumbsDownIcon aria-hidden="true" />
      </button>
      <span className="step-ask-action-status" role="status">
        {copied === "failed" && "Copy did not work. Select the text instead."}
        {rating.kind === "sent" && "Thanks. Devin reads these."}
        {rating.kind === "failed" && "Couldn’t send that. Try again later."}
      </span>
    </div>
  );
}

function StepAskThread({
  step,
  snapshot,
  onRetry,
  onAsk,
}: {
  readonly step: AskStep;
  readonly snapshot: StepAskSnapshot;
  readonly onRetry: () => void;
  readonly onAsk: (text: string) => void;
}): ReactElement {
  const list: readonly Exchange[] = exchanges(snapshot);
  const busy: boolean =
    snapshot.status === "working" || snapshot.status === "streaming";
  return (
    <ol className="step-ask-thread" aria-live="polite">
      {list.map(
        (exchange: Exchange, index: number): ReactElement => (
          <li className="step-ask-exchange" key={index}>
            <p className="step-ask-question">{exchange.question}</p>
            {exchange.answer && (
              <div className="step-ask-reply">
                <span className="step-ask-bot" aria-hidden="true">
                  <BotIcon />
                </span>
                <div className="step-ask-reply-body">
                  <p className="step-ask-answer">
                    <ReplyText text={exchange.answer} />
                  </p>
                  {exchange.settled && (
                    <AnswerActions
                      step={step}
                      exchange={exchange}
                      onWaitWhat={
                        !busy && index === list.length - 1
                          ? (): void => onAsk(waitWhatQuestion)
                          : undefined
                      }
                    />
                  )}
                </div>
              </div>
            )}
          </li>
        ),
      )}
      {stepAskWorkingVisible(snapshot) && (
        <li className="step-ask-working">{stepAskWorkingLine}</li>
      )}
      {snapshot.status === "failed" && (
        <li className="step-ask-error">
          {snapshot.error}{" "}
          <button type="button" className="step-ask-retry" onClick={onRetry}>
            Try again
          </button>
        </li>
      )}
    </ol>
  );
}

/**
 * "Stuck? Ask Starter Bot": ready-made questions that open the conversation
 * and send, plus words to give the learner's own agent. Closed, it is one
 * line, so a step still fits a phone screen.
 */
function StuckHelp({
  step,
  message,
  onAsk,
}: {
  readonly step: AskStep;
  readonly message: { readonly to: string; readonly text: string } | undefined;
  readonly onAsk: (question: string) => void;
}): ReactElement {
  const [copied, setCopied] = useState<"idle" | "copied" | "failed">("idle");
  function copy(text: string): void {
    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      void navigator.clipboard.writeText(text).then(
        (): void => setCopied("copied"),
        (): void => setCopied("failed"),
      );
    } catch {
      setCopied("failed");
    }
  }
  return (
    <details className="step-stuck">
      <summary>
        Stuck?<span className="step-stuck-more"> Ask Starter Bot</span>
      </summary>
      <div className="step-stuck-body">
        <ul className="step-stuck-prompts">
          {stuckPrompts(step).map(
            (prompt): ReactElement => (
              <li key={prompt.label}>
                <button
                  type="button"
                  className="step-stuck-prompt"
                  onClick={(): void => onAsk(prompt.question)}
                >
                  {prompt.label}
                </button>
              </li>
            ),
          )}
        </ul>
        {message ? (
          <div className="step-stuck-agent">
            <p>{message.to}</p>
            <div className="step-stuck-copy">
              <code>{message.text}</code>
              <button
                type="button"
                className="step-stuck-prompt"
                onClick={(): void => copy(message.text)}
              >
                {copied === "copied" ? (
                  <CheckIcon aria-hidden="true" />
                ) : (
                  <CopyIcon aria-hidden="true" />
                )}
                {copied === "copied" ? "Copied" : "Copy"}
              </button>
            </div>
            <span className="sr-only" role="status">
              {copied === "copied" ? "Message copied." : ""}
              {copied === "failed" ? "Copy did not work. Select the text." : ""}
            </span>
          </div>
        ) : null}
      </div>
    </details>
  );
}

/** Ask about the current step. The conversation docks beside the step, or fills the screen on a phone. */
export function StepAsk({
  step,
  checked,
  choices,
  progressText,
  answers,
  stuckMessage,
  onProgress,
}: StepAskProps): ReactElement {
  const checkedRef = useRef(checked);
  checkedRef.current = checked;
  const progressTextRef = useRef(progressText);
  progressTextRef.current = progressText;
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const choicesRef = useRef(choices);
  choicesRef.current = choices;
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const mounted = useRef(true);
  const titleId = useId();
  const noteId = useId();
  const panelLayout = useAgentPanel();
  const mainSlot = useMainSlot();
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(false);
  useEffect((): (() => void) => {
    setDraft(readAskDraft(step.key));
    function sync(event: StorageEvent): void {
      if (event.key === askDraftStorageKey) setDraft(readAskDraft(step.key));
    }
    window.addEventListener("storage", sync);
    return (): void => window.removeEventListener("storage", sync);
  }, [step.key]);
  const [snapshot, setSnapshot] = useState<StepAskSnapshot>(
    emptyStepAskSnapshot(),
  );
  const [session] = useState<StepAskSession>(
    (): StepAskSession =>
      createStepAsk({
        step: step.key,
        progress: (): string =>
          progressTextRef.current ??
          stepAskProgress(checkedRef.current, choicesRef.current),
        answers: (): Readonly<Record<string, string>> | undefined =>
          answersRef.current,
        onChange: (next: StepAskSnapshot): void => {
          if (mounted.current) setSnapshot(next);
        },
        onProgress: (progress: StepAskProgress): void => {
          onProgressRef.current?.(progress);
        },
      }),
  );
  const closeConversation = useCallback((): void => {
    setOpen(false);
    requestAnimationFrame((): void => openerRef.current?.focus());
  }, []);
  useEffect((): (() => void) => {
    mounted.current = true;
    return (): void => {
      mounted.current = false;
      session.stop();
    };
  }, [session]);
  useEffect((): (() => void) | void => {
    if (!open || !panelLayout) return;
    function onKey(event: globalThis.KeyboardEvent): void {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      closeConversation();
    }
    document.addEventListener("keydown", onKey);
    return (): void => document.removeEventListener("keydown", onKey);
  }, [open, panelLayout, closeConversation]);
  // The composer takes focus when the conversation opens (after the dialog
  // has placed its own initial focus).
  useEffect((): (() => void) | void => {
    if (!open) return;
    const frame: number = requestAnimationFrame((): void => {
      composerRef.current?.focus();
    });
    return (): void => cancelAnimationFrame(frame);
  }, [open, panelLayout]);
  // New text keeps the latest exchange in view.
  useEffect((): void => {
    const node: HTMLDivElement | null = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [snapshot]);

  const busy: boolean =
    snapshot.status === "working" || snapshot.status === "streaming";
  const started: boolean =
    snapshot.status !== "idle" ||
    snapshot.turns.length > 0 ||
    snapshot.question.length > 0 ||
    snapshot.answer.length > 0 ||
    snapshot.error.length > 0;
  const suggestions: readonly string[] = started
    ? []
    : composerSuggestions(draft, step.suggestions, busy);

  function updateDraft(value: string): void {
    setDraft(value);
    writeAskDraft(step.key, value);
  }

  function ask(text: string): void {
    const question: string = text.trim();
    if (!question) return;
    if (session.status() === "working" || session.status() === "streaming")
      return;
    session.send(question);
    setDraft("");
    writeAskDraft(step.key, "");
    setOpen(true);
    composerRef.current?.focus();
  }

  function onSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (session.status() === "working" || session.status() === "streaming") {
      session.stop();
      return;
    }
    ask(draft);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (
      event.key !== "Enter" ||
      event.shiftKey ||
      event.nativeEvent.isComposing
    )
      return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  const conversation = (
    <Conversation
      step={step}
      snapshot={snapshot}
      started={started}
      suggestions={suggestions}
      draft={draft}
      busy={busy}
      noteId={noteId}
      composerRef={composerRef}
      scrollRef={scrollRef}
      onDraft={updateDraft}
      onAsk={ask}
      onSubmit={onSubmit}
      onKeyDown={onKeyDown}
      onRetry={(): void => session.retry()}
    />
  );
  const panel =
    panelLayout && open ? (
      <aside
        className="step-ask-panel"
        data-layout="panel"
        aria-labelledby={titleId}
      >
        <div className="step-ask-panel-bar">
          <StarterBotIdentity titleId={titleId} />
          <button
            type="button"
            className={cn(
              buttonVariants({ variant: "ghost", size: "icon-lg" }),
              "step-ask-close",
            )}
            aria-label="Close conversation"
            title="Close conversation (Esc)"
            onClick={closeConversation}
          >
            <XIcon aria-hidden="true" />
          </button>
        </div>
        {conversation}
      </aside>
    ) : null;

  return (
    <section
      className="step-ask"
      aria-label="Ask about this step"
      data-step={step.key}
      data-status={snapshot.status}
      data-layout={panelLayout ? "panel" : "dialog"}
      data-composer={open ? "open" : "closed"}
    >
      {!open && (
        <button
          ref={openerRef}
          type="button"
          className={cn(
            buttonVariants({ variant: "outline", size: "lg" }),
            started ? "step-ask-show" : "step-ask-open",
          )}
          aria-expanded={false}
          onClick={(): void => setOpen(true)}
        >
          <BotIcon aria-hidden="true" />
          {started ? "Show conversation" : "Ask Starter Bot"}
          {!started && draft.trim() && (
            <span className="step-ask-draft-mark">Draft saved</span>
          )}
        </button>
      )}
      {!open && <StuckHelp step={step} message={stuckMessage} onAsk={ask} />}
      {panel && mainSlot ? createPortal(panel, mainSlot) : panel}
      {!panelLayout && open && (
        <Modal
          open
          title="Starter Bot"
          onClose={closeConversation}
          restoreFocus={false}
          className="step-ask-dialog"
          backdropClassName="step-ask-dialog-backdrop"
          closeLabel="Close conversation"
        >
          {conversation}
        </Modal>
      )}
    </section>
  );
}

/** The conversation itself: starting points or the thread, then the composer. */
function Conversation({
  step,
  snapshot,
  started,
  suggestions,
  draft,
  busy,
  noteId,
  composerRef,
  scrollRef,
  onDraft,
  onAsk,
  onSubmit,
  onKeyDown,
  onRetry,
}: {
  readonly step: AskStep;
  readonly snapshot: StepAskSnapshot;
  readonly started: boolean;
  readonly suggestions: readonly string[];
  readonly draft: string;
  readonly busy: boolean;
  readonly noteId: string;
  readonly composerRef: RefObject<HTMLTextAreaElement | null>;
  readonly scrollRef: RefObject<HTMLDivElement | null>;
  readonly onDraft: (value: string) => void;
  readonly onAsk: (text: string) => void;
  readonly onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  readonly onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  readonly onRetry: () => void;
}): ReactElement {
  return (
    <div className="step-ask-conversation">
      <div className="step-ask-scroll" ref={scrollRef}>
        {started ? (
          <StepAskThread
            step={step}
            snapshot={snapshot}
            onRetry={onRetry}
            onAsk={onAsk}
          />
        ) : (
          <div className="step-ask-empty">
            <p className="step-ask-greeting">
              Ask anything about this step, even what a word means. Starter Bot
              knows the step, the guide and the boxes you have ticked.
            </p>
            {suggestions.length > 0 && (
              <div
                className="step-ask-suggestions"
                role="group"
                aria-label="Suggested questions"
              >
                {suggestions.map(
                  (question: string, index: number): ReactElement => (
                    <button
                      key={`${step.key}-${index}`}
                      type="button"
                      className={cn(
                        buttonVariants({ variant: "outline", size: "lg" }),
                        "step-ask-suggestion h-auto justify-start text-left whitespace-normal",
                      )}
                      onClick={(): void => onAsk(question)}
                    >
                      {question}
                    </button>
                  ),
                )}
              </div>
            )}
          </div>
        )}
      </div>
      <form className="step-ask-form" onSubmit={onSubmit}>
        <div className="step-ask-box">
          <p className="step-ask-pill">{step.title}</p>
          <textarea
            ref={composerRef}
            aria-label="Ask about this step"
            aria-describedby={noteId}
            rows={2}
            value={draft}
            placeholder="Ask about this step"
            enterKeyHint="send"
            onChange={(event): void => onDraft(event.target.value)}
            onKeyDown={onKeyDown}
          />
          <div className="step-ask-box-bar">
            <span className="step-ask-hint" aria-hidden="true">
              Enter to send · Shift+Enter for a new line
            </span>
            <button
              type="submit"
              className={cn(
                buttonVariants({
                  variant: busy ? "outline" : "default",
                  size: "lg",
                }),
                "step-ask-send",
              )}
            >
              {busy ? "Stop" : "Send"}
            </button>
          </div>
        </div>
        <p id={noteId} className="step-ask-note">
          Starter Bot can be wrong: check the provider’s own page. Never paste
          passwords or keys.
        </p>
      </form>
    </div>
  );
}
