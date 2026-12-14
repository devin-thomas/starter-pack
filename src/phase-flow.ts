// Phases 2 and 3 as guided steps, the way Phase 1 works: one page per step,
// one question at a time, brand marks, checks that complete requirements, and
// Starter Bot beside every step. The step bodies are typed blocks built from
// the learner's answers, so every combination of answers can be rendered and
// checked by tests (scripts/design-rules.test.ts). Pure: no React, no browser.

import {
  harnessIds,
  harnesses,
  harnessOptions,
  namedHarness,
  phase2Harness,
  progressChangeLine,
  type BrandId,
  type Check,
  type FlowState,
  type HarnessId,
  type ProgressChange,
} from "./flow";
import type { IconName } from "./Icons";

export type PhaseNumber = 2 | 3;

/** One answer a learner can pick. Every option shows a brand mark or an icon. */
export type Option = {
  readonly id: string;
  readonly label: string;
  /** One short line under the label. */
  readonly detail?: string;
  readonly mark?: BrandId;
  readonly icon?: IconName;
  readonly recommended?: true;
};

/** A link a block shows, with the brand it opens. */
export type BlockLink = {
  readonly label: string;
  readonly url: string;
  readonly mark?: BrandId;
};

/** One numbered thing to do. */
export type Action = {
  readonly text: string;
  /** A terminal command or exact words to type, shown with a Copy button. */
  readonly command?: string;
  readonly link?: BlockLink;
};

export type Block =
  /** One question, answered with one option. */
  | { readonly kind: "question"; readonly id: QuestionId }
  /** Numbered things to do, in order. */
  | {
      readonly kind: "actions";
      readonly title: string;
      readonly marks?: readonly BrandId[];
      /** The vendor page these steps come from. */
      readonly source?: BlockLink;
      readonly items: readonly Action[];
    }
  /** Words to give the agent, with a Copy button and the agent's logo. */
  | {
      readonly kind: "say";
      readonly to: string;
      readonly text: string;
      readonly mark?: BrandId;
    }
  /** A short note. */
  | {
      readonly kind: "note";
      readonly text: string;
      readonly link?: BlockLink;
      readonly tone?: "done" | "info";
    }
  /** The tools a step installs or uses, as marks with names. */
  | {
      readonly kind: "tools";
      readonly title: string;
      readonly items: readonly {
        readonly mark: BrandId;
        readonly label: string;
        readonly what: string;
      }[];
    }
  /** A one-sentence answer in the learner's words. */
  | {
      readonly kind: "text";
      readonly id: TextId;
      readonly label: string;
      readonly placeholder: string;
    }
  /** A live link, with permission to share it. */
  | {
      readonly kind: "link";
      readonly id: LinkId;
      readonly label: string;
      /** Permission to share; absent for a private link nobody else can open. */
      readonly share?: string;
    }
  /** Example projects, each with a link. */
  | {
      readonly kind: "examples";
      readonly title: string;
      readonly items: readonly {
        readonly label: string;
        readonly what: string;
        readonly url: string;
        /** How the project moved through the phases. */
        readonly story?: string;
        readonly icon?: IconName;
      }[];
    };

/** What a step's body is built from. */
export type PhaseContext = {
  /** Choices from Phase 1, when this browser has them. */
  readonly phase1: FlowState["choices"];
  readonly answers: Readonly<Partial<Record<QuestionId, string>>>;
  readonly texts: Readonly<Partial<Record<TextId, string>>>;
  readonly checked: readonly string[];
};

export type PhaseStep = {
  readonly phase: PhaseNumber;
  /** Used in the address: /phase-2/<key>. Unique across all phases. */
  readonly key: string;
  readonly title: string;
  /** The one question or task of the page, at most 140 characters. */
  readonly what: string;
  /** Why it matters, at most 140 characters. */
  readonly why: string;
  /** Marks shown when no answer changes them; never empty. */
  readonly marks: readonly BrandId[];
  /** Every check the step can show. */
  readonly checks: readonly Check[];
  /** Heading id in the classic guide for this phase. */
  readonly guideAnchor: string;
  /** Up to three questions to ask Starter Bot. */
  readonly suggestions: readonly string[];
  readonly optional?: true;
  /** The page below the title, for these answers. */
  readonly body: (context: PhaseContext) => readonly Block[];
  /** Marks for these answers; defaults to `marks`. */
  readonly marksFor?: (context: PhaseContext) => readonly BrandId[];
  /** Checks shown for these answers; defaults to all of them. */
  readonly checksFor?: (context: PhaseContext) => readonly Check[];
};

