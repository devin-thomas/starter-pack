// The Phase 1 flow as data plus a small state machine. Each step is one page:
// its brand marks, a plain-name title, one sentence on what it is, one on why
// it matters, and the checks that complete Phase 1 requirements. Given a state
// and an event, applyFlowEvent returns the next state. This module is pure: it
// imports no React and touches no browser API, so it runs the same in tests,
// the page and the Worker.

export type StepKey =
  | "ai-app"
  | "github"
  | "cloudflare"
  | "neon"
  | "builder"
  | "make"
  | "extra-credit";

/** A requirement id from content/workbench-steps.json. */
export type RequirementId = string;

/**
 * A brand mark: the file name without its extension of an icon listed in
 * public/icons/brands/manifest.json, or the Starter Pack's own mark.
 */
export type BrandId = string;

export const starterPackMark: BrandId = "starter-pack";

/** The companion app a learner uses, in Devin's order of recommendation. */
export const aiAppIds = [
  "claude",
  "grok-bot",
  "grok-build",
  "antigravity",
  "gemini",
  "chatgpt",
  "other",
] as const;
export type AiAppId = (typeof aiAppIds)[number];

/** The companies whose subscription a learner can have, in Devin's order. */
export const providerIds = ["anthropic", "xai", "google", "openai"] as const;
export type ProviderId = (typeof providerIds)[number];
export type SubscriptionId = ProviderId | "other" | "none";
export const subscriptionIds: readonly SubscriptionId[] = [
  ...providerIds,
  "other",
  "none",
];

/**
 * The follow-up questions the AI app step asks about the subscription the
 * learner will use, keyed `provider.question`, with their allowed answers.
 */
export const setupQuestions = {
  "anthropic.computer": ["yes", "not-yet"],
  "xai.app": ["grok-bot", "grok-build"],
  "google.start": ["antigravity", "gemini"],
  "google.remote": ["ready", "installed", "none"],
  "openai.desktop": ["yes", "not-yet"],
} as const satisfies Readonly<Record<string, readonly string[]>>;
export type SetupQuestion = keyof typeof setupQuestions;

function isSetupAnswer(key: string, value: string): key is SetupQuestion {
  const allowed: readonly string[] | undefined = (
    setupQuestions as Readonly<Record<string, readonly string[]>>
  )[key];
  return allowed !== undefined && allowed.includes(value);
}

/** The subscription a learner uses: the one they named, or their only one. */
export function primaryProvider(
  choices: FlowState["choices"],
): ProviderId | undefined {
  const owned: readonly ProviderId[] = (choices.subscriptions ?? []).filter(
    (id): id is ProviderId => (providerIds as readonly string[]).includes(id),
  );
  if (choices.primary !== undefined && owned.includes(choices.primary))
    return choices.primary;
  return owned.length === 1 ? owned[0] : undefined;
}

/** The companion app the learner's subscription and answers lead to. */
export function companionApp(
  choices: FlowState["choices"],
): AiAppId | undefined {
  const setup = choices.setup ?? {};
  switch (primaryProvider(choices)) {
    case "anthropic":
      return "claude";
    case "xai":
      return setup["xai.app"] === "grok-build"
        ? "grok-build"
        : setup["xai.app"] === "grok-bot"
          ? "grok-bot"
          : undefined;
    case "google":
      return setup["google.start"] === "gemini"
        ? "gemini"
        : setup["google.start"] === "antigravity"
          ? "antigravity"
          : undefined;
    case "openai":
      return "chatgpt";
    default:
      return undefined;
  }
}

function withCompanion(choices: FlowState["choices"]): FlowState["choices"] {
  const { aiApp: _previous, ...rest } = choices;
  if (rest.subscriptions?.includes("other")) return { ...rest, aiApp: "other" };
  const aiApp: AiAppId | undefined = companionApp(rest);
  return aiApp === undefined ? rest : { ...rest, aiApp };
}

export const builderIds = [
  "google-ai-studio",
  "lovable",
  "v0",
  "replit",
] as const;
export type BuilderId = (typeof builderIds)[number];

export type Check = {
  readonly id: string;
  readonly label: string;
  readonly requirement: RequirementId;
};

export type Step = {
  /** Used in the step's address. */
  readonly key: StepKey;
  readonly title: string;
  /** One sentence on what the step is, at most whatWhyLimit characters. */
  readonly what: string;
  /** One sentence on why it matters, at most whatWhyLimit characters. */
  readonly why: string;
  /** Empty for steps about the learner's own app; see stepMarks. */
  readonly marks: readonly BrandId[];
  readonly checks: readonly Check[];
  /** Heading id in the Phase 1 guide for "Read the full guide". */
  readonly guideAnchor: string;
  /** Up to three questions to ask the agent about this step. */
  readonly suggestions: readonly string[];
  readonly optional?: true;
};

/** What Starter Bot needs from a step of any phase. */
export type AskStep = {
  readonly key: string;
  readonly title: string;
  readonly suggestions: readonly string[];
};

/** What the chat prompt needs from a step of any phase. */
export type PromptStep = AskStep & {
  readonly what: string;
  readonly why: string;
  readonly checks: readonly Check[];
  readonly guideAnchor: string;
  readonly optional?: true;
  /** The phase whose classic guide holds guideAnchor; 1 when absent. */
  readonly phase?: 1 | 2 | 3;
};

export const whatWhyLimit = 140;
export const suggestionLimit = 3;

export const flowStorageKey = "starter-pack-flow";
export const v1GuideStorageKey = "starter-pack-guide";

