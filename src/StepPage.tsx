import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, MouseEvent, ReactElement, ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { trackPhaseFinish } from "./analytics-progress";
import {
  aiAppLabels,
  namedHarness,
  phase2Harness,
  builderIds,
  builderLabels,
  latestAgentChange,
  phase1GateStatus,
  phase1Remaining,
  phase1Steps,
  progressChangeLine,
  progressFileText,
  starterPackMark,
  stepMarks,
  stepProgress,
} from "./flow";
import type {
  BrandId,
  HarnessId,
  FlowEvent,
  FlowState,
  ProgressChange,
  Step,
} from "./flow";
import { BrandIcon, Icon, isBrandName } from "./Icons";
import { phasePath } from "./phase-flow";
import { phase2Steps } from "./phase-steps";
import { StepAsk } from "./StepAsk";
import { SubscriptionStep } from "./SubscriptionStep";
import {
  GraduationConfetti,
  HarnessPicker,
  MakeStepPanel,
  OnlineStepPanel,
} from "./AppSteps";
import type { StepAskProgress } from "./step-ask";
import { stuckAgentMessage } from "./step-ask";
import type { RecommendationEntry } from "./site-data";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type StepChoiceGridProps = {
  readonly legend: string;
  readonly field: "aiApp" | "builder";
  readonly radioName: string;
  readonly options: readonly (readonly [id: BrandId, label: string])[];
  readonly selected: string | undefined;
  readonly recommendations: readonly RecommendationEntry[];
  readonly showRecommendedBadge: boolean;
  readonly linkLabel: string;
  readonly onChoose?:
    | ((field: "aiApp" | "builder", value: string) => void)
    | undefined;
};