// ---------------------------------------------------------------------------
// Questions

export const questionIds = [
  "agent",
  "computer",
  "phone",
  "progress-file",
  "project-start",
  "project-kind",
  "build-works",
  "host",
  "p3-project",
  "p3-level",
  "p3-lane",
  "p3-release",
] as const;
export type QuestionId = (typeof questionIds)[number];

export const textIds = ["project-idea", "p3-goal"] as const;
export type TextId = (typeof textIds)[number];

export const linkIds = ["project-url", "p3-url"] as const;
export type LinkId = (typeof linkIds)[number];

export type Question = {
  readonly id: QuestionId;
  /** The question, as the page asks it. */
  readonly text: string;
  readonly options: (context: PhaseContext) => readonly Option[];
};

const computerOptions: readonly Option[] = [
  { id: "windows", label: "Windows", detail: "Windows 11", mark: "windows" },
  { id: "macos", label: "Mac", detail: "macOS", mark: "apple" },
  {
    id: "linux",
    label: "Linux",
    detail: "Works, with fewer checks",
    mark: "linux",
  },
];

const phoneOptions: readonly Option[] = [
  { id: "iphone", label: "iPhone", mark: "apple" },
  { id: "android", label: "Android", mark: "android" },
];

/** The agent the learner uses on the computer: their answer, else Phase 1's. */
export function phaseAgent(context: PhaseContext): HarnessId | undefined {
  const answer: string | undefined = context.answers.agent;
  const picked: HarnessId | undefined = harnessIds.find(
    (id: HarnessId): boolean => id === answer,
  );
  return picked ?? phase2Harness(context.phase1);
}