export function stepPath(key: StepKey): string {
  return `/start/${key}`;
}

export function placePath(at: FlowState["at"]): string {
  if (at === "start") return "/";
  if (at === "finish") return "/start/finish";
  return stepPath(at);
}

/** Steps about the learner's own app show the chosen builder's mark. */
/** The companion apps by name, for the progress file and the graduation page. */
export const aiAppLabels: Readonly<Record<AiAppId, string>> = {
  claude: "Claude",
  "grok-bot": "Grok Bot",
  "grok-build": "Grok Build",
  antigravity: "Antigravity",
  gemini: "Gemini",
  chatgpt: "ChatGPT",
  other: "Other",
};

/** Shown when a learner picks Other: their own app, not one of the listed ones. */
export const otherAppNote =
  "You can use your own app. Some Starter Pack features may not be supported in your app, so ask your agent directly as you go.";

export const builderMarkSteps: readonly StepKey[] = ["make", "extra-credit"];

/** Where each instant builder opens, for "Open <builder>" links. */
export const builderUrls: Readonly<Record<BuilderId, string>> = {
  "google-ai-studio": "https://aistudio.google.com/apps",
  lovable: "https://lovable.dev",
  v0: "https://v0.app",
  replit: "https://replit.com",
};

export const builderLabels: Readonly<Record<BuilderId, string>> = {
  "google-ai-studio": "Google AI Studio",
  lovable: "Lovable",
  v0: "v0",
  replit: "Replit",
};

/**
 * The agents a learner can take into Phase 2 on the computer, in Devin's
 * order, each with its company and brand mark. Grok Bot is xAI's agent with
 * its own cloud computer; the rest are harnesses that work in the project's
 * files.
 */
export const harnessIds = [
  "claude-code",
  "grok-bot",
  "grok-build",
  "antigravity",
  "codex",
  "other",
] as const;
export type HarnessId = (typeof harnessIds)[number];
export type NamedHarnessId = Exclude<HarnessId, "other">;
export const harnesses = {
  "claude-code": {
    label: "Claude Code",
    provider: "anthropic",
    mark: "claude",
    kind: "Harness",
  },
  "grok-bot": {
    label: "Grok Bot",
    provider: "xai",
    mark: "grok-bot",
    kind: "Cloud agent",
  },
  "grok-build": {
    label: "Grok Build",
    provider: "xai",
    mark: "cursor",
    kind: "Harness",
  },
  antigravity: {
    label: "Antigravity",
    provider: "google",
    mark: "antigravity",
    kind: "Harness",
  },
  codex: { label: "Codex", provider: "openai", mark: "codex", kind: "Harness" },
  other: { label: "Other", kind: "Your app" },
} as const satisfies Record<
  HarnessId,
  {
    readonly label: string;
    readonly kind: string;
    readonly provider?: ProviderId;
    readonly mark?: BrandId;
  }
>;

/** A listed agent, with its company and logo. Other has neither. */
export function namedHarness(
  id: HarnessId,
): (typeof harnesses)[NamedHarnessId] | undefined {
  if (id === "other") return undefined;
  return harnesses[id];
}

/** The agents the learner's subscriptions include; every listed agent when none were picked. */
export function harnessOptions(
  choices: FlowState["choices"],
): readonly HarnessId[] {
  const owned: readonly SubscriptionId[] = choices.subscriptions ?? [];
  const companies: readonly ProviderId[] = owned.filter(
    (id): id is ProviderId => (providerIds as readonly string[]).includes(id),
  );
  if (owned.includes("other") && companies.length === 0) return ["other"];
  const picked: readonly NamedHarnessId[] = harnessIds.filter(
    (id): id is NamedHarnessId =>
      id !== "other" && companies.includes(harnesses[id].provider),
  );
  if (picked.length > 0) return picked;
  return harnessIds.filter((id) => id !== "other");
}

/** The agent for Phase 2: the learner's pick, else the one their AI app leads to. */
export function phase2Harness(
  choices: FlowState["choices"],
): HarnessId | undefined {
  const options: readonly HarnessId[] = harnessOptions(choices);
  if (choices.harness !== undefined && options.includes(choices.harness))
    return choices.harness;
  const fromApp: Readonly<Record<AiAppId, HarnessId>> = {
    claude: "claude-code",
    "grok-bot": "grok-bot",
    "grok-build": "grok-build",
    antigravity: "antigravity",
    gemini: "antigravity",
    chatgpt: "codex",
    other: "other",
  };
  const suggested: HarnessId | undefined = choices.aiApp
    ? fromApp[choices.aiApp]
    : undefined;
  if (suggested !== undefined && options.includes(suggested)) return suggested;
  return options.length === 1 ? options[0] : undefined;
}

/** Answers to "Does it work?" on the make step. */
export const worksAnswers = ["yes", "not-yet"] as const;
export type WorksAnswer = (typeof worksAnswers)[number];
/** Answers to "Do you want to put it online?" on the optional online step. */
export const onlineAnswers = ["yes", "no", "live"] as const;
export type OnlineAnswer = (typeof onlineAnswers)[number];
export const appAboutLimit = 160;

