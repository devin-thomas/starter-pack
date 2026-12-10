import { useEffect, useId, useRef, useState } from "react";
import type {
  ChangeEvent,
  FormEvent,
  MouseEvent,
  ReactElement,
  ReactNode,
} from "react";
import { harnesses, starterPackMark, type BrandId, type Check } from "./flow";
import type { FlowState, HarnessId } from "./flow";
import { BrandIcon, Icon, isBrandName } from "./Icons";
import { FinishOffer } from "./FinishOffer";
import { trackPhaseFinish } from "./analytics-progress";
import { StepAsk } from "./StepAsk";
import { StepMotionCard, isPlainClick } from "./StepPage";
import { GraduationConfetti } from "./AppSteps";
import {
  latestPhaseAgentChange,
  liveLink,
  phaseAgent,
  phaseAskAnswers,
  phaseAskSummary,
  phaseGate,
  phasePath,
  phaseRemaining,
  phaseStepProgress,
  progressChangeLine,
  questions,
  stepMarksFor,
  stepsOf,
  textLimit,
  visibleChecks,
} from "./phase-flow";
import type {
  Action,
  Block,
  BlockLink,
  LinkId,
  Option,
  PhaseContext,
  PhaseEvent,
  PhaseNumber,
  PhaseStep,
  PhasesState,
  QuestionId,
  TextId,
} from "./phase-flow";
import { phaseSteps, workAgent } from "./phase-steps";
import type { StepAskProgress } from "./step-ask";
import { stuckAgentMessage } from "./step-ask";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** A brand mark, or the Starter Pack mark, at a size. */
export function Mark({
  mark,
  size,
}: {
  readonly mark: BrandId;
  readonly size: number;
}): ReactElement {
  if (mark === starterPackMark)
    return (
      <img
        className="brand-icon"
        src="/uppercut-labs-logo.png"
        alt=""
        width={size}
        height={size}
      />
    );
  return isBrandName(mark) ? (
    <BrandIcon name={mark} size={size} />
  ) : (
    <Icon name="sprout" size={size} />
  );
}

function OptionMark({ option }: { readonly option: Option }): ReactNode {
  if (option.mark) return <Mark mark={option.mark} size={24} />;
  if (option.icon) return <Icon name={option.icon} size={22} />;
  return null;
}

function isExternal(url: string): boolean {
  return /^https?:\/\//.test(url);
}

function LinkTo({ link }: { readonly link: BlockLink }): ReactElement {
  const external: boolean = isExternal(link.url);
  return (
    <a
      className="text-link phase-link"
      href={link.url}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {link.mark ? <Mark mark={link.mark} size={16} /> : null}
      {link.label}
      {external ? <span className="sr-only"> (opens in a new tab)</span> : null}
    </a>
  );
}

/** Words or a command to copy, with a Copy button that says when it worked. */
function CopyLine({
  text,
  label,
}: {
  readonly text: string;
  readonly label: string;
}): ReactElement {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect((): void => setState("idle"), [text]);
  function onCopy(): void {
    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      void navigator.clipboard.writeText(text).then(
        (): void => setState("copied"),
        (): void => setState("failed"),
      );
    } catch {
      setState("failed");
    }
  }
  return (
    <span className="phase-copy">
      <code>{text}</code>
      <button
        type="button"
        className="phase-copy-button"
        onClick={onCopy}
        aria-label={`Copy ${label}`}
      >
        <Icon name={state === "copied" ? "check" : "clipboard"} size={15} />
        {state === "copied" ? "Copied" : "Copy"}
      </button>
      <span className="sr-only" role="status">
        {state === "copied" ? `${label} copied.` : ""}
        {state === "failed" ? "Copy did not work. Select the text." : ""}
      </span>
    </span>
  );
}