export const questions: Readonly<Record<QuestionId, Question>> = {
  agent: {
    id: "agent",
    text: "Which agent will you use on your computer?",
    options: (context: PhaseContext): readonly Option[] => {
      const suggested: HarnessId | undefined = phase2Harness(context.phase1);
      return harnessOptions(context.phase1).map((id: HarnessId): Option => {
        const named = namedHarness(id);
        if (!named)
          return {
            id,
            label: harnesses.other.label,
            detail: harnessDetail.other,
            icon: "blocks",
          };
        return {
          id,
          label: named.label,
          detail: harnessDetail[id],
          mark: named.mark,
          ...(id === suggested ? { recommended: true as const } : {}),
        };
      });
    },
  },
  computer: {
    id: "computer",
    text: "What kind of computer do you have?",
    options: (): readonly Option[] => computerOptions,
  },
  phone: {
    id: "phone",
    text: "What kind of phone do you have?",
    options: (): readonly Option[] => phoneOptions,
  },
  "progress-file": {
    id: "progress-file",
    text: "Do you have your progress file from Phase 1?",
    options: (): readonly Option[] => [
      { id: "file", label: "Yes, I saved the file", icon: "download" },
      { id: "text", label: "I copied it as text", icon: "clipboard" },
      { id: "none", label: "No, I do not have it", icon: "info" },
    ],
  },
  "project-start": {
    id: "project-start",
    text: "Do you already have an idea for your project?",
    options: (): readonly Option[] => [
      {
        id: "own",
        label: "Yes, I have an idea",
        detail: "Your agent helps you shape and build it",
        icon: "lightbulb",
      },
      {
        id: "ideas",
        label: "Give me some ideas",
        detail: "Pick a kind of project to start from",
        icon: "compass",
      },
      {
        id: "phase-1-app",
        label: "Grow my Phase 1 app",
        detail: "Make the app you already have bigger",
        icon: "rocket",
      },
    ],
  },
  "project-kind": {
    id: "project-kind",
    text: "Which kind of project sounds good?",
    options: (): readonly Option[] => [
      {
        id: "creative",
        label: "A tool for something you make",
        detail: "Music, art, videos or writing",
        icon: "music",
      },
      {
        id: "generator",
        label: "A generator",
        detail: "Picks or makes something for you",
        icon: "sprout",
      },
      {
        id: "tracker",
        label: "A tracker",
        detail: "Keeps a record, like practice or reading",
        icon: "list-checks",
      },
      {
        id: "collection",
        label: "A collection",
        detail: "Things you own or love, easy to search",
        icon: "database",
      },
      {
        id: "something-else",
        label: "Something else",
        detail: "Say it in your own words",
        icon: "lightbulb",
      },
    ],
  },
  "build-works": {
    id: "build-works",
    text: "Does the main thing work?",
    options: (): readonly Option[] => [
      { id: "yes", label: "Yes, it works", icon: "check" },
      { id: "not-yet", label: "Not yet", icon: "info" },
    ],
  },
  host: {
    id: "host",
    text: "Where should your project run?",
    options: (): readonly Option[] => [
      {
        id: "cloudflare",
        label: "Cloudflare",
        detail: "The Starter Pack default",
        mark: "cloudflare",
        recommended: true,
      },
      {
        id: "vercel",
        label: "Vercel",
        detail: "Also free for personal projects",
        mark: "vercel",
      },
      {
        id: "tailscale",
        label: "Tailscale (Internal)",
        detail: "Private: stays on your computer, only you can open it",
        mark: "tailscale",
      },
    ],
  },
  "p3-project": {
    id: "p3-project",
    text: "Which project will you work on?",
    options: (): readonly Option[] => [
      {
        id: "phase-2",
        label: "My Phase 2 project",
        detail: "Let agents use what you made",
        icon: "rocket",
        recommended: true,
      },
      {
        id: "existing",
        label: "Another project I have",
        detail: "Any project you can change and test",
        icon: "folder-git-2",
      },
      {
        id: "new",
        label: "A new project",
        detail: "Built for agents from the start",
        icon: "sprout",
      },
    ],
  },
  "p3-level": {
    id: "p3-level",
    text: "What should an agent be able to do with your project?",
    options: (): readonly Option[] => [
      {
        id: "discoverable",
        label: "Find and read it",
        detail: "Level 1: a website agents can read",
        icon: "compass",
      },
      {
        id: "operable",
        label: "Run actions & commands",
        detail: "Level 2: a command or a web API",
        icon: "terminal",
        recommended: true,
      },
      {
        id: "connected",
        label: "Use it from your assistant",
        detail: "Level 3: an MCP server",
        mark: "mcp",
      },
      {
        id: "native",
        label: "All of these, from one contract",
        detail: "Level 4: Uppercut Agent Native",
        mark: "starter-pack",
      },
    ],
  },
  "p3-lane": {
    id: "p3-lane",
    text: "Does your project run on a computer or on the web?",
    options: (): readonly Option[] => [
      {
        id: "cli",
        label: "On a computer",
        detail: "Give it a command",
        icon: "terminal",
      },
      {
        id: "api",
        label: "On the web",
        detail: "Give it a web API",
        icon: "route",
      },
    ],
  },
  "p3-release": {
    id: "p3-release",
    text: "Do you want other people to install it?",
    options: (): readonly Option[] => [
      { id: "yes", label: "Yes, show me how", icon: "rocket" },
      { id: "no", label: "Not now", icon: "info" },
      { id: "done", label: "It is already released", icon: "check" },
    ],
  },
};

const harnessDetail: Readonly<Record<HarnessId, string>> = {
  "claude-code": "Claude Pro · works in your project’s files",
  "grok-bot": "X Premium · has its own cloud computer",
  "grok-build": "X Premium · formerly Cursor",
  antigravity: "Google AI Pro · app, editor and command line",
  codex: "ChatGPT Plus · in the ChatGPT desktop app",
  other: "Your own app",
};