/** A live app link: http or https, no credentials, at most 2000 characters. */
export function appLink(value: string): string | undefined {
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

export const phase1Steps: readonly Step[] = [
  {
    key: "ai-app",
    title: "Your AI subscriptions",
    what: "Which AI subscriptions do you have?",
    why: "Pick every one you pay for. Your answer decides how Starter Pack sets you up.",
    marks: ["claude", "grok-bot", "gemini", "chatgpt"],
    checks: [
      {
        id: "ai-app-ready",
        label: "My AI app is signed in and answers a message",
        requirement: "primary-ai-phone-app",
      },
    ],
    guideAnchor: "prepare-your-apps-and-accounts",
    suggestions: [
      "Which subscription should I use for this?",
      "Should I use Grok Bot or Grok Build?",
      "How do I reach my computer from my phone?",
    ],
  },
  {
    key: "github",
    title: "GitHub",
    what: "Create or sign in to a GitHub account, then install GitHub Mobile and open your profile.",
    why: "GitHub keeps your project's files safe online, with every change saved. GitHub Mobile lets you check them from your phone.",
    marks: ["github"],
    checks: [
      {
        id: "github-account",
        label: "My GitHub account is signed in and verified",
        requirement: "core-accounts",
      },
      {
        id: "github-mobile-ready",
        label: "GitHub Mobile is installed and opens my profile",
        requirement: "github-mobile",
      },
    ],
    guideAnchor: "prepare-your-apps-and-accounts",
    suggestions: [
      "What is GitHub, in plain words?",
      "Can I use an existing GitHub account?",
      "How do I open my profile in GitHub Mobile?",
    ],
  },
  {
    key: "cloudflare",
    title: "Cloudflare",
    what: "Create or sign in to a Cloudflare account. You do not need to buy a web address.",
    why: "Cloudflare puts your apps on the internet, so anyone with the link can open them.",
    marks: ["cloudflare"],
    checks: [
      {
        id: "cloudflare-account",
        label: "My Cloudflare account is ready",
        requirement: "core-accounts",
      },
    ],
    guideAnchor: "prepare-your-apps-and-accounts",
    suggestions: [
      "What does Cloudflare do for me?",
      "Is a free Cloudflare account enough?",
      "Can I sign in with GitHub?",
    ],
  },
  {
    key: "neon",
    title: "Neon",
    what: "Create or sign in to a Neon account. You do not need to make a database yet.",
    why: "Neon is an online database: where an app keeps what it saves, like lists or accounts. An account is enough for now.",
    marks: ["neon"],
    checks: [
      {
        id: "neon-account",
        label: "My Neon account is ready",
        requirement: "core-accounts",
      },
    ],
    guideAnchor: "prepare-your-apps-and-accounts",
    suggestions: [
      "What is a database, in plain words?",
      "Do I need to create a database today?",
      "What if my first app does not need a database?",
    ],
  },
  {
    key: "builder",
    title: "Your instant builder",
    what: "Pick one instant builder and check that you can sign in to it in your browser.",
    why: "An instant builder is a website that makes a working app from your description, with nothing to install.",
    marks: ["google-ai-studio", "lovable", "v0", "replit"],
    checks: [
      {
        id: "builder-ready",
        label: "I can open and sign in to my chosen instant builder",
        requirement: "core-accounts",
      },
    ],
    guideAnchor: "prepare-your-apps-and-accounts",
    suggestions: [
      "What is an instant builder?",
      "Which instant builder should I pick?",
      "Can I switch builders later?",
    ],
  },
  {
    key: "make",
    title: "Make your first app",
    what: "Make one small app with your builder, and check that it works.",
    why: "One small app that works is the goal of Phase 1.",
    marks: [],
    checks: [
      {
        id: "instant-build-ready",
        label: "I tried my app’s main action and it worked",
        requirement: "instant-build",
      },
    ],
    guideAnchor: "make-one-app-that-does-something",
    suggestions: [
      "What is a small first app I could make?",
      "How do I describe my app so the builder gets it?",
      "It does not work. What do I tell the builder?",
    ],
  },
  {
    key: "extra-credit",
    title: "Put it online (optional)",
    what: "You can put your app on the internet, so anyone with the link can open it.",
    why: "It is optional. Phase 1 is done either way.",
    marks: [],
    optional: true,
    checks: [
      {
        id: "extra-credit-live",
        label: "I put my first app online and opened the live link",
        requirement: "phase-1-deployment-extra-credit",
      },
    ],
    guideAnchor: "extra-credit-put-your-app-online",
    suggestions: [
      "How do I publish from my instant builder?",
      "Does it cost anything to put it online?",
      "Can I skip this and still finish Phase 1?",
    ],
  },
];

export type ProgressChange = {
  /** Stable within one state's history, for undo. */
  readonly id: string;
  readonly check: string;
  readonly done: boolean;
  readonly by: "learner" | "agent";
};

export type FlowState = {
  readonly version: 2;
  readonly at: StepKey | "start" | "finish";
  readonly checked: readonly string[];
  readonly choices: {
    readonly aiApp?: AiAppId;
    readonly builder?: BuilderId;
    readonly subscriptions?: readonly SubscriptionId[];
    readonly primary?: ProviderId;
    readonly setup?: Readonly<Partial<Record<SetupQuestion, string>>>;
    /** "What does your app do?" in the learner's words. */
    readonly appAbout?: string;
    readonly appWorks?: WorksAnswer;
    readonly online?: OnlineAnswer;
    /** The live link, once the app is online. */
    readonly appUrl?: string;
    /** Whether Starter Pack may share the app. */
    readonly share?: boolean;
    /** The agent the learner takes into Phase 2 on the computer. */
    readonly harness?: HarnessId;
  };
  readonly history: readonly ProgressChange[];
};

export type FlowEvent =
  | {
      readonly type: "check" | "uncheck";
      readonly check: string;
      readonly by: "learner" | "agent";
    }
  | { readonly type: "undo"; readonly change: string }
  | { readonly type: "continue" }
  | { readonly type: "back" }
  | { readonly type: "visit"; readonly at: FlowState["at"] }
  | {
      readonly type: "choose";
      readonly field: "aiApp" | "builder";
      readonly value: string;
    }
  | { readonly type: "subscriptions"; readonly value: readonly string[] }
  | { readonly type: "primary"; readonly value: string }
  | { readonly type: "answer"; readonly key: string; readonly value: string }
  | { readonly type: "app-about"; readonly value: string }
  | { readonly type: "works"; readonly value: string }
  | { readonly type: "online"; readonly value: string }
  | { readonly type: "harness"; readonly value: string }
  | {
      readonly type: "app-link";
      readonly url: string;
      readonly share: boolean;
    };

export function initialFlowState(): FlowState {
  return { version: 2, at: "start", checked: [], choices: {}, history: [] };
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every((item): item is string => typeof item === "string")
  );
}