function QuestionBlock({
  id,
  context,
  onEvent,
  askedAbove,
}: {
  readonly id: QuestionId;
  readonly context: PhaseContext;
  readonly onEvent: (event: PhaseEvent) => void;
  /** The step intro already asks this question, so the legend is for screen readers only. */
  readonly askedAbove: boolean;
}): ReactElement {
  const question = questions[id];
  const options: readonly Option[] = question.options(context);
  const selected: string | undefined =
    id === "agent" ? phaseAgent(context) : context.answers[id];
  const wide: boolean = options.length > 3;
  return (
    <fieldset
      className={`step-choices phase-question${wide ? "" : " phase-question-short"}`}
    >
      <legend className={askedAbove ? "sr-only" : "phase-question-text"}>
        {question.text}
      </legend>
      {options.map(
        (option: Option): ReactElement => (
          <div
            className={`step-choice-tile${selected === option.id ? " is-selected" : ""}`}
            key={option.id}
          >
            <label className="step-choice-control">
              <input
                type="radio"
                name={`phase-${id}`}
                value={option.id}
                checked={selected === option.id}
                onChange={(): void =>
                  onEvent({ type: "answer", question: id, value: option.id })
                }
              />
              <OptionMark option={option} />
              <span className="step-choice-name">
                {option.label}
                {option.detail ? (
                  <span className="phase-option-detail">{option.detail}</span>
                ) : null}
              </span>
              {option.recommended ? (
                <span className="step-choice-badge">Recommended</span>
              ) : null}
            </label>
          </div>
        ),
      )}
    </fieldset>
  );
}

function ActionItem({ item }: { readonly item: Action }): ReactElement {
  return (
    <li>
      <span>{item.text}</span>
      {item.command ? <CopyLine text={item.command} label="command" /> : null}
      {item.link ? (
        <>
          {" "}
          <LinkTo link={item.link} />
        </>
      ) : null}
    </li>
  );
}

function TextBlock({
  id,
  label,
  placeholder,
  value,
  onEvent,
}: {
  readonly id: TextId;
  readonly label: string;
  readonly placeholder: string;
  readonly value: string;
  readonly onEvent: (event: PhaseEvent) => void;
}): ReactElement {
  const fieldId: string = useId();
  return (
    <div className="app-field">
      <label htmlFor={fieldId}>{label}</label>
      <input
        id={fieldId}
        name={id}
        type="text"
        maxLength={textLimit}
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        onChange={(event: ChangeEvent<HTMLInputElement>): void =>
          onEvent({ type: "text", id, value: event.target.value })
        }
      />
    </div>
  );
}

/**
 * Shown under a private Tailscale link: the one place the site tells learners
 * where their data does not go (rule 33).
 */
export const privateLinkNote: string =
  "Saved only in this browser on this device. Nothing is sent to Starter Pack's servers.";

type SendState =
  | { readonly kind: "idle" }
  | { readonly kind: "sending" }
  | { readonly kind: "saved"; readonly shared: boolean }
  | { readonly kind: "error"; readonly message: string };