/** Every option id a question can ever offer, for parsing saved answers. */
export function knownOptionIds(id: QuestionId): ReadonlySet<string> {
  if (id === "agent") return new Set<string>(harnessIds);
  const empty: PhaseContext = {
    phase1: {},
    answers: {},
    texts: {},
    checked: [],
  };
  return new Set(
    questions[id].options(empty).map((option: Option): string => option.id),
  );
}

// ---------------------------------------------------------------------------
// State

export const phaseStorageKey = "starter-pack-phases";
export const textLimit = 160;

export type PhasesState = {
  readonly version: 1;
  /** The page each phase was last on. */
  readonly at: Readonly<Partial<Record<PhaseNumber, string>>>;
  readonly checked: readonly string[];
  readonly answers: Readonly<Partial<Record<QuestionId, string>>>;
  readonly texts: Readonly<Partial<Record<TextId, string>>>;
  readonly links: Readonly<
    Partial<Record<LinkId, { readonly url: string; readonly share: boolean }>>
  >;
  readonly history: readonly ProgressChange[];
};

export type PhaseEvent =
  | {
      readonly type: "check" | "uncheck";
      readonly check: string;
      readonly by: "learner" | "agent";
    }
  | { readonly type: "undo"; readonly change: string }
  | {
      readonly type: "visit";
      readonly phase: PhaseNumber;
      readonly at: string;
    }
  | {
      readonly type: "answer";
      readonly question: QuestionId;
      readonly value: string;
    }
  | { readonly type: "text"; readonly id: TextId; readonly value: string }
  | {
      readonly type: "link";
      readonly id: LinkId;
      readonly url: string;
      readonly share: boolean;
    };