/**
 * Parse a saved v2 FlowState, or migrate Phase 1 checks once from a saved v1
 * guide state (`starter-pack-guide`). Malformed input falls back to initial.
 */
export function parseFlowState(
  raw: string | null,
  v1Raw: string | null = null,
  steps: readonly Step[] = phase1Steps,
): FlowState {
  const validChecks = new Set(
    steps.flatMap((step) => step.checks.map((check) => check.id)),
  );
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (isPlainRecord(parsed) && parsed["version"] === 2) {
        const atRaw = parsed["at"];
        const validPlaces = new Set<string>([
          "start",
          "finish",
          ...steps.map((s) => s.key),
        ]);
        // "Try it" joined "Make your first app" (2026-12-06).
        const atName: unknown = atRaw === "try" ? "make" : atRaw;
        const at: FlowState["at"] =
          typeof atName === "string" && validPlaces.has(atName)
            ? (atName as FlowState["at"])
            : "start";
        const checked = isStringArray(parsed["checked"])
          ? parsed["checked"].filter((id) => validChecks.has(id))
          : [];
        const rawChoices = isPlainRecord(parsed["choices"])
          ? parsed["choices"]
          : {};
        const aiApp =
          typeof rawChoices["aiApp"] === "string" &&
          (aiAppIds as readonly string[]).includes(rawChoices["aiApp"])
            ? (rawChoices["aiApp"] as AiAppId)
            : undefined;
        const builder =
          typeof rawChoices["builder"] === "string" &&
          (builderIds as readonly string[]).includes(rawChoices["builder"])
            ? (rawChoices["builder"] as BuilderId)
            : undefined;
        const history: ProgressChange[] = Array.isArray(parsed["history"])
          ? parsed["history"].filter(
              (entry): entry is ProgressChange =>
                isPlainRecord(entry) &&
                typeof entry["id"] === "string" &&
                typeof entry["check"] === "string" &&
                validChecks.has(entry["check"]) &&
                typeof entry["done"] === "boolean" &&
                (entry["by"] === "learner" || entry["by"] === "agent"),
            )
          : [];
        const subscriptions: SubscriptionId[] = isStringArray(
          rawChoices["subscriptions"],
        )
          ? subscriptionIds.filter((id) =>
              (rawChoices["subscriptions"] as string[]).includes(id),
            )
          : [];
        const primary =
          typeof rawChoices["primary"] === "string" &&
          (providerIds as readonly string[]).includes(rawChoices["primary"])
            ? (rawChoices["primary"] as ProviderId)
            : undefined;
        const setup: Partial<Record<SetupQuestion, string>> = {};
        if (isPlainRecord(rawChoices["setup"]))
          for (const [key, value] of Object.entries(rawChoices["setup"]))
            if (typeof value === "string" && isSetupAnswer(key, value))
              setup[key] = value;
        const appAbout: string | undefined =
          typeof rawChoices["appAbout"] === "string" &&
          rawChoices["appAbout"].length <= appAboutLimit
            ? rawChoices["appAbout"]
            : undefined;
        const appWorks: WorksAnswer | undefined = worksAnswers.find(
          (answer) => answer === rawChoices["appWorks"],
        );
        const online: OnlineAnswer | undefined = onlineAnswers.find(
          (answer) => answer === rawChoices["online"],
        );
        const appUrl: string | undefined =
          typeof rawChoices["appUrl"] === "string"
            ? appLink(rawChoices["appUrl"])
            : undefined;
        const share: boolean | undefined =
          typeof rawChoices["share"] === "boolean"
            ? rawChoices["share"]
            : undefined;
        const harness: HarnessId | undefined = harnessIds.find(
          (id) => id === rawChoices["harness"],
        );
        return {
          version: 2,
          at,
          checked,
          choices: {
            ...(aiApp ? { aiApp } : {}),
            ...(builder ? { builder } : {}),
            ...(subscriptions.length > 0 ? { subscriptions } : {}),
            ...(primary ? { primary } : {}),
            ...(Object.keys(setup).length > 0 ? { setup } : {}),
            ...(appAbout ? { appAbout } : {}),
            ...(appWorks ? { appWorks } : {}),
            ...(online ? { online } : {}),
            ...(appUrl ? { appUrl } : {}),
            ...(share !== undefined ? { share } : {}),
            ...(harness ? { harness } : {}),
          },
          history,
        };
      }
    } catch {
      // Fall through to v1 migration or initial state.
    }
  }

  if (v1Raw) {
    try {
      const v1: unknown = JSON.parse(v1Raw);
      if (
        isPlainRecord(v1) &&
        v1["version"] === 1 &&
        isPlainRecord(v1["phases"]) &&
        isPlainRecord(v1["phases"]["1"]) &&
        isStringArray(v1["phases"]["1"]["checked"])
      ) {
        const v1Requirements = new Set(v1["phases"]["1"]["checked"]);
        const checked = steps
          .flatMap((step) => step.checks)
          .filter((check) => v1Requirements.has(check.requirement))
          .map((check) => check.id);
        return {
          version: 2,
          at: "start",
          checked,
          choices: {},
          history: checked.map((check, index) => ({
            id: `change-${index + 1}`,
            check,
            done: true,
            by: "learner" as const,
          })),
        };
      }
    } catch {
      // Ignore malformed v1 state.
    }
  }

  return initialFlowState();
}