/** The live link, and permission to share it with Devin. */
function LinkBlock({
  id,
  label,
  share: shareLabel,
  phase,
  saved,
  about,
  onEvent,
}: {
  readonly id: LinkId;
  readonly label: string;
  readonly share: string | undefined;
  readonly phase: PhaseNumber;
  readonly saved: { readonly url: string; readonly share: boolean } | undefined;
  readonly about: string | undefined;
  readonly onEvent: (event: PhaseEvent) => void;
}): ReactElement {
  const fieldId: string = useId();
  const [url, setUrl] = useState<string>(saved?.url ?? "");
  const [share, setShare] = useState<boolean>(saved?.share ?? false);
  const [state, setState] = useState<SendState>({ kind: "idle" });
  const attempt = useRef<{ text: string; key: string } | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (state.kind === "sending") return;
    const link: string | undefined = liveLink(url);
    if (link === undefined) {
      setState({
        kind: "error",
        message: "Enter the whole link, like https://my-project.pages.dev.",
      });
      return;
    }
    onEvent({ type: "link", id, url: link, share: shareLabel ? share : false });
    setUrl(link);
    if (!shareLabel || !share) {
      setState({ kind: "saved", shared: false });
      return;
    }
    const title: string = about?.trim() || `My Phase ${phase} project`;
    const text: string = JSON.stringify({
      kind: "story",
      phase: String(phase),
      name: "",
      email: "",
      message: title,
      projectTitle: title.slice(0, 160),
      projectUrl: link,
      lessons: "",
      allowFeature: true,
      website: "",
    });
    if (attempt.current?.text !== text)
      attempt.current = { text, key: crypto.randomUUID() };
    setState({ kind: "sending" });
    try {
      const response: Response = await fetch("/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": attempt.current.key,
        },
        body: text,
        signal: AbortSignal.timeout(30_000),
      });
      const result: unknown = response.ok ? await response.json() : null;
      const ok: boolean =
        typeof result === "object" &&
        result !== null &&
        "ok" in result &&
        result.ok === true;
      if (!ok)
        throw new Error(response.status === 429 ? "rate-limit" : "delivery");
      setState({ kind: "saved", shared: true });
    } catch (cause: unknown) {
      setState({
        kind: "error",
        message:
          cause instanceof Error && cause.message === "rate-limit"
            ? "Your link is saved. Sharing is busy right now: wait a few minutes, then press Save again."
            : "Your link is saved, but it did not reach Devin. Press Save again, or email starter@uppercut-labs.com.",
      });
    }
  }

  return (
    <form className="app-link-form" noValidate onSubmit={onSubmit}>
      <div className="app-field">
        <label htmlFor={`${fieldId}-url`}>{label}</label>
        <input
          id={`${fieldId}-url`}
          name={id}
          type="url"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          maxLength={2000}
          placeholder={
            shareLabel
              ? "https://my-project.pages.dev"
              : "https://my-computer.tail1234.ts.net"
          }
          value={url}
          aria-describedby={
            shareLabel
              ? `${fieldId}-status`
              : `${fieldId}-private ${fieldId}-status`
          }
          onChange={(event): void => setUrl(event.target.value)}
        />
        {shareLabel ? null : (
          <p id={`${fieldId}-private`} className="app-small">
            {privateLinkNote}
          </p>
        )}
      </div>
      {shareLabel ? (
        <label className="app-share" htmlFor={`${fieldId}-share`}>
          <input
            id={`${fieldId}-share`}
            name={`${id}-share`}
            type="checkbox"
            checked={share}
            onChange={(event): void => setShare(event.target.checked)}
          />
          <span>
            {shareLabel}
            <small>
              Your link and your one-sentence idea go to Devin, who may feature
              it.
            </small>
          </span>
        </label>
      ) : null}
      <button
        type="submit"
        className={cn(buttonVariants({ size: "lg" }), "app-link-save")}
        aria-busy={state.kind === "sending"}
      >
        {state.kind === "sending" ? "Saving…" : "Save link"}
      </button>
      <p id={`${fieldId}-status`} className="app-status" role="status">
        {state.kind === "saved" &&
          (state.shared
            ? "Saved, and sent to Devin. Thank you for sharing!"
            : "Saved in this browser.")}
        {state.kind === "error" && state.message}
      </p>
    </form>
  );
}

