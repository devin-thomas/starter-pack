import { trackOption } from "./analytics-progress";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  ChangeEvent,
  FormEvent,
  MouseEvent,
  ReactElement,
  ReactNode,
  RefObject,
} from "react";
import { Icon } from "./Icons";
import type { IconName } from "./Icons";
import {
  phaseProgress,
  savedTimeLabel,
  useGuideStore,
  withPhaseProgress,
} from "./guide-state";
import type {
  GuideState,
  GuideStore,
  PhaseProgress,
  StartChoice,
} from "./guide-state";
import { foldEyebrows, splitPhase, stepHolding } from "./guided-steps";
import type {
  GuidedPhaseDefinition,
  GuidedRequirement,
  GuidedStep,
} from "./guided-steps";
import type { PhaseEntry } from "./site-data";
import type { FlowState } from "./flow";
import { nextFlowAfterResume, progressFileByteLimit } from "./resume-progress";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const finishKey: string = "finish";

function stepHash(key: string): string {
  return `#step-${key}`;
}

function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Scroll so the step bar sits at the top, then move focus to the step heading. */
function revealStep(
  container: HTMLElement | null,
  targetId: string | null,
): void {
  if (!container) return;
  const behavior: ScrollBehavior = reducedMotion() ? "auto" : "smooth";
  const target: HTMLElement | null = targetId
    ? document.getElementById(targetId)
    : null;
  if (target && !target.closest(".guided-step:not(.is-active)")) {
    target.scrollIntoView({ behavior, block: "start" });
    return;
  }
  const active: HTMLElement | null = container.querySelector(
    ".guided-step.is-active",
  );
  const heading: HTMLElement | null =
    active?.querySelector("h2") ?? active ?? null;
  const bar: HTMLElement | null = document.querySelector(".guided-stepbar");
  const top: number =
    (bar ?? container).getBoundingClientRect().top + window.scrollY - 8;
  if (window.scrollY > top) window.scrollTo({ top, behavior });
  if (heading) {
    if (!heading.hasAttribute("tabindex"))
      heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
  }
}

type StepBarItem = {
  readonly key: string;
  readonly label: string;
};

type StepBarProps = {
  readonly label: string;
  readonly items: readonly StepBarItem[];
  readonly active: number;
  readonly visited: ReadonlySet<number>;
  readonly onSelect: (index: number) => void;
};