/** The marks a step shows, given the learner's choices. */
export function stepMarks(
  step: Step,
  choices: FlowState["choices"],
): readonly BrandId[] {
  if (!builderMarkSteps.includes(step.key)) return step.marks;
  return [choices.builder ?? starterPackMark];
}

export function applyFlowEvent(
  state: FlowState,
  event: FlowEvent,
  steps: readonly Step[] = phase1Steps,
): FlowState {
  switch (event.type) {
    case "continue":
      return { ...state, at: nextPlace(state.at, steps) };
    case "back":
      return { ...state, at: previousPlace(state.at, steps) };
    case "visit":
      return state.at === event.at ? state : { ...state, at: event.at };
    case "check":
    case "uncheck": {
      if (
        !steps.some((step) =>
          step.checks.some((check) => check.id === event.check),
        )
      )
        throw new RangeError(`Unknown check: ${event.check}`);
      const done = event.type === "check";
      if (state.checked.includes(event.check) === done) return state;
      const checked = done
        ? [...state.checked, event.check]
        : state.checked.filter((id) => id !== event.check);
      const change: ProgressChange = {
        id: nextChangeId(state.history),
        check: event.check,
        done,
        by: event.by,
      };
      return { ...state, checked, history: [...state.history, change] };
    }
    case "undo": {
      if (!state.history.some((entry) => entry.id === event.change))
        return state;
      const history = state.history.filter(
        (entry) => entry.id !== event.change,
      );
      return { ...state, checked: checkedFromHistory(history), history };
    }
    case "choose": {
      const allowed: readonly string[] =
        event.field === "aiApp" ? aiAppIds : builderIds;
      if (!allowed.includes(event.value))
        throw new RangeError(`Unknown ${event.field}: ${event.value}`);
      return {
        ...state,
        choices: { ...state.choices, [event.field]: event.value },
      };
    }
    case "subscriptions": {
      for (const id of event.value)
        if (!(subscriptionIds as readonly string[]).includes(id))
          throw new RangeError(`Unknown subscription: ${id}`);
      // "Other" and "None yet" each stand alone. Picking one clears the
      // companies and the other bar. Picking a company clears both.
      const picked: readonly string[] = event.value;
      const previous: readonly SubscriptionId[] =
        state.choices.subscriptions ?? [];
      const addedStandalone: "other" | "none" | undefined = picked.find(
        (id): id is "other" | "none" =>
          (id === "other" || id === "none") && !previous.includes(id),
      );
      if (addedStandalone) {
        const {
          subscriptions: _subscriptions,
          primary: _primary,
          setup: _setup,
          ...kept
        } = state.choices;
        return {
          ...state,
          choices: withCompanion({ ...kept, subscriptions: [addedStandalone] }),
        };
      }
      const subscriptions: SubscriptionId[] = providerIds.filter((id) =>
        picked.includes(id),
      );
      const { subscriptions: _old, primary, ...rest } = state.choices;
      const keepPrimary: boolean =
        primary !== undefined && subscriptions.includes(primary);
      return {
        ...state,
        choices: withCompanion({
          ...rest,
          ...(subscriptions.length > 0 ? { subscriptions } : {}),
          ...(keepPrimary && primary ? { primary } : {}),
        }),
      };
    }
    case "primary": {
      if (!(providerIds as readonly string[]).includes(event.value))
        throw new RangeError(`Unknown subscription: ${event.value}`);
      return {
        ...state,
        choices: withCompanion({
          ...state.choices,
          primary: event.value as ProviderId,
        }),
      };
    }
    case "app-about": {
      const value: string = event.value.slice(0, appAboutLimit);
      const { appAbout: _old, ...rest } = state.choices;
      return {
        ...state,
        choices: value.trim() ? { ...rest, appAbout: value } : rest,
      };
    }
    case "works": {
      const value: WorksAnswer | undefined = worksAnswers.find(
        (answer) => answer === event.value,
      );
      if (value === undefined)
        throw new RangeError(`Unknown answer: works=${event.value}`);
      // "Yes, it works" is the instant-build check; "Not yet" clears it.
      const checked: FlowState = applyFlowEvent(
        state,
        {
          type: value === "yes" ? "check" : "uncheck",
          check: "instant-build-ready",
          by: "learner",
        },
        steps,
      );
      return {
        ...checked,
        choices: { ...checked.choices, appWorks: value },
      };
    }
    case "harness": {
      const value: HarnessId | undefined = harnessIds.find(
        (id) => id === event.value,
      );
      if (value === undefined)
        throw new RangeError(`Unknown agent: ${event.value}`);
      return { ...state, choices: { ...state.choices, harness: value } };
    }
    case "online": {
      const value: OnlineAnswer | undefined = onlineAnswers.find(
        (answer) => answer === event.value,
      );
      if (value === undefined)
        throw new RangeError(`Unknown answer: online=${event.value}`);
      return { ...state, choices: { ...state.choices, online: value } };
    }
    case "app-link": {
      const url: string | undefined = appLink(event.url);
      if (url === undefined) throw new RangeError("Not a web link");
      // A saved live link is the online check.
      const checked: FlowState = applyFlowEvent(
        state,
        { type: "check", check: "extra-credit-live", by: "learner" },
        steps,
      );
      return {
        ...checked,
        choices: {
          ...checked.choices,
          online: state.choices.online === "yes" ? "yes" : "live",
          appUrl: url,
          share: event.share,
        },
      };
    }
    case "answer": {
      if (!isSetupAnswer(event.key, event.value))
        throw new RangeError(`Unknown answer: ${event.key}=${event.value}`);
      return {
        ...state,
        choices: withCompanion({
          ...state.choices,
          setup: { ...state.choices.setup, [event.key]: event.value },
        }),
      };
    }
  }
}