function BlockView({
  block,
  step,
  state,
  context,
  onEvent,
}: {
  readonly block: Block;
  readonly step: PhaseStep;
  readonly state: PhasesState;
  readonly context: PhaseContext;
  readonly onEvent: (event: PhaseEvent) => void;
}): ReactElement {
  switch (block.kind) {
    case "question":
      return (
        <QuestionBlock
          id={block.id}
          context={context}
          onEvent={onEvent}
          askedAbove={questions[block.id].text === step.what}
        />
      );
    case "actions":
      return (
        <section className="phase-actions">
          <h2>
            {block.marks?.map(
              (mark: BrandId): ReactElement => (
                <Mark mark={mark} size={20} key={mark} />
              ),
            )}
            {block.title}
          </h2>
          {block.source ? (
            <p className="phase-source">
              <LinkTo link={block.source} />
            </p>
          ) : null}
          <ol className="app-how">
            {block.items.map(
              (item: Action, index: number): ReactElement => (
                <ActionItem item={item} key={`${index}-${item.text}`} />
              ),
            )}
          </ol>
        </section>
      );
    case "say":
      return (
        <div className="phase-say">
          <p className="phase-say-to">
            {block.mark ? (
              <Mark mark={block.mark} size={18} />
            ) : (
              <Icon name="terminal" size={16} />
            )}
            {block.to}
          </p>
          <CopyLine text={block.text} label="message" />
        </div>
      );
    case "note":
      return (
        <p
          className={block.tone === "done" ? "app-done" : "app-note phase-note"}
          role={block.tone === "done" ? "status" : undefined}
        >
          {block.tone === "done" ? <Icon name="check" size={16} /> : null}
          <span>{block.text}</span>
          {block.link ? (
            <>
              {" "}
              <LinkTo link={block.link} />
            </>
          ) : null}
        </p>
      );
    case "tools":
      return (
        <section className="phase-tools">
          <h2>{block.title}</h2>
          <ul>
            {block.items.map(
              (item): ReactElement => (
                <li key={item.label}>
                  <Mark mark={item.mark} size={24} />
                  <span>
                    <strong>{item.label}</strong>
                    {item.what}
                  </span>
                </li>
              ),
            )}
          </ul>
        </section>
      );
    case "text":
      return (
        <TextBlock
          id={block.id}
          label={block.label}
          placeholder={block.placeholder}
          value={state.texts[block.id] ?? ""}
          onEvent={onEvent}
        />
      );
    case "link":
      return (
        <LinkBlock
          id={block.id}
          label={block.label}
          share={block.share}
          phase={step.phase}
          saved={state.links[block.id]}
          about={state.texts[step.phase === 2 ? "project-idea" : "p3-goal"]}
          onEvent={onEvent}
        />
      );
    case "examples":
      return (
        <section className="phase-examples">
          <h2>{block.title}</h2>
          <ul>
            {block.items.map(
              (item): ReactElement => (
                <li key={item.url}>
                  {item.icon ? <Icon name={item.icon} size={22} /> : null}
                  <div>
                    <LinkTo link={{ label: item.label, url: item.url }} />
                    <span>{item.what}</span>
                    {item.story ? (
                      <span className="phase-example-story">{item.story}</span>
                    ) : null}
                  </div>
                </li>
              ),
            )}
          </ul>
        </section>
      );
  }
}

function StepMarks({
  marks,
}: {
  readonly marks: readonly BrandId[];
}): ReactElement {
  return (
    <div className="step-marks" aria-hidden="true">
      {marks.map(
        (mark: BrandId): ReactElement => (
          <span className="step-mark-tile" key={mark}>
            <Mark mark={mark} size={48} />
          </span>
        ),
      )}
    </div>
  );
}

function BackLink({
  href,
  onBack,
}: {
  readonly href: string;
  readonly onBack: () => void;
}): ReactElement {
  return (
    <a
      className="text-link step-back"
      href={href}
      onClick={(event: MouseEvent<HTMLAnchorElement>): void => {
        if (!isPlainClick(event)) return;
        event.preventDefault();
        onBack();
      }}
    >
      <Icon name="arrow-right" size={16} className="icon-flip" />
      Back
    </a>
  );
}

function stuckAgentName(context: PhaseContext): string {
  const agent: HarnessId | undefined = workAgent(context);
  return agent ? harnesses[agent].label : "your agent";
}

export function phaseContext(
  state: PhasesState,
  phase1: FlowState["choices"],
): PhaseContext {
  return {
    phase1,
    answers: state.answers,
    texts: state.texts,
    checked: state.checked,
  };
}

export type PhaseStepPageProps = {
  readonly step: PhaseStep;
  readonly state: PhasesState;
  readonly phase1: FlowState["choices"];
  readonly backHref: string;
  readonly direction: 1 | -1;
  readonly focusHeading: boolean;
  readonly onEvent: (event: PhaseEvent) => void;
  readonly onContinue: () => void;
  readonly onBack: () => void;
};