export function initialPhasesState(): PhasesState {
  return {
    version: 1,
    at: {},
    checked: [],
    answers: {},
    texts: {},
    links: {},
    history: [],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A live link: http or https, no credentials, at most 2000 characters. */
export function liveLink(value: string): string | undefined {
  const text: string = value.trim();
  if (!text || text.length > 2000) return undefined;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return undefined;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
  if (url.username || url.password || !url.hostname.includes("."))
    return undefined;
  return url.href;
}

/** Parse saved state. Unknown checks, answers and places are dropped. */
export function parsePhasesState(
  raw: string | null,
  steps: readonly PhaseStep[],
): PhasesState {
  if (!raw) return initialPhasesState();
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return initialPhasesState();
  }
  if (!isRecord(parsed) || parsed["version"] !== 1) return initialPhasesState();
  const checkIds = new Set(
    steps.flatMap((step) => step.checks.map((check) => check.id)),
  );
  const at: Partial<Record<PhaseNumber, string>> = {};
  if (isRecord(parsed["at"]))
    for (const phase of [2, 3] as const) {
      const value: unknown = parsed["at"][String(phase)];
      if (
        typeof value === "string" &&
        (value === "finish" ||
          steps.some((step) => step.phase === phase && step.key === value))
      )
        at[phase] = value;
    }
  const checked: string[] = Array.isArray(parsed["checked"])
    ? parsed["checked"].filter(
        (id): id is string => typeof id === "string" && checkIds.has(id),
      )
    : [];
  const answers: Partial<Record<QuestionId, string>> = {};
  if (isRecord(parsed["answers"]))
    for (const id of questionIds) {
      const value: unknown = parsed["answers"][id];
      if (typeof value === "string" && knownOptionIds(id).has(value))
        answers[id] = value;
    }
  const texts: Partial<Record<TextId, string>> = {};
  if (isRecord(parsed["texts"]))
    for (const id of textIds) {
      const value: unknown = parsed["texts"][id];
      if (typeof value === "string" && value.length <= textLimit)
        texts[id] = value;
    }
  const links: Partial<Record<LinkId, { url: string; share: boolean }>> = {};
  if (isRecord(parsed["links"]))
    for (const id of linkIds) {
      const value: unknown = parsed["links"][id];
      if (!isRecord(value) || typeof value["url"] !== "string") continue;
      const url: string | undefined = liveLink(value["url"]);
      if (url) links[id] = { url, share: value["share"] === true };
    }
  const history: ProgressChange[] = Array.isArray(parsed["history"])
    ? parsed["history"].filter(
        (entry): entry is ProgressChange =>
          isRecord(entry) &&
          typeof entry["id"] === "string" &&
          typeof entry["check"] === "string" &&
          checkIds.has(entry["check"]) &&
          typeof entry["done"] === "boolean" &&
          (entry["by"] === "learner" || entry["by"] === "agent"),
      )
    : [];
  return { version: 1, at, checked, answers, texts, links, history };
}

function nextChangeId(history: readonly ProgressChange[]): string {
  let max = 0;
  for (const entry of history) {
    const match = /^change-(\d+)$/.exec(entry.id);
    if (match !== null) max = Math.max(max, Number(match[1]));
  }
  return `change-${max + 1}`;
}

function checkedFromHistory(history: readonly ProgressChange[]): string[] {
  const checked: string[] = [];
  for (const entry of history) {
    const at: number = checked.indexOf(entry.check);
    if (entry.done && at < 0) checked.push(entry.check);
    if (!entry.done && at >= 0) checked.splice(at, 1);
  }
  return checked;
}

/** Checks a question's answer completes: "Yes, it works" is the build check. */
const answerChecks: Readonly<
  Partial<Record<QuestionId, { readonly yes: string; readonly check: string }>>
> = {
  "build-works": { yes: "yes", check: "p2-build-works" },
};

export function applyPhaseEvent(
  state: PhasesState,
  event: PhaseEvent,
  steps: readonly PhaseStep[],
): PhasesState {
  switch (event.type) {
    case "visit":
      return state.at[event.phase] === event.at
        ? state
        : { ...state, at: { ...state.at, [event.phase]: event.at } };
    case "check":
    case "uncheck": {
      if (
        !steps.some((step) =>
          step.checks.some((check) => check.id === event.check),
        )
      )
        throw new RangeError(`Unknown check: ${event.check}`);
      const done: boolean = event.type === "check";
      if (state.checked.includes(event.check) === done) return state;
      const change: ProgressChange = {
        id: nextChangeId(state.history),
        check: event.check,
        done,
        by: event.by,
      };
      const history = [...state.history, change];
      return { ...state, checked: checkedFromHistory(history), history };
    }
    case "undo": {
      if (!state.history.some((entry) => entry.id === event.change))
        return state;
      const history = state.history.filter(
        (entry) => entry.id !== event.change,
      );
      return { ...state, checked: checkedFromHistory(history), history };
    }
    case "answer": {
      if (!knownOptionIds(event.question).has(event.value))
        throw new RangeError(
          `Unknown answer: ${event.question}=${event.value}`,
        );
      const answered: PhasesState = {
        ...state,
        answers: { ...state.answers, [event.question]: event.value },
      };
      const linked = answerChecks[event.question];
      if (linked === undefined) return answered;
      return applyPhaseEvent(
        answered,
        {
          type: event.value === linked.yes ? "check" : "uncheck",
          check: linked.check,
          by: "learner",
        },
        steps,
      );
    }
    case "text": {
      const value: string = event.value.slice(0, textLimit);
      const { [event.id]: _old, ...rest } = state.texts;
      return {
        ...state,
        texts: value.trim() ? { ...rest, [event.id]: value } : rest,
      };
    }
    case "link": {
      const url: string | undefined = liveLink(event.url);
      if (url === undefined) throw new RangeError("Not a web link");
      return {
        ...state,
        links: { ...state.links, [event.id]: { url, share: event.share } },
      };
    }
  }
}

/** The latest agent change to a check on this step that nothing replaced. */
export function latestPhaseAgentChange(
  step: PhaseStep,
  history: readonly ProgressChange[],
): ProgressChange | undefined {
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const change = history[index];
    if (change === undefined || change.by !== "agent") continue;
    if (!step.checks.some((check) => check.id === change.check)) continue;
    if (history.slice(index + 1).some((entry) => entry.check === change.check))
      continue;
    return change;
  }
  return undefined;
}