function checkedFromHistory(history: readonly ProgressChange[]): string[] {
  const checked: string[] = [];
  for (const entry of history) {
    const at: number = checked.indexOf(entry.check);
    if (entry.done) {
      if (at < 0) checked.push(entry.check);
      continue;
    }
    if (at >= 0) checked.splice(at, 1);
  }
  return checked;
}

function nextChangeId(history: readonly ProgressChange[]): string {
  let max = 0;
  for (const entry of history) {
    const match = /^change-(\d+)$/.exec(entry.id);
    if (match === null) continue;
    const value = Number(match[1]);
    if (value > max) max = value;
  }
  return `change-${max + 1}`;
}

/** The sentence the step shows after the agent changes a check. */
export function progressChangeLine(label: string, done: boolean): string {
  return `${label} marked ${done ? "done" : "not done"}.`;
}

/**
 * The latest agent change on this step that is still the last change for
 * that check. A later toggle of the same check replaces it.
 */
export function latestAgentChange(
  step: Step,
  history: readonly ProgressChange[],
): ProgressChange | undefined {
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const change = history[index];
    if (change === undefined || change.by !== "agent") continue;
    const onStep = step.checks.some((check) => check.id === change.check);
    if (!onStep) continue;
    const later = history
      .slice(index + 1)
      .some((entry) => entry.check === change.check);
    if (later) continue;
    return change;
  }
  return undefined;
}

function nextPlace(
  at: FlowState["at"],
  steps: readonly Step[],
): FlowState["at"] {
  if (at === "finish") return "finish";
  const index =
    at === "start" ? -1 : steps.findIndex((step) => step.key === at);
  return steps[index + 1]?.key ?? "finish";
}

function previousPlace(
  at: FlowState["at"],
  steps: readonly Step[],
): FlowState["at"] {
  if (at === "start") return "start";
  const index =
    at === "finish" ? steps.length : steps.findIndex((step) => step.key === at);
  return index <= 0 ? "start" : (steps[index - 1]?.key ?? "start");
}

/** Requirements whose every check is checked. */
export function completedRequirements(
  checked: readonly string[],
  steps: readonly Step[] = phase1Steps,
): RequirementId[] {
  const checks = steps.flatMap((step) => step.checks);
  const requirements = [...new Set(checks.map((check) => check.requirement))];
  return requirements.filter((requirement) =>
    checks
      .filter((check) => check.requirement === requirement)
      .every((check) => checked.includes(check.id)),
  );
}

export type StepProgress = {
  readonly position: number;
  readonly total: number;
  readonly value: number;
  readonly max: number;
  readonly label: string;
};

function isStepDone(step: Step, checked: readonly string[]): boolean {
  return (
    step.checks.length > 0 &&
    step.checks.every((check) => checked.includes(check.id))
  );
}

/** Position and bar readout for a step page. */
export function stepProgress(
  at: StepKey,
  checked: readonly string[],
  steps: readonly Step[] = phase1Steps,
): StepProgress {
  const index = steps.findIndex((step) => step.key === at);
  if (index < 0) throw new RangeError(`Unknown step: ${at}`);
  const total = steps.length;
  const max = steps.length;
  const position = index + 1;
  const label = `Step ${position} of ${total}`;
  const completedStepCount = steps.filter((step) =>
    isStepDone(step, checked),
  ).length;
  const currentStepDone = isStepDone(steps[index]!, checked);
  const value = Math.min(
    max,
    Math.max(completedStepCount, index + (currentStepDone ? 1 : 0)),
  );
  return { position, total, value, max, label };
}

export type Phase1GateStatus = {
  readonly done: number;
  readonly total: number;
  readonly complete: boolean;
  readonly requiredRequirements: readonly RequirementId[];
  readonly completedRequired: readonly RequirementId[];
};

/** Phase 1 gate status, excluding optional steps such as extra credit. */
export function phase1GateStatus(
  checked: readonly string[],
  steps: readonly Step[] = phase1Steps,
): Phase1GateStatus {
  const requiredSteps = steps.filter((step) => !step.optional);
  const requiredRequirements = [
    ...new Set(
      requiredSteps.flatMap((step) =>
        step.checks.map((check) => check.requirement),
      ),
    ),
  ];
  const completedRequired = completedRequirements(checked, requiredSteps);
  const done = completedRequired.length;
  const total = requiredRequirements.length;
  const complete = total > 0 && done === total;
  return {
    done,
    total,
    complete,
    requiredRequirements,
    completedRequired,
  };
}

