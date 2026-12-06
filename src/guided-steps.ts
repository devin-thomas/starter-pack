// The guided flow splits each phase page into steps at chosen top-level
// headings. Step content is the phase's own HTML, so the guided pages and the
// Markdown and JSON copies for agents always carry the same text.

export type GuidedRequirement = {
  /** A requirement id from content/workbench-steps.json. */
  readonly id: string;
  readonly title: string;
  readonly optional: boolean;
};

export type GuidedStepDefinition = {
  /** Stable key used in the address, as #step-<key>. */
  readonly key: string;
  /** Short name for the step bar. */
  readonly label: string;
  /** The id of the h2 where this step starts. The first step starts at the top. */
  readonly startsAt: string | null;
  /** Requirements this step completes, shown as checks at the end of the step. */
  readonly requirements: readonly string[];
};

export type GuidedPhaseDefinition = {
  readonly order: 1 | 2 | 3;
  readonly steps: readonly GuidedStepDefinition[];
  readonly checklist: readonly GuidedRequirement[];
};

export type GuidedStep = GuidedStepDefinition & {
  readonly html: string;
  /** Every element id inside the step, for opening the step that holds a link target. */
  readonly ids: readonly string[];
};

export const guidedPhases: readonly GuidedPhaseDefinition[] = [
  {
    order: 1,
    steps: [
      {
        key: "agent",
        label: "Your agent",
        startsAt: null,
        requirements: [],
      },
      {
        key: "accounts",
        label: "Apps and accounts",
        startsAt: "prepare-your-apps-and-accounts",
        requirements: [
          "primary-ai-phone-app",
          "github-mobile",
          "core-accounts",
        ],
      },
      {
        key: "first-app",
        label: "Your first app",
        startsAt: "make-one-app-that-does-something",
        requirements: [],
      },
      {
        key: "try-it",
        label: "Try it",
        startsAt: "try-the-main-action",
        requirements: ["instant-build"],
      },
      {
        key: "choices",
        label: "Your choices",
        startsAt: "choose-what-happens-to-this-first-build",
        requirements: [],
      },
      {
        key: "extra-credit",
        label: "Extra credit",
        startsAt: "extra-credit-put-your-app-online",
        requirements: ["phase-1-deployment-extra-credit"],
      },
      {
        key: "save",
        label: "Save your place",
        startsAt: "save-your-place",
        requirements: [],
      },
    ],
    checklist: [
      {
        id: "primary-ai-phone-app",
        title: "Your AI phone app",
        optional: false,
      },
      { id: "github-mobile", title: "GitHub on your phone", optional: false },
      {
        id: "core-accounts",
        title: "Your development accounts",
        optional: false,
      },
      {
        id: "instant-build",
        title: "Make one app that works",
        optional: false,
      },
      {
        id: "phase-1-deployment-extra-credit",
        title: "Publish your instant build (extra credit)",
        optional: true,
      },
    ],
  },
  {
    order: 2,
    steps: [
      {
        key: "bring-progress",
        label: "Your progress",
        startsAt: null,
        requirements: [],
      },
      {
        key: "computer",
        label: "Computer Setup",
        startsAt: "complete-computer-setup",
        requirements: ["computer-setup", "progress-workbench"],
      },
      {
        key: "repository",
        label: "Private repository",
        startsAt: "save-progress-to-your-private-repository",
        requirements: ["private-progress-repository"],
      },
      {
        key: "connect",
        label: "Phone and computer",
        startsAt: "connect-and-exchange-a-file",
        requirements: ["phase-2-remote-baseline"],
      },
      {
        key: "project",
        label: "Your project",
        startsAt: "design-and-create-your-project",
        requirements: [],
      },
      {
        key: "plan",
        label: "Plan",
        startsAt: "plan-your-project-with-your-agent",
        requirements: [],
      },
      {
        key: "build",
        label: "Build and deploy",
        startsAt: "build-and-put-it-online",
        requirements: ["quick-build", "live-deployment"],
      },
      {
        key: "save-work",
        label: "Save your work",
        startsAt: "finish-with-something-you-can-return-to",
        requirements: ["final-progress-save"],
      },
    ],
    checklist: [
      { id: "computer-setup", title: "Set up your computer", optional: false },
      {
        id: "private-progress-repository",
        title: "Save progress to your private repository",
        optional: false,
      },
      {
        id: "phase-2-remote-baseline",
        title: "Private network, file movement, and harness control",
        optional: false,
      },
      {
        id: "quick-build",
        title: "Plan and build your project",
        optional: false,
      },
      {
        id: "live-deployment",
        title: "Verify your live project",
        optional: false,
      },
      {
        id: "final-progress-save",
        title: "Save your completed work",
        optional: false,
      },
      {
        id: "progress-workbench",
        title: "Open your Progress Workbench",
        optional: true,
      },
    ],
  },
  {
    order: 3,
    steps: [
      {
        key: "project",
        label: "Your project",
        startsAt: null,
        requirements: ["phase-3-project"],
      },
      {
        key: "levels",
        label: "Agent levels",
        startsAt: "choose-what-an-agent-should-do",
        requirements: ["agent-ready-website"],
      },
      {
        key: "prove",
        label: "Prove it",
        startsAt: "prove-it-with-a-real-client",
        requirements: ["agent-native-graduation"],
      },
      {
        key: "plan",
        label: "Plan the change",
        startsAt: "plan-the-smallest-agent-facing-change",
        requirements: [],
      },
      {
        key: "integration",
        label: "Integration",
        startsAt: "set-up-the-integration-deliberately",
        requirements: [],
      },
      {
        key: "release",
        label: "Release",
        startsAt: "release-something-another-person-can-install",
        requirements: [],
      },
    ],
    checklist: [
      {
        id: "phase-3-project",
        title: "Choose your Phase 3 project",
        optional: false,
      },
      {
        id: "agent-native-graduation",
        title: "One verified CLI, API or MCP capability",
        optional: false,
      },
      {
        id: "agent-ready-website",
        title: "Level 1: Make your website agent-ready",
        optional: true,
      },
    ],
  },
];