/** One Phase 2 or Phase 3 step at its own address. */
export function PhaseStepPage({
  step,
  state,
  phase1,
  backHref,
  direction,
  focusHeading,
  onEvent,
  onContinue,
  onBack,
}: PhaseStepPageProps): ReactElement {
  const context: PhaseContext = phaseContext(state, phase1);
  const marks: readonly BrandId[] = stepMarksFor(step, context);
  const progress = phaseStepProgress(step, context, phaseSteps);
  const checks: readonly Check[] = visibleChecks(step, context);
  const change = latestPhaseAgentChange(step, state.history);
  const changed: Check | undefined =
    change === undefined
      ? undefined
      : step.checks.find((entry) => entry.id === change.check);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  useEffect((): void => {
    if (focusHeading) headingRef.current?.focus({ preventScroll: true });
  }, [focusHeading, step.key]);

  return (
    <StepMotionCard direction={direction}>
      <h1 ref={headingRef} tabIndex={-1} className="step-title">
        {step.title}
      </h1>
      <StepMarks marks={marks} />
      <div className="step-progress">
        <span className="step-progress-label">
          {`Phase ${step.phase} · ${progress.label}`}
        </span>
        <progress
          className="step-progress-bar"
          aria-label={`Phase ${step.phase} progress`}
          max={progress.max}
          value={progress.value}
        >
          {progress.label}
        </progress>
      </div>
      <div className="step-copy">
        <p className="step-what">{step.what}</p>
        <p className="step-why">{step.why}</p>
      </div>
      <div className="app-step phase-body">
        {step.body(context).map(
          (block: Block, index: number): ReactElement => (
            <BlockView
              block={block}
              step={step}
              state={state}
              context={context}
              onEvent={onEvent}
              key={`${step.key}-${index}-${block.kind}`}
            />
          ),
        )}
      </div>
      {checks.length > 0 && (
        <fieldset className="guided-checks">
          <legend className="sr-only">{step.title}</legend>
          {checks.map(
            (entry: Check): ReactElement => (
              <label key={entry.id}>
                <input
                  type="checkbox"
                  name={entry.id}
                  checked={state.checked.includes(entry.id)}
                  onChange={(event: ChangeEvent<HTMLInputElement>): void =>
                    onEvent({
                      type: event.target.checked ? "check" : "uncheck",
                      check: entry.id,
                      by: "learner",
                    })
                  }
                />
                <span>{entry.label}</span>
              </label>
            ),
          )}
        </fieldset>
      )}
      {change !== undefined && changed !== undefined ? (
        <p className="step-agent-change" role="status">
          {progressChangeLine(changed.label, change.done)}{" "}
          <button
            type="button"
            className="step-agent-undo"
            onClick={(): void => onEvent({ type: "undo", change: change.id })}
          >
            Undo
          </button>
        </p>
      ) : null}
      <p className="step-guide-link">
        <a
          className="text-link"
          href={`/phases/${step.phase}#${step.guideAnchor}`}
        >
          Read the full guide
          <Icon name="arrow-right" size={14} />
        </a>
      </p>
      <div className="guided-nav step-nav">
        <BackLink href={backHref} onBack={onBack} />
        <span />
        <div className="guided-nav-next">
          <button
            type="button"
            className={cn(buttonVariants({ size: "lg" }), "primary-action")}
            onClick={onContinue}
          >
            Continue
            <Icon name="arrow-right" size={16} />
          </button>
        </div>
      </div>
      <StepAsk
        step={step}
        checked={state.checked}
        choices={phase1}
        progressText={phaseAskSummary(step, context)}
        answers={phaseAskAnswers(context)}
        stuckMessage={{
          to: `Or tell ${stuckAgentName(context)}:`,
          text: stuckAgentMessage(step.phase, step.title),
        }}
        onProgress={(update: StepAskProgress): void => {
          if (!checks.some((entry) => entry.id === update.check)) return;
          onEvent({
            type: update.done ? "check" : "uncheck",
            check: update.check,
            by: "agent",
          });
        }}
      />
    </StepMotionCard>
  );
}

export type PhaseFinishPageProps = {
  readonly phase: PhaseNumber;
  readonly state: PhasesState;
  readonly phase1: FlowState["choices"];
  readonly backHref: string;
  readonly direction: 1 | -1;
  readonly focusHeading: boolean;
  readonly onBack: () => void;
};