export { progressChangeLine };

// ---------------------------------------------------------------------------
// Places, progress and gates

export function phasePath(phase: PhaseNumber, key: string): string {
  return `/phase-${phase}/${key}`;
}

export function phaseFinishPath(phase: PhaseNumber): string {
  return `/phase-${phase}/finish`;
}

export function stepsOf(
  phase: PhaseNumber,
  steps: readonly PhaseStep[],
): readonly PhaseStep[] {
  return steps.filter((step) => step.phase === phase);
}

/** Checks the page shows for these answers. */
export function visibleChecks(
  step: PhaseStep,
  context: PhaseContext,
): readonly Check[] {
  return step.checksFor ? step.checksFor(context) : step.checks;
}

export function stepMarksFor(
  step: PhaseStep,
  context: PhaseContext,
): readonly BrandId[] {
  const marks: readonly BrandId[] = step.marksFor
    ? step.marksFor(context)
    : step.marks;
  return marks.length > 0 ? marks : step.marks;
}

/** The gate each phase must meet, from content/workbench-steps.json. */
export const phaseGates: Readonly<
  Record<
    PhaseNumber,
    {
      readonly all: readonly string[];
      readonly any: readonly (readonly string[])[];
    }
  >
> = {
  2: {
    all: [
      "computer-setup",
      "private-progress-repository",
      "phase-2-remote-baseline",
      "quick-build",
      "live-deployment",
      "final-progress-save",
    ],
    any: [],
  },
  3: {
    all: ["phase-3-project"],
    any: [["agent-cli", "agent-api", "agent-mcp", "agent-native-package"]],
  },
};

/** Requirements every check for which is checked. */
export function phaseRequirementsDone(
  checked: readonly string[],
  steps: readonly PhaseStep[],
): ReadonlySet<string> {
  const checks: readonly Check[] = steps.flatMap((step) => step.checks);
  const done = new Set<string>();
  for (const requirement of new Set(checks.map((check) => check.requirement)))
    if (
      checks
        .filter((check) => check.requirement === requirement)
        .every((check) => checked.includes(check.id))
    )
      done.add(requirement);
  // Parent requirements that the registry builds from children.
  const remote: readonly string[] = [
    "tailscale-network",
    "phone-to-computer-file",
    "computer-to-phone-file",
    "verified-phone-connection",
  ];
  if (remote.every((id) => done.has(id))) done.add("phase-2-remote-baseline");
  return done;
}

export type PhaseGate = {
  readonly done: number;
  readonly total: number;
  readonly complete: boolean;
};

export function phaseGate(
  phase: PhaseNumber,
  checked: readonly string[],
  steps: readonly PhaseStep[],
): PhaseGate {
  const done: ReadonlySet<string> = phaseRequirementsDone(checked, steps);
  const gate = phaseGates[phase];
  const total: number = gate.all.length + gate.any.length;
  const count: number =
    gate.all.filter((id) => done.has(id)).length +
    gate.any.filter((group) => group.some((id) => done.has(id))).length;
  return { done: count, total, complete: count === total };
}

/** Required steps of a phase that still have work, in order. */
export function phaseRemaining(
  phase: PhaseNumber,
  context: PhaseContext,
  steps: readonly PhaseStep[],
): readonly {
  readonly key: string;
  readonly title: string;
  readonly href: string;
  readonly left: readonly string[];
}[] {
  return stepsOf(phase, steps).flatMap((step) => {
    if (step.optional) return [];
    const left: string[] = visibleChecks(step, context)
      .filter((check) => !context.checked.includes(check.id))
      .map((check) => check.label);
    if (left.length === 0) return [];
    return [
      {
        key: step.key,
        title: step.title,
        href: phasePath(phase, step.key),
        left,
      },
    ];
  });
}