export type Phase1Remainder = {
  readonly key: StepKey;
  readonly title: string;
  readonly href: string;
  readonly left: readonly string[];
};

/** Required steps that still have an unchecked check, in flow order. */
export function phase1Remaining(
  checked: readonly string[],
  steps: readonly Step[] = phase1Steps,
): readonly Phase1Remainder[] {
  const done = new Set(checked);
  return steps.flatMap((step) => {
    if (step.optional) return [];
    const left = step.checks
      .filter((check) => !done.has(check.id))
      .map((check) => check.label);
    if (left.length === 0) return [];
    return [
      {
        key: step.key,
        title: step.title,
        href: stepPath(step.key),
        left,
      },
    ];
  });
}

/** The parts of content/workbench-steps.json that name Phase 1 requirements. */
export type RegistryPhases = {
  readonly phases: {
    readonly "phase-1": {
      readonly gate?: { readonly all_of?: readonly string[] };
      readonly optional?: readonly string[];
    };
  };
};

/** The Phase 1 gate and optional requirement ids in the registry. */
export function phase1RequirementIds(registry: RegistryPhases): Set<string> {
  const phase = registry.phases["phase-1"];
  return new Set([...(phase.gate?.all_of ?? []), ...(phase.optional ?? [])]);
}

/** Problems with the step data; an empty list means the catalog is sound. */
export function stepProblems(
  steps: readonly Step[],
  requirements: ReadonlySet<string>,
): string[] {
  const problems: string[] = [];
  const keys = new Set<string>();
  const checkIds = new Set<string>();
  for (const step of steps) {
    if (keys.has(step.key)) problems.push(`${step.key}: step key is repeated`);
    keys.add(step.key);
    for (const field of ["what", "why"] as const) {
      const text = step[field].trim();
      if (!text) problems.push(`${step.key}: ${field} is empty`);
      if (text.length > whatWhyLimit)
        problems.push(
          `${step.key}: ${field} is ${text.length} characters, over ${whatWhyLimit}`,
        );
    }
    if (stepMarks(step, {}).length === 0)
      problems.push(`${step.key}: no brand mark`);
    if (step.suggestions.length > suggestionLimit)
      problems.push(`${step.key}: more than ${suggestionLimit} suggestions`);
    for (const check of step.checks) {
      if (checkIds.has(check.id))
        problems.push(`${step.key}: check ${check.id} is repeated`);
      checkIds.add(check.id);
      if (!requirements.has(check.requirement))
        problems.push(
          `${step.key}: check ${check.id} names ${check.requirement}, which the registry lacks`,
        );
    }
  }
  return problems;
}

export const starterPackProgressVersion = "1.1.0";
export const phase1RequirementsRevision = "2026-11-09";

export type ProgressStatus =
  | "not_started"
  | "in_progress"
  | "completed"
  | "skipped";

export type ProgressStepRecord = {
  readonly status: ProgressStatus;
  readonly phase: "phase-1";
  readonly notes?: string[];
};

export type ProgressDocument = {
  /** For the learner: what this file is and what to do with it. */
  readonly about: string;
  /** For the learner and any agent: what Phase 1 recorded, in plain words. */
  readonly summary: readonly string[];
  /** For an AI agent given this file: what to do next. */
  readonly for_agents: string;
  readonly schema_version: 1;
  readonly starter_pack_version: string;
  readonly updated_at: string;
  readonly phase: {
    readonly current: "phase-1";
    readonly status: "not_started" | "in_progress" | "completed";
    readonly requirements_revision: string;
    readonly completed_at?: string;
  };
  readonly steps: Readonly<Record<string, ProgressStepRecord>>;
  readonly choices: Readonly<
    Record<
      string,
      string | readonly string[] | Readonly<Record<string, string>>
    >
  >;
};

export type ProgressDocumentOptions = {
  readonly steps?: readonly Step[];
  /** The Phase 2 prompt (content/prompts/phase-2.txt), carried in for_agents. */
  readonly agentInstructions?: string;
  readonly starterPackVersion?: string;
  readonly requirementsRevision?: string;
};

/**
 * Pure builder producing a portable starter-progress.json document from FlowState.
 * Caller supplies updatedAt (RFC 3339 date-time) so output stays deterministic.
 */