function StepBar({
  label,
  items,
  active,
  visited,
  onSelect,
}: StepBarProps): ReactElement {
  return (
    <nav className="guided-stepbar" aria-label={label}>
      <ol style={{ ["--step-count" as string]: items.length }}>
        {items.map((item: StepBarItem, index: number): ReactElement => {
          const state: string =
            index === active
              ? "is-active"
              : visited.has(index)
                ? "is-done"
                : "";
          return (
            <li key={item.key} className={state}>
              <a
                href={stepHash(item.key)}
                aria-current={index === active ? "step" : undefined}
                onClick={(event: MouseEvent<HTMLAnchorElement>): void => {
                  event.preventDefault();
                  onSelect(index);
                }}
              >
                <span className="guided-step-number" aria-hidden="true">
                  {visited.has(index) && index !== active ? (
                    <Icon name="check" size={15} />
                  ) : (
                    index + 1
                  )}
                </span>
                <span className="guided-step-label">
                  <span className="sr-only">
                    Step {index + 1} of {items.length}:{" "}
                  </span>
                  {item.label}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

type StepNavProps = {
  readonly index: number;
  readonly count: number;
  readonly backLabel?: string;
  readonly continueLabel: string;
  readonly continueDisabled?: boolean;
  readonly hint?: string;
  readonly onBack: () => void;
  readonly onContinue: () => void;
};

function StepNav({
  index,
  count,
  backLabel = "Back",
  continueLabel,
  continueDisabled = false,
  hint,
  onBack,
  onContinue,
}: StepNavProps): ReactElement {
  return (
    <div className="guided-nav">
      <div className="guided-nav-back">
        {index > 0 && (
          <button
            type="button"
            className={cn(
              buttonVariants({ variant: "outline", size: "lg" }),
              "secondary-action",
            )}
            onClick={onBack}
          >
            <Icon name="arrow-right" size={16} className="icon-flip" />
            {backLabel}
          </button>
        )}
      </div>
      <span className="guided-nav-count">
        {index + 1} of {count}
      </span>
      <div className="guided-nav-next">
        {hint && continueDisabled && (
          <span className="guided-nav-hint">{hint}</span>
        )}
        <button
          type="button"
          className={cn(buttonVariants({ size: "lg" }), "primary-action")}
          onClick={onContinue}
          disabled={continueDisabled}
        >
          {continueLabel}
          <Icon name="arrow-right" size={16} />
        </button>
      </div>
    </div>
  );
}

type RequirementChecksProps = {
  readonly requirements: readonly GuidedRequirement[];
  readonly checked: readonly string[];
  readonly onToggle: (id: string, value: boolean) => void;
};

function RequirementChecks({
  requirements,
  checked,
  onToggle,
}: RequirementChecksProps): ReactElement | null {
  if (requirements.length === 0) return null;
  return (
    <fieldset className="guided-checks">
      <legend>Check off what’s done</legend>
      {requirements.map(
        (item: GuidedRequirement): ReactElement => (
          <label key={item.id}>
            <input
              type="checkbox"
              checked={checked.includes(item.id)}
              onChange={(event): void =>
                onToggle(item.id, event.target.checked)
              }
            />
            <span>
              {item.title}
              {item.optional && !/\(extra credit\)|optional/i.test(item.title)
                ? " (optional)"
                : ""}
            </span>
          </label>
        ),
      )}
    </fieldset>
  );
}

type ChecklistRailProps = {
  readonly order: number;
  readonly definition: GuidedPhaseDefinition;
  readonly steps: readonly GuidedStep[];
  readonly progress: PhaseProgress;
  readonly savedAt: string | null;
  readonly loaded: boolean;
  readonly agentFiles: ReactNode;
  readonly onToggle: (id: string, value: boolean) => void;
  readonly onOpenStep: (index: number) => void;
  readonly onReset: () => void;
};

function ChecklistRail({
  order,
  definition,
  steps,
  progress,
  savedAt,
  loaded,
  agentFiles,
  onToggle,
  onOpenStep,
  onReset,
}: ChecklistRailProps): ReactElement {
  const required: readonly GuidedRequirement[] = definition.checklist.filter(
    (item: GuidedRequirement): boolean => !item.optional,
  );
  const optional: readonly GuidedRequirement[] = definition.checklist.filter(
    (item: GuidedRequirement): boolean => item.optional,
  );
  const done: number = required.filter((item: GuidedRequirement): boolean =>
    progress.checked.includes(item.id),
  ).length;
  const time: string | null = loaded ? savedTimeLabel(savedAt) : null;
  function stepFor(id: string): number {
    return steps.findIndex((step: GuidedStep): boolean =>
      step.requirements.includes(id),
    );
  }
  function item(entry: GuidedRequirement): ReactElement {
    const index: number = stepFor(entry.id);
    const step: GuidedStep | undefined = steps[index];
    const isChecked: boolean = progress.checked.includes(entry.id);
    return (
      <li key={entry.id} className={isChecked ? "is-checked" : undefined}>
        <label>
          <input
            type="checkbox"
            checked={isChecked}
            onChange={(event): void => onToggle(entry.id, event.target.checked)}
          />
          <span>{entry.title}</span>
        </label>
        {step && (
          <a
            className="guided-rail-step"
            href={stepHash(step.key)}
            onClick={(event: MouseEvent<HTMLAnchorElement>): void => {
              event.preventDefault();
              onOpenStep(index);
            }}
          >
            Step {index + 1}
          </a>
        )}
      </li>
    );
  }
  return (
    <aside className="context-rail guided-rail" aria-label="Phase checklist">
      <section>
        <h2>Phase {order} checklist</h2>
        <p className="guided-rail-intro">
          Your agent checks these before it marks Phase {order} complete.
        </p>
        <div
          className="guided-meter"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={required.length}
          aria-valuenow={done}
          aria-label={`${done} of ${required.length} required items checked`}
        >
          <span style={{ width: `${(done / required.length) * 100}%` }} />
        </div>
        <p className="guided-meter-label">
          {done} of {required.length} required
        </p>
        <ul className="guided-checklist">{required.map(item)}</ul>
        {optional.length > 0 && (
          <>
            <h3>Optional</h3>
            <ul className="guided-checklist">{optional.map(item)}</ul>
          </>
        )}
      </section>
      <section className="guided-saved">
        <p>
          <Icon name="check" size={17} />
          <span>
            Saved in this browser{time ? ` at ${time}` : ""}. Your agent’s
            progress file is your record.
          </span>
        </p>
        <button type="button" className="guided-reset" onClick={onReset}>
          Clear Phase {order} checks
        </button>
      </section>
      <section>{agentFiles}</section>
    </aside>
  );
}

type FinishProps = {
  readonly order: number;
  readonly definition: GuidedPhaseDefinition;
  readonly steps: readonly GuidedStep[];
  readonly progress: PhaseProgress;
  readonly onOpenStep: (index: number) => void;
};

function Finish({
  order,
  definition,
  steps,
  progress,
  onOpenStep,
}: FinishProps): ReactElement {
  const required: readonly GuidedRequirement[] = definition.checklist.filter(
    (item: GuidedRequirement): boolean => !item.optional,
  );
  const open: readonly GuidedRequirement[] = required.filter(
    (item: GuidedRequirement): boolean => !progress.checked.includes(item.id),
  );
  return (
    <div className="guided-finish">
      {open.length === 0 && (
        <div className="guided-finish-mark" aria-hidden="true">
          <Icon name="check" size={26} />
        </div>
      )}
      <h2 id={`phase-${order}-finish`}>End of Phase {order}</h2>
      <p>
        {open.length === 0
          ? `Everything on the Phase ${order} checklist is checked here. Your agent confirms each item against your progress file before it marks the phase complete.`
          : `Your agent confirms each item against your progress file before it marks Phase ${order} complete. ${open.length === 1 ? "One required item isn’t" : `${open.length} required items aren’t`} checked here yet.`}
      </p>
      <ul className="guided-finish-list">
        {required.map((item: GuidedRequirement): ReactElement => {
          const isChecked: boolean = progress.checked.includes(item.id);
          const index: number = steps.findIndex((step: GuidedStep): boolean =>
            step.requirements.includes(item.id),
          );
          return (
            <li key={item.id} className={isChecked ? "is-checked" : undefined}>
              <span className="guided-finish-state" aria-hidden="true">
                {isChecked && <Icon name="check" size={14} />}
              </span>
              <span>
                {item.title}
                <span className="sr-only">
                  {isChecked ? " (checked)" : " (not checked)"}
                </span>
              </span>
              {!isChecked && steps[index] && (
                <a
                  href={stepHash(steps[index]?.key ?? "")}
                  onClick={(event: MouseEvent<HTMLAnchorElement>): void => {
                    event.preventDefault();
                    onOpenStep(index);
                  }}
                >
                  Open step {index + 1}
                </a>
              )}
            </li>
          );
        })}
      </ul>
      <p className="guided-finish-links">
        <button
          type="button"
          className="text-link"
          onClick={(): void => onOpenStep(0)}
        >
          Review from step 1
        </button>
        <a className="text-link" href="/guide">
          <Icon name="book-open" size={15} />
          Browse the guide
        </a>
      </p>
    </div>
  );
}

type StepContentProps = {
  readonly html: string;
  readonly insertBefore: Readonly<Record<string, ReactNode>>;
};

/** A step's own text, with any extra content placed before chosen headings. */
function StepContent({ html, insertBefore }: StepContentProps): ReactElement {
  const cuts: { readonly at: number; readonly id: string }[] = Object.keys(
    insertBefore,
  )
    .map((id: string): { at: number; id: string } => ({
      at: html.indexOf(`<h2 id="${id}"`),
      id,
    }))
    .filter((cut: { at: number }): boolean => cut.at > 0)
    .sort((a: { at: number }, b: { at: number }): number => a.at - b.at);
  const parts: ReactNode[] = [];
  let from: number = 0;
  for (const cut of cuts) {
    parts.push(
      <article
        key={`text-${from}`}
        className="prose"
        dangerouslySetInnerHTML={{ __html: html.slice(from, cut.at) }}
      />,
      <div key={`insert-${cut.id}`}>{insertBefore[cut.id]}</div>,
    );
    from = cut.at;
  }
  parts.push(
    <article
      key={`text-${from}`}
      className="prose"
      dangerouslySetInnerHTML={{ __html: html.slice(from) }}
    />,
  );
  return <>{parts}</>;
}

type FlowController = {
  readonly active: number;
  readonly enhanced: boolean;
  readonly go: (index: number, options?: { readonly target?: string }) => void;
};

/**
 * Keeps the active step, the address and the saved place in step. The server
 * render shows the first step; after hydration the address or saved place
 * decides. Links to any element id inside a step open that step.
 */
function useFlow(
  keys: readonly string[],
  locate: (id: string) => number,
  saved: string | null,
  loaded: boolean,
  container: RefObject<HTMLDivElement | null>,
  onChange: (index: number) => void,
): FlowController {
  const [active, setActive] = useState<number>(0);
  const [enhanced, setEnhanced] = useState<boolean>(false);
  const pendingTarget: RefObject<string | null | undefined> = useRef<
    string | null | undefined
  >(undefined);

  const resolve: (hash: string) => { index: number; target: string | null } =
    useCallback(
      (hash: string): { index: number; target: string | null } => {
        const id: string = decodeURIComponent(hash.replace(/^#/, ""));
        if (!id) return { index: -1, target: null };
        if (id.startsWith("step-")) {
          const index: number = keys.indexOf(id.slice(5));
          return { index, target: null };
        }
        const index: number = locate(id);
        return { index, target: index >= 0 ? id : null };
      },
      [keys, locate],
    );

  // After the saved place loads, open the step the address or the save names.
  useEffect((): void => {
    if (!loaded || enhanced) return;
    const fromHash: { index: number; target: string | null } = resolve(
      window.location.hash,
    );
    let index: number = fromHash.index;
    if (index < 0 && saved) index = keys.indexOf(saved);
    if (index < 0) index = 0;
    setActive(index);
    setEnhanced(true);
    onChange(index);
    if (fromHash.index >= 0) pendingTarget.current = fromHash.target;
  }, [loaded, enhanced, resolve, saved, keys, onChange]);

  useEffect((): (() => void) => {
    function follow(): void {
      const next: { index: number; target: string | null } = resolve(
        window.location.hash,
      );
      if (next.index < 0) return;
      pendingTarget.current = next.target;
      setActive(next.index);
      onChange(next.index);
    }
    window.addEventListener("hashchange", follow);
    window.addEventListener("popstate", follow);
    return (): void => {
      window.removeEventListener("hashchange", follow);
      window.removeEventListener("popstate", follow);
    };
  }, [resolve, onChange]);

  useEffect((): void => {
    if (pendingTarget.current === undefined) return;
    const target: string | null = pendingTarget.current;
    pendingTarget.current = undefined;
    revealStep(container.current, target);
  }, [active, enhanced, container]);

  const go: (index: number, options?: { readonly target?: string }) => void =
    useCallback(
      (index: number, options?: { readonly target?: string }): void => {
        const key: string | undefined = keys[index];
        if (key === undefined) return;
        const hash: string = stepHash(key);
        if (window.location.hash !== hash)
          window.history.pushState(null, "", hash);
        pendingTarget.current = options?.target ?? null;
        setActive(index);
        onChange(index);
      },
      [keys, onChange],
    );

  return { active, enhanced, go };
}

export type GuidedPhaseProps = {
  readonly phase: PhaseEntry;
  readonly definition: GuidedPhaseDefinition;
  /** Extra content shown before or after a step's own text, by step key. */
  readonly before?: Readonly<Record<string, ReactNode>>;
  readonly after?: Readonly<Record<string, ReactNode>>;
  /** Extra content placed just before a heading inside a step, by heading id. */
  readonly insertBefore?: Readonly<Record<string, ReactNode>>;
  readonly agentFiles: ReactNode;
  /** Where Continue goes from the finish screen. */
  readonly next: { readonly href: string; readonly label: string };
  readonly heading: ReactNode;
};

export function GuidedPhase({
  phase,
  definition,
  heading,
  before = {},
  after = {},
  insertBefore = {},
  agentFiles,
  next,
}: GuidedPhaseProps): ReactElement {
  const steps: readonly GuidedStep[] = useMemo(
    (): GuidedStep[] => splitPhase(foldEyebrows(phase.html), definition),
    [phase.html, definition],
  );
  const keys: readonly string[] = useMemo(
    (): string[] => [
      ...steps.map((step: GuidedStep): string => step.key),
      finishKey,
    ],
    [steps],
  );
  const store: GuideStore = useGuideStore();
  const progress: PhaseProgress = phaseProgress(store.state, phase.order);
  const container: RefObject<HTMLDivElement | null> =
    useRef<HTMLDivElement | null>(null);
  const update: GuideStore["update"] = store.update;
  const order: number = phase.order;

  const locate: (id: string) => number = useCallback(
    (id: string): number =>
      id === `phase-${order}-finish` ? steps.length : stepHolding(steps, id),
    [steps, order],
  );
  const remember: (index: number) => void = useCallback(
    (index: number): void =>
      update(
        (state: GuideState): GuideState =>
          withPhaseProgress(
            state,
            order,
            (current: PhaseProgress): PhaseProgress => ({
              ...current,
              step: keys[index] ?? current.step,
              visited:
                keys[index] === undefined ||
                current.visited.includes(keys[index] ?? "")
                  ? current.visited
                  : [...current.visited, keys[index] ?? ""],
            }),
          ),
      ),
    [update, order, keys],
  );
  const flow: FlowController = useFlow(
    keys,
    locate,
    progress.step,
    store.loaded,
    container,
    remember,
  );

  function toggle(id: string, value: boolean): void {
    update(
      (state: GuideState): GuideState =>
        withPhaseProgress(
          state,
          order,
          (current: PhaseProgress): PhaseProgress => ({
            ...current,
            checked: value
              ? [...new Set([...current.checked, id])]
              : current.checked.filter((item: string): boolean => item !== id),
          }),
        ),
    );
  }

  function reset(): void {
    update(
      (state: GuideState): GuideState =>
        withPhaseProgress(
          state,
          order,
          (current: PhaseProgress): PhaseProgress => ({
            ...current,
            checked: [],
          }),
        ),
    );
  }

  const items: readonly StepBarItem[] = [
    ...steps.map(
      (step: GuidedStep): StepBarItem => ({ key: step.key, label: step.label }),
    ),
    { key: finishKey, label: "Finish" },
  ];
  const visited: ReadonlySet<number> = new Set(
    progress.visited
      .map((key: string): number => keys.indexOf(key))
      .filter((index: number): boolean => index >= 0),
  );
  const requirementsFor: (step: GuidedStep) => GuidedRequirement[] = (
    step: GuidedStep,
  ): GuidedRequirement[] =>
    step.requirements.map(
      (id: string): GuidedRequirement =>
        definition.checklist.find(
          (item: GuidedRequirement): boolean => item.id === id,
        ) ?? { id, title: id, optional: false },
    );

  return (
    <>
      <StepBar
        label={`Phase ${order} steps`}
        items={items}
        active={flow.active}
        visited={visited}
        onSelect={(index: number): void => flow.go(index)}
      />
      <div className="workspace guided-workspace">
        <main id="main" className="workspace-main">
          {heading}
          <div
            ref={container}
            className={`guided-steps${flow.enhanced ? " is-enhanced" : ""}`}
          >
            {steps.map(
              (step: GuidedStep, index: number): ReactElement => (
                <section
                  key={step.key}
                  id={`step-${step.key}`}
                  className={`guided-step${index === flow.active ? " is-active" : ""}`}
                  aria-label={`Step ${index + 1}: ${step.label}`}
                >
                  {before[step.key]}
                  <StepContent html={step.html} insertBefore={insertBefore} />
                  {after[step.key]}
                  <RequirementChecks
                    requirements={requirementsFor(step)}
                    checked={progress.checked}
                    onToggle={toggle}
                  />
                  <StepNav
                    index={index}
                    count={items.length}
                    continueLabel={
                      index === steps.length - 1 ? "Finish" : "Continue"
                    }
                    onBack={(): void => flow.go(index - 1)}
                    onContinue={(): void => flow.go(index + 1)}
                  />
                </section>
              ),
            )}
            <section
              id={stepHash(finishKey).slice(1)}
              className={`guided-step${flow.active === steps.length ? " is-active" : ""}`}
              aria-label={`Step ${items.length}: Finish`}
            >
              <Finish
                order={order}
                definition={definition}
                steps={steps}
                progress={progress}
                onOpenStep={(index: number): void => flow.go(index)}
              />
              <div className="guided-nav">
                <div className="guided-nav-back">
                  <button
                    type="button"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "lg" }),
                      "secondary-action",
                    )}
                    onClick={(): void => flow.go(steps.length - 1)}
                  >
                    <Icon name="arrow-right" size={16} className="icon-flip" />
                    Back
                  </button>
                </div>
                <span className="guided-nav-count">
                  {items.length} of {items.length}
                </span>
                <div className="guided-nav-next">
                  <a
                    className={cn(
                      buttonVariants({ size: "lg" }),
                      "primary-action",
                    )}
                    href={next.href}
                  >
                    {next.label}
                    <Icon name="arrow-right" size={16} />
                  </a>
                </div>
              </div>
            </section>
          </div>
        </main>
        <ChecklistRail
          order={order}
          definition={definition}
          steps={steps}
          progress={progress}
          savedAt={store.state.savedAt}
          loaded={store.loaded}
          agentFiles={agentFiles}
          onToggle={toggle}
          onOpenStep={(index: number): void => flow.go(index)}
          onReset={reset}
        />
      </div>
    </>
  );
}

export type GuidedStartProps = {
  readonly firstStepHref: string;
  readonly phases: ReactNode;
  readonly rail: ReactNode;
  readonly saved: FlowState;
  readonly ready: boolean;
  readonly onResume: (state: FlowState) => void;
};

function ResumeProgress({
  firstStepHref,
  saved,
  ready,
  onResume,
}: {
  readonly firstStepHref: string;
  readonly saved: FlowState;
  readonly ready: boolean;
  readonly onResume: (state: FlowState) => void;
}): ReactElement {
  const [open, setOpen] = useState<boolean>(false);
  const [paste, setPaste] = useState<string>("");
  const [reason, setReason] = useState<string | null>(null);
  const savedRef = useRef<FlowState>(saved);
  const request = useRef<number>(0);
  const fileRef = useRef<HTMLInputElement>(null);
  savedRef.current = saved;

  useEffect((): void => {
    if (window.location.hash === "#already-started") setOpen(true);
  }, []);

  useEffect((): void => {
    if (!open) return;
    document.getElementById("already-started")?.scrollIntoView({
      block: "nearest",
    });
    fileRef.current?.focus();
  }, [open]);

  function applyText(raw: string): void {
    if (!ready) return;
    try {
      const outcome = nextFlowAfterResume(savedRef.current, raw);
      if (outcome.reason) {
        setReason(outcome.reason);
        return;
      }
      setReason(null);
      onResume(outcome.state);
    } catch {
      setReason(
        "This progress file could not be checked. Your saved checks were left unchanged.",
      );
    }
  }

  async function loadFile(file: File): Promise<void> {
    const id = request.current + 1;
    request.current = id;
    if (file.size > progressFileByteLimit) {
      setReason(
        "This progress file is too large. Ask your agent to keep screenshots and large artifacts outside the JSON. Your saved checks were left unchanged.",
      );
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      if (request.current === id)
        setReason(
          "This progress file could not be read. Your saved checks were left unchanged.",
        );
      return;
    }
    if (request.current !== id) return;
    applyText(text);
  }

  return (
    <>
      <div className="home-start-actions">
        <a
          className={cn(buttonVariants({ size: "lg" }), "primary-action")}
          href={firstStepHref}
          onClick={(): void => trackOption("start_path", "get_started")}
        >
          Get Started
          <Icon name="arrow-right" size={16} />
        </a>
        <a
          className="text-link guided-browse"
          href="/guide"
          onClick={(): void => trackOption("start_path", "browse_guide")}
        >
          <Icon name="book-open" size={16} />
          Browse the guide
        </a>
        <a
          className="text-link guided-browse"
          href="#already-started"
          aria-expanded={open}
          onClick={(): void => {
            setOpen(true);
            trackOption("start_path", "already_started");
          }}
        >
          <Icon name="file-json" size={16} />
          Already started?
        </a>
      </div>
      <div hidden={!open}>
        <form
          id="already-started"
          className="resume-progress"
          aria-labelledby="already-started-title"
          onSubmit={(event: FormEvent<HTMLFormElement>): void => {
            event.preventDefault();
            applyText(paste);
          }}
        >
          <h2 id="already-started-title">Already started?</h2>
          <p>
            Choose a Phase 1 progress file, or paste it, to restore your checks
            and open the next step.
          </p>
          <label>
            Choose a progress file
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              disabled={!ready}
              onChange={(event: ChangeEvent<HTMLInputElement>): void => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void loadFile(file);
              }}
            />
          </label>
          <label>
            Or paste the progress file
            <textarea
              value={paste}
              rows={8}
              spellCheck={false}
              disabled={!ready}
              onChange={(event: ChangeEvent<HTMLTextAreaElement>): void =>
                setPaste(event.target.value)
              }
            />
          </label>
          <button
            className={cn(
              buttonVariants({ variant: "outline", size: "lg" }),
              "secondary-action",
            )}
            type="submit"
            disabled={!ready}
          >
            Load pasted progress
          </button>
          {reason ? (
            <p className="resume-progress-reason" role="alert">
              {reason}
            </p>
          ) : null}
        </form>
      </div>
    </>
  );
}

export function GuidedStart({
  firstStepHref,
  phases,
  rail,
  saved,
  ready,
  onResume,
}: GuidedStartProps): ReactElement {
  return (
    <div className="workspace guided-workspace">
      <main id="main" className="workspace-main">
        <div className="page-heading">
          <h1>Starter Pack</h1>
          <p>
            A practical pack for making things with an AI agent, from your first
            working idea to a project you can put online.
          </p>
        </div>
        <ResumeProgress
          firstStepHref={firstStepHref}
          saved={saved}
          ready={ready}
          onResume={onResume}
        />
        <div id="starter-pack-phases">{phases}</div>
      </main>
      {rail}
    </div>
  );
}