export function phaseStepProgress(
  step: PhaseStep,
  context: PhaseContext,
  steps: readonly PhaseStep[],
): { readonly label: string; readonly value: number; readonly max: number } {
  const list: readonly PhaseStep[] = stepsOf(step.phase, steps);
  const index: number = list.findIndex((entry) => entry.key === step.key);
  const done = (entry: PhaseStep): boolean => {
    const checks: readonly Check[] = visibleChecks(entry, context);
    return (
      checks.length > 0 &&
      checks.every((check) => context.checked.includes(check.id))
    );
  };
  const value: number = Math.max(
    list.filter(done).length,
    index + (done(step) ? 1 : 0),
  );
  return {
    label: `Step ${index + 1} of ${list.length}`,
    value: Math.min(list.length, value),
    max: list.length,
  };
}

/**
 * A short summary for Starter Bot's progress line (at most 600 characters):
 * the phase, the agent, the checks done and the learner's own sentences. The
 * page itself goes to the server as answers and is rebuilt there.
 */
export function phaseAskSummary(
  step: PhaseStep,
  context: PhaseContext,
): string {
  const parts: string[] = [`Phase ${step.phase}.`];
  const agent: HarnessId | undefined = phaseAgent(context);
  if (agent) parts.push(`Agent: ${harnesses[agent].label}.`);
  parts.push(
    context.checked.length === 0
      ? "No checks done yet."
      : `Checks done: ${context.checked.join(", ")}.`,
  );
  for (const [key, value] of Object.entries(context.texts))
    parts.push(`${key}: “${value}”.`);
  const text: string = parts.join(" ");
  return text.length > 600 ? text.slice(0, 600) : text;
}

/** The answers sent with a chat request, with the agent resolved. */
export function phaseAskAnswers(
  context: PhaseContext,
): Readonly<Record<string, string>> {
  const agent: HarnessId | undefined = phaseAgent(context);
  return { ...context.answers, ...(agent ? { agent } : {}) };
}

/** A link as plain text, with site paths made absolute for agents. */
function linkText(link: BlockLink): string {
  const url: string = link.url.startsWith("/")
    ? `https://starter.uppercut-labs.com${link.url}`
    : link.url;
  return `${link.label} (${url})`;
}

/**
 * The page as plain text for these answers: what Starter Bot repeats when the
 * learner asks, and what the tests read to check the words.
 */
export function phasePageText(step: PhaseStep, context: PhaseContext): string {
  const lines: string[] = [];
  for (const block of step.body(context)) {
    switch (block.kind) {
      case "question": {
        const question: Question = questions[block.id];
        const answer: string | undefined = context.answers[block.id];
        const options: string = question
          .options(context)
          .map((option: Option): string =>
            option.id === answer ? `[${option.label}]` : option.label,
          )
          .join(" / ");
        lines.push(`${question.text} ${options}`);
        break;
      }
      case "actions":
        lines.push(
          block.source
            ? `${block.title} (from ${linkText(block.source)}):`
            : `${block.title}:`,
        );
        block.items.forEach((item: Action, index: number): void => {
          const parts: string[] = [`${index + 1}. ${item.text}`];
          if (item.command) parts.push(item.command);
          if (item.link) parts.push(linkText(item.link));
          lines.push(parts.join(" "));
        });
        break;
      case "say":
        lines.push(`${block.to}: “${block.text}”`);
        break;
      case "note":
        lines.push(
          block.link ? `${block.text} ${linkText(block.link)}` : block.text,
        );
        break;
      case "tools":
        lines.push(
          `${block.title}: ${block.items.map((item) => `${item.label} (${item.what})`).join("; ")}`,
        );
        break;
      case "text":
        lines.push(
          `${block.label} ${context.texts[block.id] ? `“${context.texts[block.id]}”` : "(not answered)"}`,
        );
        break;
      case "link":
        lines.push(block.label);
        break;
      case "examples":
        lines.push(
          `${block.title}: ${block.items.map((item) => `${item.label}, ${item.what}${item.story ? ` ${item.story}` : ""} ${item.url}`).join("; ")}`,
        );
        break;
    }
  }
  return lines.join("\n");
}