function StepChoiceGrid({
  legend,
  field,
  radioName,
  options,
  selected,
  recommendations,
  showRecommendedBadge,
  linkLabel,
  onChoose,
}: StepChoiceGridProps): ReactElement {
  return (
    <fieldset className="step-choices">
      <legend className="sr-only">{legend}</legend>
      {options.map(([id, label]): ReactElement => {
        const rec = recommendations.find((entry) => entry.id === id);
        const recommended =
          showRecommendedBadge && rec?.status === "recommended";
        const includesGrokBuild = id === "grok-bot";
        return (
          <div
            className={`step-choice-tile${selected === id ? " is-selected" : ""}`}
            key={id}
          >
            <label className="step-choice-control">
              <input
                type="radio"
                name={radioName}
                value={id}
                checked={selected === id}
                onChange={(): void => onChoose?.(field, id)}
              />
              {isBrandName(id) && <BrandIcon name={id} size={24} />}
              <span className="step-choice-name">{label}</span>
              {recommended && (
                <span className="step-choice-badge">Recommended</span>
              )}
            </label>
            {includesGrokBuild && (
              <p className="step-choice-note">
                Includes Grok Build, formerly Cursor.
              </p>
            )}
            {rec && (
              <div className="step-choice-meta">
                <a
                  className="text-link step-choice-plan"
                  href={rec.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {linkLabel}
                  <span className="sr-only">
                    {" "}
                    for {label} (opens in a new tab)
                  </span>
                </a>
                <span className="step-choice-checked">
                  {`Checked ${rec.checked_at}`}
                </span>
              </div>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}

export type StepPageProps = {
  readonly step: Step;
  readonly steps?: readonly Step[];
  readonly backHref: string;
  readonly checked: readonly string[];
  readonly choices: FlowState["choices"];
  readonly recommendations?: readonly RecommendationEntry[];
  readonly direction: 1 | -1;
  readonly focusHeading: boolean;
  readonly history?: readonly ProgressChange[];
  readonly onToggle: (checkId: string, done: boolean) => void;
  readonly onUndo?: (changeId: string) => void;
  readonly onAgentProgress?: (checkId: string, done: boolean) => void;
  readonly onChoose?: (field: "aiApp" | "builder", value: string) => void;
  readonly onFlowEvent?: (event: FlowEvent) => void;
  readonly onContinue: () => void;
  readonly onBack: () => void;
};

const stepVariants = {
  enter: (direction: number) => ({ opacity: 0, x: direction * 24 }),
  center: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.2, ease: "easeOut" as const },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction * -24,
    transition: { duration: 0.15, ease: "easeOut" as const },
  }),
};

const reducedStepVariants = {
  enter: { opacity: 1, x: 0 },
  center: { opacity: 1, x: 0, transition: { duration: 0 } },
  exit: { opacity: 1, x: 0, transition: { duration: 0 } },
};

export function StepMotionCard({
  direction,
  children,
}: {
  readonly direction: 1 | -1;
  readonly children: ReactNode;
}): ReactElement {
  const reducedMotion = useReducedMotion();
  return (
    <motion.article
      className="step-card"
      custom={direction}
      variants={reducedMotion ? reducedStepVariants : stepVariants}
      initial={reducedMotion ? false : "enter"}
      animate="center"
      exit="exit"
    >
      {children}
    </motion.article>
  );
}

export function isPlainClick(event: MouseEvent<HTMLAnchorElement>): boolean {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

/** Renders a single Phase 1 step at its own address. */
/** Steps whose own questions stand in for their checkboxes. */
const appStepKeys: readonly Step["key"][] = ["make", "extra-credit"];

export function StepPage({
  step,
  steps = phase1Steps,
  backHref,
  checked,
  choices,
  recommendations = [],
  direction,
  focusHeading,
  history = [],
  onToggle,
  onUndo,
  onAgentProgress,
  onChoose,
  onFlowEvent,
  onContinue,
  onBack,
}: StepPageProps): ReactElement {
  const marks: readonly BrandId[] = stepMarks(step, choices);
  const progress = stepProgress(step.key, checked, steps);
  const agentChange: ProgressChange | undefined = latestAgentChange(
    step,
    history,
  );
  const agentCheck =
    agentChange === undefined
      ? undefined
      : step.checks.find((check) => check.id === agentChange.check);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  useEffect((): void => {
    if (focusHeading) headingRef.current?.focus({ preventScroll: true });
  }, [focusHeading, step.key]);

  return (
    <StepMotionCard direction={direction}>
      <h1 ref={headingRef} tabIndex={-1} className="step-title">
        {step.title}
      </h1>
      <div className="step-marks" aria-hidden="true">
        {marks.map(
          (mark: BrandId): ReactElement => (
            <span className="step-mark-tile" key={mark}>
              {mark === starterPackMark ? (
                <img src="/starter-logo.png" alt="" width="48" height="48" />
              ) : isBrandName(mark) ? (
                <BrandIcon name={mark} size={48} />
              ) : (
                <Icon name="sprout" size={48} />
              )}
            </span>
          ),
        )}
      </div>
      <div className="step-progress">
        <span className="step-progress-label">{progress.label}</span>
        <progress
          className="step-progress-bar"
          aria-label="Phase 1 progress"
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
      {step.key === "ai-app" && (
        <SubscriptionStep choices={choices} onEvent={onFlowEvent} />
      )}
      {step.key === "builder" && (
        <StepChoiceGrid
          legend="Choose your instant builder"
          field="builder"
          radioName="builder-choice"
          options={builderIds.map((id) => [id, builderLabels[id]])}
          selected={choices.builder}
          recommendations={recommendations}
          showRecommendedBadge={false}
          linkLabel="Open builder"
          onChoose={onChoose}
        />
      )}
      {step.key === "make" && (
        <MakeStepPanel
          checked={checked}
          choices={choices}
          onEvent={onFlowEvent}
        />
      )}
      {step.key === "extra-credit" && (
        <OnlineStepPanel
          checked={checked}
          choices={choices}
          onEvent={onFlowEvent}
        />
      )}
      {step.checks.length > 0 && !appStepKeys.includes(step.key) && (
        <fieldset className="guided-checks">
          <legend className="sr-only">{step.title}</legend>
          {step.checks.map((check) => (
            <label key={check.id}>
              <input
                type="checkbox"
                name={check.id}
                checked={checked.includes(check.id)}
                onChange={(event: ChangeEvent<HTMLInputElement>): void =>
                  onToggle(check.id, event.target.checked)
                }
              />
              <span>{check.label}</span>
            </label>
          ))}
        </fieldset>
      )}
      {agentChange !== undefined && agentCheck !== undefined ? (
        <p className="step-agent-change" role="status">
          {progressChangeLine(agentCheck.label, agentChange.done)}{" "}
          <button
            type="button"
            className="step-agent-undo"
            onClick={(): void => {
              if (onUndo) onUndo(agentChange.id);
            }}
          >
            Undo
          </button>
        </p>
      ) : null}
      <p className="step-guide-link">
        <a className="text-link" href={`/phases/1#${step.guideAnchor}`}>
          Read the full guide
          <Icon name="arrow-right" size={14} />
        </a>
      </p>
      <div className="guided-nav step-nav">
        <a
          className="text-link step-back"
          href={backHref}
          onClick={(event: MouseEvent<HTMLAnchorElement>): void => {
            if (!isPlainClick(event)) return;
            event.preventDefault();
            onBack();
          }}
        >
          <Icon name="arrow-right" size={16} className="icon-flip" />
          Back
        </a>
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
        checked={checked}
        choices={choices}
        stuckMessage={{
          to: `Or tell ${choices.aiApp ? aiAppLabels[choices.aiApp] : "your AI app"}:`,
          text: stuckAgentMessage(1, step.title),
        }}
        onProgress={(progress: StepAskProgress): void => {
          const known: boolean = step.checks.some(
            (check) => check.id === progress.check,
          );
          if (!known || !onAgentProgress) return;
          onAgentProgress(progress.check, progress.done);
        }}
      />
    </StepMotionCard>
  );
}

export type StepFinishPageProps = {
  readonly steps?: readonly Step[];
  readonly checked: readonly string[];
  readonly choices?: FlowState["choices"];
  readonly agentPrompt?: string;
  readonly updatedAt?: string;
  readonly backHref: string;
  readonly direction: 1 | -1;
  readonly focusHeading: boolean;
  readonly onBack: () => void;
  readonly onFlowEvent?: ((event: FlowEvent) => void) | undefined;
};

function useFinishStamp(updatedAt: string | undefined): string | null {
  const [stamp, setStamp] = useState<string | null>(updatedAt ?? null);
  useEffect(() => {
    if (updatedAt) {
      setStamp(updatedAt);
      return;
    }
    setStamp(
      (current: string | null): string | null =>
        current ?? new Date().toISOString(),
    );
  }, [updatedAt]);
  return stamp;
}

function GateProgress({
  done,
  total,
}: {
  readonly done: number;
  readonly total: number;
}): ReactElement {
  const noun = total === 1 ? "part" : "parts";
  const gateLabel = `${done} of ${total} required ${noun} done`;
  return (
    <div className="step-progress">
      <span className="step-progress-label">{gateLabel}</span>
      <progress
        className="step-progress-bar"
        aria-label="Phase 1 progress"
        max={total}
        value={done}
      >
        {`${done} of ${total}`}
      </progress>
    </div>
  );
}

function FinishFileControls({
  fileText,
}: {
  readonly fileText: string;
}): ReactElement {
  const fieldRef = useRef<HTMLTextAreaElement | null>(null);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">(
    "idle",
  );
  useEffect(() => {
    setCopyState("idle");
  }, [fileText]);
  useEffect(() => {
    if (copyState !== "failed") return;
    fieldRef.current?.focus();
    fieldRef.current?.select();
  }, [copyState]);

  function onCopy(): void {
    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      void navigator.clipboard.writeText(fileText).then(
        (): void => setCopyState("copied"),
        (): void => setCopyState("failed"),
      );
    } catch {
      setCopyState("failed");
    }
  }

  const copied = copyState === "copied";
  const href = `data:application/json;charset=utf-8,${encodeURIComponent(fileText)}`;
  return (
    <div className="finish-file">
      <div className="finish-file-actions">
        <a
          className={cn(buttonVariants({ size: "lg" }), "finish-download")}
          href={href}
          download="starter-progress.json"
        >
          <Icon name="download" size={17} />
          Download progress file
        </a>
        <button
          type="button"
          className={cn(
            buttonVariants({ variant: "outline", size: "lg" }),
            "secondary-action",
          )}
          onClick={onCopy}
        >
          <Icon name={copied ? "check" : "clipboard"} size={17} />
          {copied ? "Progress copied" : "Copy progress file"}
        </button>
      </div>
      {copyState !== "idle" && (
        <p
          className={`copy-status${copied ? " sr-only" : ""}`}
          role="status"
          aria-live="polite"
        >
          {copied && "Progress copied."}
          {copyState === "failed" &&
            "Copy did not work. Select the progress file and copy it from the text."}
        </p>
      )}
      {copyState === "failed" && (
        <textarea
          ref={fieldRef}
          className="finish-json"
          readOnly
          value={fileText}
          rows={8}
          spellCheck={false}
          aria-label="starter-progress.json"
        />
      )}
    </div>
  );
}

export function StepFinishPage({
  steps = phase1Steps,
  checked,
  choices = {},
  agentPrompt = "",
  updatedAt,
  backHref,
  direction,
  focusHeading,
  onBack,
  onFlowEvent,
}: StepFinishPageProps): ReactElement {
  const gate = phase1GateStatus(checked, steps);
  const remaining = phase1Remaining(checked, steps);
  const stamp = useFinishStamp(updatedAt);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const markRef = useRef<HTMLDivElement | null>(null);
  useEffect((): void => {
    if (focusHeading) headingRef.current?.focus({ preventScroll: true });
  }, [focusHeading, gate.complete]);
  useEffect((): void => {
    if (gate.complete) trackPhaseFinish(1);
  }, [gate.complete]);

  const fileText =
    gate.complete && stamp
      ? progressFileText(
          { version: 2, at: "finish", checked, choices, history: [] },
          stamp,
          { steps, agentInstructions: agentPrompt },
        )
      : null;
  const nextHref = gate.complete
    ? phasePath(2, phase2Steps[0]?.key ?? "computer-agent")
    : remaining[0]?.href;
  const about: string | undefined = choices.appAbout?.trim();
  const harness: HarnessId | undefined = phase2Harness(choices);
  const named = harness ? namedHarness(harness) : undefined;
  const agentName: string = named
    ? named.label
    : harness === "other"
      ? "your own app"
      : "your AI agent";
  const appUrl: string | undefined = choices.appUrl;

  return (
    <StepMotionCard direction={direction}>
      {gate.complete ? (
        <>
          <div className="grad-mark" aria-hidden="true" ref={markRef}>
            <Icon name="sprout" size={36} />
          </div>
          <GraduationConfetti from={markRef} />
          <h1 ref={headingRef} tabIndex={-1} className="step-title">
            You finished Phase 1
          </h1>
          <p className="step-what">
            You set up your AI app and your accounts, and you made an app that
            works.{appUrl ? " It is online for anyone to open." : ""}
          </p>
          <ul className="grad-list" aria-label="What you did">
            {choices.aiApp && (
              <li>
                <Icon name="check" size={16} />
                <span>
                  Your AI app: <strong>{aiAppLabels[choices.aiApp]}</strong>
                </span>
              </li>
            )}
            <li>
              <Icon name="check" size={16} />
              <span>Your accounts: GitHub, Cloudflare and Neon</span>
            </li>
            <li>
              <Icon name="check" size={16} />
              <span>
                Your app
                {about ? (
                  <>
                    : <strong>{about}</strong>
                  </>
                ) : null}
                {choices.builder
                  ? `, made with ${builderLabels[choices.builder]}`
                  : ""}
              </span>
            </li>
            {appUrl && (
              <li>
                <Icon name="check" size={16} />
                <span>
                  Online at{" "}
                  <a
                    className="text-link"
                    href={appUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {new URL(appUrl).host}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </span>
              </li>
            )}
          </ul>
          <section className="grad-next" aria-labelledby="grad-next-heading">
            <h2 id="grad-next-heading">Next: Phase 2, on your computer</h2>
            <p>
              Phase 2 sets up your computer. Then you plan and build a bigger
              project with an AI agent there.
            </p>
            <ol className="grad-steps">
              <li>
                <HarnessPicker choices={choices} onEvent={onFlowEvent} />
              </li>
              <li>
                <p>
                  <strong>Save your progress file.</strong> It remembers what
                  you did here.
                </p>
                {fileText ? (
                  <FinishFileControls fileText={fileText} />
                ) : (
                  <p className="step-why">Preparing your progress file…</p>
                )}
              </li>
              <li>
                <p>
                  <strong>
                    {`On your computer, open ${agentName} and give it the file.`}
                  </strong>{" "}
                  {`Then say: “Help me start Phase 2.” The file tells ${named ? named.label : "your agent"} the rest.`}
                </p>
              </li>
            </ol>
            {fileText && (
              <details className="grad-file">
                <summary>See what is in the file</summary>
                <pre>{fileText}</pre>
              </details>
            )}
          </section>
        </>
      ) : (
        <>
          <h1 ref={headingRef} tabIndex={-1} className="step-title">
            What is left in Phase 1
          </h1>
          <GateProgress done={gate.done} total={gate.total} />
          <div className="finish-remaining-wrap">
            <p className="step-what">
              Phase 1 is done when these steps are done.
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
        <a
          className="text-link step-back"
          href={backHref}
          onClick={(event: MouseEvent<HTMLAnchorElement>): void => {
            if (!isPlainClick(event)) return;
            event.preventDefault();
            onBack();
          }}
        >
          <Icon name="arrow-right" size={16} className="icon-flip" />
          Back
        </a>
        <span />
        <div className="guided-nav-next">
          {nextHref && (
            <a
              className={cn(buttonVariants({ size: "lg" }), "primary-action")}
              href={nextHref}
            >
              {gate.complete ? "Start Phase 2" : "Continue"}
              <Icon name="arrow-right" size={16} />
            </a>
          )}
        </div>
      </div>
    </StepMotionCard>
  );
}