/** The end of Phase 2 or 3: what is left, or graduation. */
export function PhaseFinishPage({
  phase,
  state,
  phase1,
  backHref,
  direction,
  focusHeading,
  onBack,
}: PhaseFinishPageProps): ReactElement {
  const context: PhaseContext = phaseContext(state, phase1);
  const gate = phaseGate(phase, state.checked, phaseSteps);
  const remaining = phaseRemaining(phase, context, phaseSteps);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const markRef = useRef<HTMLDivElement | null>(null);
  useEffect((): void => {
    if (focusHeading) headingRef.current?.focus({ preventScroll: true });
  }, [focusHeading, gate.complete]);
  useEffect((): void => {
    if (gate.complete) trackPhaseFinish(phase);
  }, [gate.complete, phase]);
  const agent: HarnessId | undefined = phaseAgent(context);
  const link = state.links[phase === 2 ? "project-url" : "p3-url"];
  const idea: string | undefined =
    state.texts[phase === 2 ? "project-idea" : "p3-goal"]?.trim();
  const done: readonly string[] = stepsOf(phase, phaseSteps)
    .filter((step: PhaseStep): boolean => {
      const checks = visibleChecks(step, context);
      return (
        checks.length > 0 &&
        checks.every((entry) => state.checked.includes(entry.id))
      );
    })
    .map((step: PhaseStep): string => step.title);
  return (
    <StepMotionCard direction={direction}>
      {gate.complete ? (
        <>
          <div className="grad-mark" aria-hidden="true" ref={markRef}>
            <Icon name={phase === 2 ? "rocket" : "sprout"} size={36} />
          </div>
          <GraduationConfetti from={markRef} />
          <h1 ref={headingRef} tabIndex={-1} className="step-title">
            {`You finished Phase ${phase}`}
          </h1>
          <p className="step-what">
            {phase === 2
              ? "Your computer is set up, and your project is online and saved on GitHub."
              : "A real agent can now use your project, and you proved it."}
          </p>
          <ul className="grad-list" aria-label="What you did">
            {agent && phase === 2 && (
              <li>
                <Icon name="check" size={16} />
                <span>
                  Your agent: <strong>{harnesses[agent].label}</strong>
                </span>
              </li>
            )}
            {idea && (
              <li>
                <Icon name="check" size={16} />
                <span>
                  Your project: <strong>{idea}</strong>
                </span>
              </li>
            )}
            {done.map(
              (title: string): ReactElement => (
                <li key={title}>
                  <Icon name="check" size={16} />
                  <span>{title}</span>
                </li>
              ),
            )}
            {link && (
              <li>
                <Icon name="check" size={16} />
                <span>
                  Online at{" "}
                  <a
                    className="text-link"
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {new URL(link.url).host}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </span>
              </li>
            )}
          </ul>
          <section className="grad-next" aria-labelledby="grad-next-heading">
            <h2 id="grad-next-heading">
              {phase === 2 ? "Next: Phase 3" : "What next"}
            </h2>
            <p>
              {phase === 2
                ? "In Phase 3 you make your project agent native, so AI agents can find, read and use it. Starter Bot and your agent guide you through it."
                : "Keep building. Your agent keeps your progress file up to date in your private repository."}
            </p>
          </section>
          {phase === 3 && <FinishOffer />}
        </>
      ) : (
        <>
          <h1 ref={headingRef} tabIndex={-1} className="step-title">
            {`What is left in Phase ${phase}`}
          </h1>
          <div className="step-progress">
            <span className="step-progress-label">
              {`${gate.done} of ${gate.total} required parts done`}
            </span>
            <progress
              className="step-progress-bar"
              aria-label={`Phase ${phase} progress`}
              max={gate.total}
              value={gate.done}
            >
              {`${gate.done} of ${gate.total}`}
            </progress>
          </div>
          <div className="finish-remaining-wrap">
            <p className="step-what">
              {`Phase ${phase} is done when these steps are done.`}
            </p>
            <ul className="finish-remaining">
              {remaining.map((item) => (
                <li key={item.key}>
                  <a className="text-link" href={item.href}>
                    {item.title}
                  </a>
                  <span className="finish-left">{item.left.join(" ")}</span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
      <div className="guided-nav step-nav">
        <BackLink href={backHref} onBack={onBack} />
        <span />
        <div className="guided-nav-next">
          {gate.complete && phase === 2 ? (
            <a
              className={cn(buttonVariants({ size: "lg" }), "primary-action")}
              href={phasePath(3, stepsOf(3, phaseSteps)[0]?.key ?? "")}
            >
              Start Phase 3
              <Icon name="arrow-right" size={16} />
            </a>
          ) : !gate.complete && remaining[0] ? (
            <a
              className={cn(buttonVariants({ size: "lg" }), "primary-action")}
              href={remaining[0].href}
            >
              Continue
              <Icon name="arrow-right" size={16} />
            </a>
          ) : null}
        </div>
      </div>
    </StepMotionCard>
  );
}