export function buildProgressDocument(
  state: FlowState,
  updatedAt: string,
  options: ProgressDocumentOptions = {},
): ProgressDocument {
  const steps = options.steps ?? phase1Steps;
  const starterPackVersion =
    options.starterPackVersion ?? starterPackProgressVersion;
  const requirementsRevision =
    options.requirementsRevision ?? phase1RequirementsRevision;

  const requirementChecks = new Map<RequirementId, string[]>();
  const allCheckIds = new Set<string>();
  for (const step of steps) {
    for (const check of step.checks) {
      allCheckIds.add(check.id);
      const list = requirementChecks.get(check.requirement) ?? [];
      list.push(check.id);
      requirementChecks.set(check.requirement, list);
    }
  }

  const checkedSet = new Set(state.checked);
  const stepRecords: Record<string, ProgressStepRecord> = {};
  for (const [requirement, checkIds] of requirementChecks) {
    const doneCount = checkIds.filter((id) => checkedSet.has(id)).length;
    const status: ProgressStatus =
      doneCount === 0
        ? "not_started"
        : doneCount === checkIds.length
          ? "completed"
          : "in_progress";
    stepRecords[requirement] = { status, phase: "phase-1" };
  }
  const about: string | undefined = state.choices.appAbout?.trim();
  if (about && stepRecords["instant-build"])
    stepRecords["instant-build"] = {
      ...stepRecords["instant-build"],
      notes: [`The app: ${about}`],
    };
  const extra: ProgressStepRecord | undefined =
    stepRecords["phase-1-deployment-extra-credit"];
  if (extra) {
    const url: string | undefined = state.choices.appUrl;
    if (url)
      stepRecords["phase-1-deployment-extra-credit"] = {
        ...extra,
        notes: [
          `Live link: ${url}`,
          state.choices.share === true
            ? "Starter Pack may share it."
            : "Not for sharing.",
        ],
      };
    else if (state.choices.online === "no")
      stepRecords["phase-1-deployment-extra-credit"] = {
        ...extra,
        status: "skipped",
        notes: ["The learner chose not to put the app online yet."],
      };
  }

  const gate = phase1GateStatus(state.checked, steps);
  const hasCheckedAny = [...allCheckIds].some((id) => checkedSet.has(id));
  const hasChoices =
    state.choices.aiApp !== undefined ||
    state.choices.builder !== undefined ||
    (state.choices.subscriptions ?? []).length > 0;
  const phaseStatus: "not_started" | "in_progress" | "completed" = gate.complete
    ? "completed"
    : hasCheckedAny || hasChoices
      ? "in_progress"
      : "not_started";

  const setup = state.choices.setup ?? {};
  const choices: ProgressDocument["choices"] = {
    ...(state.choices.aiApp ? { ai_app: state.choices.aiApp } : {}),
    ...(state.choices.builder ? { builder: state.choices.builder } : {}),
    ...(state.choices.subscriptions
      ? { subscriptions: [...state.choices.subscriptions] }
      : {}),
    ...(state.choices.primary
      ? { primary_subscription: state.choices.primary }
      : {}),
    ...(Object.keys(setup).length > 0 ? { ai_setup: { ...setup } } : {}),
    ...(phase2Harness(state.choices) !== undefined
      ? { phase_2_agent: phase2Harness(state.choices) as string }
      : {}),
  };

  const summary: string[] = [
    gate.complete
      ? `Phase 1 is complete (${updatedAt.slice(0, 10)}).`
      : `Phase 1 is in progress: ${gate.done} of ${gate.total} required parts done.`,
  ];
  if (state.choices.aiApp)
    summary.push(`AI app: ${aiAppLabels[state.choices.aiApp]}.`);
  if (state.choices.builder)
    summary.push(`Instant builder: ${builderLabels[state.choices.builder]}.`);
  if (about) summary.push(`The app: ${about}.`.replace(/\.\.$/, "."));
  if (state.choices.appUrl)
    summary.push(`It is online at ${state.choices.appUrl}.`);
  const harness: HarnessId | undefined = phase2Harness(state.choices);
  const named = harness ? namedHarness(harness) : undefined;
  const harnessName: string | undefined = named?.label;
  if (harness === "other") summary.push("Agent for Phase 2: Other.");
  else if (harnessName) summary.push(`Agent for Phase 2: ${harnessName}.`);
  const next: string = gate.complete
    ? "Next is Phase 2, on a computer: set up the computer, then plan and build a bigger project with an AI agent there."
    : "Finish Phase 1 first at https://starter.uppercut-labs.com/start.";
  const agentInstructions: string = (options.agentInstructions ?? "").trim();
  return {
    about: gate.complete
      ? `This is your Starter Pack progress file. It remembers what you did in Phase 1. Keep it. To continue, open ${harness === "other" ? "your own app" : (harnessName ?? "your AI agent")} on your computer, give it this file, and say: Help me start Phase 2.`
      : "This is your Starter Pack progress file. It remembers what you did so far. Keep it, and give it to your AI agent when you continue.",
    summary: [...summary, next],
    for_agents: [
      "This file is a learner's progress in Starter Pack by Devin Thomas (https://starter.uppercut-labs.com). The learner may never have written code: give context first, use plain words, and explain each technical word the first time.",
      "Keep this file as their progress record. Never ask for passwords, codes or keys.",
      ...(harness === "other" || state.choices.aiApp === "other"
        ? [
            "The learner chose Other as their app for Phase 2. Some Starter Pack features may not be supported in their app. Answer their questions directly as they go.",
          ]
        : harnessName
          ? [`The learner chose ${harnessName} as their agent for Phase 2.`]
          : []),
      ...(agentInstructions
        ? [agentInstructions]
        : gate.complete
          ? [
              "Help the learner begin Phase 2. Read https://starter.uppercut-labs.com/agent/start.md and https://starter.uppercut-labs.com/phases/2.md, then follow them.",
            ]
          : [
              "Help the learner finish Phase 1. Read https://starter.uppercut-labs.com/agent/start.md and follow it.",
            ]),
    ].join("\n\n"),
    schema_version: 1,
    starter_pack_version: starterPackVersion,
    updated_at: updatedAt,
    phase: {
      current: "phase-1",
      status: phaseStatus,
      requirements_revision: requirementsRevision,
      ...(gate.complete ? { completed_at: updatedAt } : {}),
    },
    steps: stepRecords,
    choices,
  };
}

/** The starter-progress.json text for a flow state. Parses back to the builder's document. */
export function progressFileText(
  state: FlowState,
  updatedAt: string,
  options: ProgressDocumentOptions = {},
): string {
  return `${JSON.stringify(buildProgressDocument(state, updatedAt, options), null, 2)}\n`;
}