export function guidedPhase(order: number): GuidedPhaseDefinition | undefined {
  return guidedPhases.find(
    (phase: GuidedPhaseDefinition): boolean => phase.order === order,
  );
}

function elementIds(html: string): string[] {
  return [...html.matchAll(/\bid="([^"]+)"/g)].map(
    (match: RegExpMatchArray): string => match[1] ?? "",
  );
}

function sectionDepthAt(html: string, index: number): number {
  const before: string = html.slice(0, index);
  return (
    (before.match(/<section\b/g) ?? []).length -
    (before.match(/<\/section>/g) ?? []).length
  );
}

/** Split a phase page into its guided steps. Throws if the content moved. */
export function splitPhase(
  html: string,
  definition: GuidedPhaseDefinition,
): GuidedStep[] {
  const starts: number[] = definition.steps.map(
    (step: GuidedStepDefinition, index: number): number => {
      if (step.startsAt === null) {
        if (index !== 0)
          throw new Error(
            `Phase ${definition.order} step ${step.key} needs a start heading`,
          );
        return 0;
      }
      const position: number = html.indexOf(`<h2 id="${step.startsAt}"`);
      if (position < 0)
        throw new Error(
          `Phase ${definition.order} has no heading #${step.startsAt} for step ${step.key}`,
        );
      if (sectionDepthAt(html, position) !== 0)
        throw new Error(
          `Phase ${definition.order} heading #${step.startsAt} is inside a section`,
        );
      return position;
    },
  );
  starts.forEach((start: number, index: number): void => {
    if (index > 0 && start <= (starts[index - 1] ?? -1))
      throw new Error(`Phase ${definition.order} steps are out of order`);
  });
  return definition.steps.map(
    (step: GuidedStepDefinition, index: number): GuidedStep => {
      const end: number = starts[index + 1] ?? html.length;
      const chunk: string = html.slice(starts[index], end);
      return { ...step, html: chunk, ids: elementIds(chunk) };
    },
  );
}

/** The step that holds an element id, or -1. */
export function stepHolding(steps: readonly GuidedStep[], id: string): number {
  return steps.findIndex((step: GuidedStep): boolean => step.ids.includes(id));
}

const eyebrowHeading: RegExp =
  /<p class="eyebrow">([^<]*)<\/p>\s*<(h[23]) (id="[^"]+"[^>]*)>([^<]*)<\/h[23]>/g;

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/**
 * Fold the small labels above case-study headings into the headings, so the
 * guided pages carry no label above a heading. "Try it / Your idea" becomes a
 * "Try it:" heading, a project label becomes "<Project>:" and a label that only
 * repeats the heading's own subject is dropped.
 */
export function foldEyebrows(html: string): string {
  return html.replace(
    eyebrowHeading,
    (
      _match: string,
      label: string,
      level: string,
      attributes: string,
      heading: string,
    ): string => {
      const [kind = "", subject = ""] = label
        .split(" / ")
        .map((part: string): string => part.trim());
      const inside: RegExpMatchArray | null = kind.match(/^Inside (.+)$/);
      const prefix: string | null =
        kind === "Try it"
          ? "Try it"
          : inside?.[1]
            ? inside[1]
            : subject && kind !== "Built by Devin"
              ? subject
              : null;
      const text: string = prefix
        ? `${prefix}: ${lowerFirst(heading)}`
        : heading;
      return `<${level} ${attributes}>${text}</${level}>`;
    },
  );
}
