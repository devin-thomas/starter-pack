// The Phase 2 and Phase 3 steps. Each step asks one question at a time and
// shows numbered actions for the learner's own agent, computer and phone.
// Vendor facts come from content/agent-routes.json, which records the page
// each fact was read from and when. Update the facts there, not here.

import routesFile from "../content/agent-routes.json" with { type: "json" };
import {
  harnesses,
  namedHarness,
  otherAppNote,
  starterPackMark,
  type BrandId,
  type Check,
  type HarnessId,
  type NamedHarnessId,
} from "./flow";
import {
  phaseAgent,
  type Action,
  type Block,
  type PhaseContext,
  type PhaseStep,
} from "./phase-flow";

type OsId = "windows" | "macos" | "linux";
type PhoneId = "iphone" | "android";

type InstallRoute = {
  readonly url: string;
  readonly steps: readonly string[];
};

type HarnessRoute = {
  readonly label: string;
  readonly plan: string;
  readonly runs_where: "computer" | "cloud";
  readonly install: {
    readonly windows: InstallRoute | null;
    readonly macos: InstallRoute | null;
    readonly linux: InstallRoute | null;
  };
  readonly first_message: string;
  readonly editor: {
    readonly label: string;
    readonly url: string;
    readonly why: string;
  };
  readonly remote: {
    readonly label: string;
    readonly phone: string;
    readonly steps: readonly string[];
    readonly url: string;
  };
  readonly sources: readonly { readonly url: string; readonly title: string }[];
};

export type AgentRoutes = {
  readonly checked_at: string;
  readonly harnesses: Readonly<Record<NamedHarnessId, HarnessRoute>>;
  readonly tailscale: {
    readonly download: Readonly<Record<OsId | PhoneId, string>>;
    readonly steps: readonly string[];
    readonly send_to_computer: Readonly<Record<PhoneId, readonly string[]>>;
    readonly send_to_phone: Readonly<
      Record<"windows" | "macos", readonly string[]>
    >;
    readonly where_files_arrive: Readonly<Record<"windows" | "macos", string>>;
  };
  readonly deploy: Readonly<
    Record<
      "cloudflare" | "vercel" | "tailscale",
      {
        readonly label: string;
        readonly what: string;
        readonly url: string;
        readonly free: string;
      }
    >
  >;
};

export const agentRoutes: AgentRoutes = routesFile as AgentRoutes;

// ---------------------------------------------------------------------------
// Helpers

function os(context: PhaseContext): OsId | undefined {
  const value: string | undefined = context.answers.computer;
  return value === "windows" || value === "macos" || value === "linux"
    ? value
    : undefined;
}

function phone(context: PhaseContext): PhoneId | undefined {
  const value: string | undefined = context.answers.phone;
  return value === "iphone" || value === "android" ? value : undefined;
}

/**
 * The agent that works on the learner's own computer. Grok Bot runs on its
 * own cloud computer, so a Grok Bot learner does Phase 2 in Grok Build, which
 * the same plan includes (content/agent-routes.json, grok-bot notes).
 */
export function workAgent(context: PhaseContext): HarnessId | undefined {
  const agent: HarnessId | undefined = phaseAgent(context);
  return agent === "grok-bot" ? "grok-build" : agent;
}

function agentName(context: PhaseContext): string {
  const named = namedHarness(workAgent(context) ?? "other");
  return named ? named.label : "your agent";
}

const commandPattern: RegExp =
  /^(.*?):\s*((?:irm|curl|winget|claude|grok|codex|brew)\b[^,]*)$/;

/** An action, with a terminal command split out so the page can copy it. */
function action(text: string, link?: Action["link"]): Action {
  const match: RegExpExecArray | null = commandPattern.exec(text);
  const base: Action =
    match && match[1] !== undefined && match[2] !== undefined
      ? { text: `${match[1].trim()}:`, command: match[2].trim() }
      : { text };
  return link ? { ...base, link } : base;
}

const osMarks: Readonly<Record<OsId, BrandId>> = {
  windows: "windows",
  macos: "apple",
  linux: "linux",
};
const phoneMarks: Readonly<Record<PhoneId, BrandId>> = {
  iphone: "apple",
  android: "android",
};
/** "on Windows", "on your Mac": how a sentence names the computer. */
const osPhrases: Readonly<Record<OsId, string>> = {
  windows: "on Windows",
  macos: "on your Mac",
  linux: "on Linux",
};
const osLabels: Readonly<Record<OsId, string>> = {
  windows: "Windows",
  macos: "Mac",
  linux: "Linux",
};

/** The editor a learner's agent pairs with, as a brand mark. */
const editorMarks: Readonly<Record<NamedHarnessId, BrandId>> = {
  "claude-code": "vscode",
  "grok-bot": "cursor",
  "grok-build": "cursor",
  antigravity: "antigravity",
  codex: "vscode",
};

function agentMark(context: PhaseContext): readonly BrandId[] {
  const named = namedHarness(workAgent(context) ?? "other");
  return named ? [named.mark] : [];
}

function steps(texts: readonly string[]): Action[] {
  return texts.map((text: string): Action => action(text));
}

/** The learner's agent logo for a "Tell your agent" block. */
function sayMark(context: PhaseContext): { readonly mark?: BrandId } {
  const named = namedHarness(workAgent(context) ?? "other");
  return named ? { mark: named.mark } : {};
}

/** The first sentence of a fact, for a one-line note. */
function firstSentence(text: string): string {
  const end: number = text.search(/\.(\s|$)/);
  return end < 0 ? text : text.slice(0, end + 1);
}

function check(id: string, label: string, requirement: string): Check {
  return { id, label, requirement };
}

// ---------------------------------------------------------------------------
// Phase 2

const agentStep: PhaseStep = {
  phase: 2,
  key: "computer-agent",
  title: "Your agent on the computer",
  what: "Which agent will you use on your computer?",
  why: "Phase 2 happens on a computer. Your agent sets it up and builds your project there.",
  marks: ["claude", "grok-bot", "cursor", "antigravity", "codex"],
  marksFor: (context) => {
    if (phaseAgent(context) === "other") return [starterPackMark];
    const mark = agentMark(context);
    return mark.length > 0 ? mark : ["claude", "grok-bot", "antigravity"];
  },
  checks: [
    check(
      "p2-agent-ready",
      "My agent is installed on my computer and answered a message",
      "selected-agentic-harness",
    ),
  ],
  guideAnchor: "bring-your-progress-with-you",
  suggestions: [
    "Which agent should I use on my computer?",
    "What is the difference between a chatbot and an agent?",
    "Can I use a different agent than in Phase 1?",
  ],
  body: (context) => {
    const blocks: Block[] = [{ kind: "question", id: "agent" }];
    const picked: HarnessId | undefined = phaseAgent(context);
    const agent: HarnessId | undefined = workAgent(context);
    if (picked === undefined || agent === undefined) return blocks;
    if (agent === "other") {
      blocks.push({ kind: "note", tone: "info", text: otherAppNote });
      blocks.push({ kind: "question", id: "computer" });
      const computer: OsId | undefined = os(context);
      if (computer === undefined) return blocks;
      blocks.push({
        kind: "actions",
        title: `Set up your app ${osPhrases[computer]}`,
        marks: [osMarks[computer]],
        items: [
          { text: "Open your app on this computer." },
          { text: "Send it the message below." },
        ],
      });
      blocks.push({
        kind: "say",
        to: "Tell your agent",
        text: "Help me set you up on this computer and open a project folder. Tell me which folder you are working in. Do not change any files.",
      });
      return blocks;
    }
    const route: HarnessRoute = agentRoutes.harnesses[agent];
    blocks.push({
      kind: "note",
      tone: "info",
      text:
        picked === "grok-bot"
          ? "Grok Bot works on its own cloud computer, not yours. For Phase 2, use Grok Build on your computer. Your Premium plan includes it."
          : `Your plan: ${firstSentence(agentRoutes.harnesses[agent].plan)}`,
    });
    blocks.push({ kind: "question", id: "computer" });
    const computer: OsId | undefined = os(context);
    if (computer === undefined) return blocks;
    const install: InstallRoute | null = route.install[computer];
    if (install === null) {
      blocks.push({
        kind: "note",
        text: `${harnesses[agent].label} has no ${osLabels[computer]} app. Ask Starter Bot which agent to use instead.`,
      });
      return blocks;
    }
    blocks.push({
      kind: "actions",
      title: `Install ${harnesses[agent].label} ${osPhrases[computer]}`,
      marks: [harnesses[agent].mark, osMarks[computer]],
      source: {
        label: `${harnesses[agent].label} install page`,
        url: install.url,
        mark: harnesses[agent].mark,
      },
      items: [
        ...steps(install.steps),
        { text: "Send it this first message:", command: route.first_message },
      ],
    });
    if (agent === "claude-code" || agent === "codex" || agent === "grok-build")
      blocks.push({
        kind: "note",
        text: "No project folder yet? Make a new folder in Documents named starter-pack, and open that one.",
      });
    return blocks;
  },
};

const progressStep: PhaseStep = {
  phase: 2,
  key: "bring-progress",
  title: "Bring your progress",
  what: "Do you have your progress file from Phase 1?",
  why: "The file tells your agent what you already did, so it does not ask again.",
  marks: ["starter-pack"],
  marksFor: agentMark,
  checks: [],
  guideAnchor: "bring-your-progress-with-you",
  suggestions: [
    "What is a progress file?",
    "Where did my progress file go?",
    "What if I lost my progress file?",
  ],
  body: (context) => {
    const name: string = agentName(context);
    const blocks: Block[] = [{ kind: "question", id: "progress-file" }];
    const answer: string | undefined = context.answers["progress-file"];
    if (answer === "file")
      blocks.push({
        kind: "actions",
        title: `Give the file to ${name}`,
        items: [
          {
            text: "Find starter-progress.json. It is usually in your Downloads folder.",
          },
          { text: `Open ${name} and start a new conversation.` },
          { text: `Drag the file into the conversation, or attach it.` },
          { text: "Send the message below with it." },
        ],
      });
    if (answer === "text")
      blocks.push({
        kind: "actions",
        title: `Paste it into ${name}`,
        items: [
          { text: `Open ${name} and start a new conversation.` },
          { text: "Paste the text you copied." },
          { text: "Send the message below with it." },
        ],
      });
    if (answer === "none")
      blocks.push({
        kind: "actions",
        title: "Tell your agent what you did",
        items: [
          { text: `Open ${name} and start a new conversation.` },
          {
            text: "Send the message below. Your agent asks what you finished and makes a new file with you.",
          },
        ],
      });
    if (answer !== undefined)
      blocks.push({
        kind: "say",
        to: `Tell ${name}`,
        ...sayMark(context),
        text: "Help me start Phase 2 of Starter Pack.",
      });
    return blocks;
  },
};

const setupStep: PhaseStep = {
  phase: 2,
  key: "computer-setup",
  title: "Set up your computer",
  what: "Your agent installs the tools for building apps. You approve them once.",
  why: "Every tool here is free. Your agent checks each one works before it moves on.",
  marks: ["git", "github", "python", "vscode"],
  marksFor: (context) => {
    const agent: HarnessId | undefined = workAgent(context);
    const computer: OsId | undefined = os(context);
    return [
      ...(computer ? [osMarks[computer]] : []),
      ...(agent && agent !== "other" ? [editorMarks[agent]] : ["vscode"]),
      "git",
      "python",
    ];
  },
  checks: [
    check(
      "p2-editor-opens",
      "My editor opens my project folder",
      "computer-setup",
    ),
    check(
      "p2-setup-passed",
      "My agent says Computer Setup is complete",
      "computer-setup",
    ),
  ],
  guideAnchor: "complete-computer-setup",
  suggestions: [
    "What does Computer Setup install?",
    "Why does my computer ask for my password?",
    "Setup stopped halfway. What do I do?",
  ],
  body: (context) => {
    const name: string = agentName(context);
    const agent: HarnessId | undefined = workAgent(context);
    const routed: NamedHarnessId | undefined =
      agent && agent !== "other" ? agent : undefined;
    const editor = routed ? agentRoutes.harnesses[routed].editor : undefined;
    return [
      {
        kind: "say",
        to: `Tell ${name}`,
        ...sayMark(context),
        text: "Run Starter Pack Computer Setup.",
      },
      {
        kind: "tools",
        title: "What it sets up",
        items: [
          {
            mark: routed ? editorMarks[routed] : "vscode",
            label: editor?.label ?? "An editor",
            what:
              editor?.why ?? "A program for looking at your project’s files.",
          },
          {
            mark: "git",
            label: "Git",
            what: "Saves every change to your files, so nothing is lost.",
          },
          {
            mark: "github",
            label: "GitHub for your computer",
            what: "Lets your agent save your work to GitHub.",
          },
          {
            mark: "python",
            label: "Python and Node.js",
            what: "Run the apps your agent builds.",
          },
          {
            mark: "tailscale",
            label: "Tailscale",
            what: "A private link between your computer and phone.",
          },
        ],
      },
      {
        kind: "actions",
        title: "What happens next",
        items: [
          { text: `${name} looks at your computer and lists what it needs.` },
          { text: "Read the list, then tell it yes." },
          {
            text: "When a window asks you to sign in or allow a change, do it yourself.",
          },
          {
            text: "If it asks you to restart, restart. Then say: Continue Computer Setup.",
          },
        ],
      },
      {
        kind: "note",
        text: "Your computer may ask for its own password. Type it in that window, never in the chat.",
      },
    ];
  },
};

const saveStep: PhaseStep = {
  phase: 2,
  key: "progress-repository",
  title: "Save your progress on GitHub",
  what: "Your agent makes a private repository: a folder on GitHub that only you can see.",
  why: "Your progress stays safe if your computer breaks, and every change is kept.",
  marks: ["github"],
  checks: [
    check(
      "p2-repo-private",
      "I see my progress repository on GitHub, marked Private",
      "private-progress-repository",
    ),
  ],
  guideAnchor: "save-progress-to-your-private-repository",
  suggestions: [
    "What is a repository?",
    "Why does it have to be private?",
    "How do I find it in GitHub Mobile?",
  ],
  body: (context) => [
    {
      kind: "say",
      to: `Tell ${agentName(context)}`,
      ...sayMark(context),
      text: "Save my Starter Pack progress to a private GitHub repository.",
    },
    {
      kind: "actions",
      title: "Check it yourself",
      marks: ["github"],
      items: [
        { text: "If a GitHub page asks you to sign in or approve, do it." },
        { text: "Open GitHub Mobile on your phone and tap Repositories." },
        {
          text: "Open the new repository. It shows a lock and the word Private.",
        },
      ],
    },
  ],
};

const networkStep: PhaseStep = {
  phase: 2,
  key: "phone-and-computer",
  title: "Connect your phone and computer",
  what: "What kind of phone do you have?",
  why: "Next, put Tailscale on your phone and computer. It makes a private link between your own devices.",
  marks: ["tailscale"],
  marksFor: (context) => {
    const device: PhoneId | undefined = phone(context);
    return ["tailscale", ...(device ? [phoneMarks[device]] : [])];
  },
  checks: [
    check(
      "p2-tailscale-computer",
      "Tailscale is on and signed in on my computer",
      "tailscale-network",
    ),
    check(
      "p2-tailscale-phone",
      "Tailscale is on and signed in on my phone",
      "tailscale-network",
    ),
    check(
      "p2-tailscale-both",
      "My phone and computer each show the other in Tailscale",
      "tailscale-network",
    ),
  ],
  guideAnchor: "connect-and-exchange-a-file",
  suggestions: [
    "What is Tailscale, in plain words?",
    "Is Tailscale free?",
    "My phone does not see my computer. What now?",
  ],
  body: (context) => {
    const blocks: Block[] = [{ kind: "question", id: "phone" }];
    const device: PhoneId | undefined = phone(context);
    const computer: OsId | undefined = os(context);
    if (device === undefined) return blocks;
    const ts = agentRoutes.tailscale;
    blocks.push({
      kind: "actions",
      title: "Install Tailscale",
      marks: ["tailscale"],
      items: [
        {
          text: `On your ${computer ? osLabels[computer] : "computer"}, ask ${agentName(context)} to install Tailscale, or download it.`,
          link: {
            label: "Download Tailscale",
            url: ts.download[computer ?? "windows"],
            mark: "tailscale",
          },
        },
        {
          text: `On your ${device === "iphone" ? "iPhone" : "Android phone"}, install Tailscale from the ${device === "iphone" ? "App Store" : "Play Store"}.`,
          link: {
            label: "Get the phone app",
            url: ts.download[device],
            mark: phoneMarks[device],
          },
        },
        ...ts.steps.slice(2).map((text: string): Action => action(text)),
      ],
    });
    return blocks;
  },
};

const filesStep: PhaseStep = {
  phase: 2,
  key: "send-files",
  title: "Send a file both ways",
  what: "Send a small file from your phone to your computer, then one back.",
  why: "You will often move photos, notes and results between them. Now you know it works.",
  marks: ["tailscale"],
  marksFor: (context) => {
    const device: PhoneId | undefined = phone(context);
    return ["tailscale", ...(device ? [phoneMarks[device]] : [])];
  },
  checks: [
    check(
      "p2-file-to-computer",
      "My agent found and read the file from my phone",
      "phone-to-computer-file",
    ),
    check(
      "p2-file-to-phone",
      "I opened the file my computer sent to my phone",
      "computer-to-phone-file",
    ),
  ],
  guideAnchor: "connect-and-exchange-a-file",
  suggestions: [
    "Where does the file go on my computer?",
    "What kind of file should I send?",
    "The file did not arrive. What now?",
  ],
  body: (context) => {
    const ts = agentRoutes.tailscale;
    const device: PhoneId = phone(context) ?? "iphone";
    const computer: "windows" | "macos" =
      os(context) === "macos" ? "macos" : "windows";
    const name: string = agentName(context);
    return [
      {
        kind: "note",
        tone: "info",
        text: "First, turn on file sending: on the Tailscale website, open the admin console, then General settings, and turn on Send Files.",
        link: {
          label: "Tailscale’s file sending page",
          url: "https://tailscale.com/docs/features/taildrop",
          mark: "tailscale",
        },
      },
      {
        kind: "actions",
        title: "From your phone to your computer",
        marks: [phoneMarks[device], "tailscale"],
        items: [
          {
            text: "Write a short note, or take a photo of something harmless.",
          },
          ...ts.send_to_computer[device].map(
            (text: string): Action => ({ text }),
          ),
        ],
      },
      {
        kind: "say",
        to: `Tell ${name}`,
        ...sayMark(context),
        text: "I sent you a file from my phone with Tailscale. Find it and tell me what it says.",
      },
      {
        kind: "note",
        text: `On ${computer === "macos" ? "a Mac" : "Windows"}, it arrives in: ${ts.where_files_arrive[computer]}`,
      },
      {
        kind: "actions",
        title: "From your computer to your phone",
        marks: [osMarks[computer], "tailscale"],
        items: [
          { text: `Ask ${name} to make a short text file for you.` },
          ...ts.send_to_phone[computer].map(
            (text: string): Action => ({ text }),
          ),
          { text: "Open the file on your phone." },
        ],
      },
    ];
  },
};

const remoteStep: PhaseStep = {
  phase: 2,
  key: "phone-control",
  title: "Talk to your agent from your phone",
  what: "Send your agent on the computer a message from your phone.",
  why: "Your agent keeps working while you are away. Your phone checks in and gives the next task.",
  marks: ["claude", "antigravity", "codex"],
  marksFor: (context) => {
    const device: PhoneId | undefined = phone(context);
    if (phaseAgent(context) === "other")
      return [starterPackMark, ...(device ? [phoneMarks[device]] : [])];
    return [...agentMark(context), ...(device ? [phoneMarks[device]] : [])];
  },
  checks: [
    check(
      "p2-phone-control",
      "My phone sent my agent a message, and it answered on my computer",
      "verified-phone-connection",
    ),
  ],
  guideAnchor: "connect-and-exchange-a-file",
  suggestions: [
    "Does my computer have to stay on?",
    "Is this the same as the chat app on my phone?",
    "It does not connect. What do I check?",
  ],
  body: (context) => {
    const agent: HarnessId | undefined = workAgent(context);
    if (agent === undefined)
      return [
        {
          kind: "note",
          text: "Pick your agent on the first Phase 2 step to see how its phone control works.",
          link: { label: "Pick your agent", url: "/phase-2/computer-agent" },
        },
      ];
    if (agent === "other")
      return [
        {
          kind: "actions",
          title: "Reach your agent from your phone",
          items: [
            {
              text: "Ask your agent how to send it a message from your phone.",
            },
            { text: "Send the message below from your phone." },
          ],
        },
        {
          kind: "say",
          to: "From your phone, send",
          text: "Hi from my phone. What folder are you working in?",
        },
        {
          kind: "note",
          text: "A chat in the phone app is not the same thing. The answer has to come from the agent on your computer.",
        },
      ];
    const route: HarnessRoute = agentRoutes.harnesses[agent];
    return [
      {
        kind: "note",
        tone: "info",
        text: `On your phone: ${route.remote.phone}`,
      },
      {
        kind: "actions",
        title: route.remote.label,
        marks: [harnesses[agent].mark],
        source: {
          label: `${route.remote.label} instructions`,
          url: route.remote.url,
          mark: harnesses[agent].mark,
        },
        items: steps(route.remote.steps),
      },
      {
        kind: "say",
        to: "From your phone, send",
        text: "Hi from my phone. What folder are you working in?",
      },
      {
        kind: "note",
        text: "A chat in the phone app is not the same thing. The answer has to come from the agent on your computer.",
      },
    ];
  },
};

/** Devin's own projects, as proof that a small idea goes a long way. */
const devinProjects: Extract<Block, { kind: "examples" }>["items"] = [
  {
    label: "Song2Vid",
    what: "Turns one song and one image into a video, on Mac and Windows.",
    story:
      "Small enough to finish in Phase 2. It went on through Phase 3: agents can now run it as a command.",
    url: "https://song2vid.pages.dev/",
    icon: "music",
  },
  {
    label: "Resample Studio",
    what: "Changes pitch and speed together, the way tape does, with one knob.",
    story:
      "A small app in Phase 1, rebuilt in Phase 2, and now a released app for Windows, Mac, Linux and Android.",
    url: "https://resample.uppercut-labs.com/",
    icon: "music",
  },
  {
    label: "Daily Combo Trials",
    what: "Picks one fighting game, one character and one combo to practice each day.",
    story:
      "A Phase 2 generator built from a game collection Devin already had.",
    url: "https://daily-combo-trials.vercel.app/",
    icon: "sprout",
  },
];

/**
 * The words that start Phase 2's build: the learner's idea and a request to
 * plan it with Grill to Build. Grill to Build is not a choice: Quick Build is
 * only for a learner who asks for it (skills/grill-to-build, skills/quick-build).
 */
export function projectPrompt(
  start: string | undefined,
  idea: string | undefined,
): string {
  const plan: string =
    "Plan it with me using Grill to Build (https://starter.uppercut-labs.com/skills/grill-to-build), and build nothing until I say go.";
  return start === "phase-1-app"
    ? `My Phase 2 project: grow my Phase 1 app. Next it should: ${idea || "(say what it should do)"}. ${plan}`
    : `My Phase 2 project idea: ${idea || "(say your idea)"}. ${plan}`;
}

const ideaStep: PhaseStep = {
  phase: 2,
  key: "project-idea",
  title: "Pick your project",
  what: "Do you already have an idea for your project?",
  why: "You bring the idea. Your agent brings the know-how to build it, so you can keep using it.",
  marks: ["starter-pack"],
  checks: [],
  guideAnchor: "design-and-create-your-project",
  suggestions: [
    "Is my idea too big for Phase 2?",
    "What questions will my agent ask about my idea?",
    "Should I grow my Phase 1 app or start fresh?",
  ],
  body: (context) => {
    const name: string = agentName(context);
    const start: string | undefined = context.answers["project-start"];
    const blocks: Block[] = [{ kind: "question", id: "project-start" }];
    if (start === "ideas")
      blocks.push({ kind: "question", id: "project-kind" });
    const ready: boolean =
      start === "own" ||
      start === "phase-1-app" ||
      (start === "ideas" && context.answers["project-kind"] !== undefined);
    if (ready) {
      blocks.push({
        kind: "text",
        id: "project-idea",
        label:
          start === "phase-1-app"
            ? "What should your app do next?"
            : "Say your idea in one sentence",
        placeholder:
          start === "phase-1-app"
            ? "Remember my last five dinners"
            : "Turns my voice memos into song ideas",
      });
      const idea: string | undefined = context.texts["project-idea"]?.trim();
      blocks.push(
        {
          kind: "note",
          tone: "info",
          text: "You do not need to know how to build it. Your agent plans it with you in a short interview, and a clear idea means fewer questions.",
        },
        {
          kind: "say",
          to: `Tell ${name}`,
          ...sayMark(context),
          text: projectPrompt(start, idea),
        },
        {
          kind: "actions",
          title: "While your agent plans it",
          items: [
            {
              text: "Your agent asks a few short questions at a time. Answer in your own words.",
            },
            { text: "If a question is unclear, say: Wait, what?" },
            { text: "When it shows the plan, read it and ask for changes." },
            {
              text: "When the plan is right, say: go. Nothing is built before that.",
            },
          ],
        },
      );
    }
    blocks.push({
      kind: "examples",
      title: "Projects Devin started this way",
      items: devinProjects,
    });
    return blocks;
  },
};

const buildStep: PhaseStep = {
  phase: 2,
  key: "project-build",
  title: "Build it",
  what: "Your agent builds the plan. You try the main thing yourself.",
  why: "You decide if it works. Your agent fixes what you tell it.",
  marks: ["starter-pack"],
  marksFor: agentMark,
  checks: [
    check(
      "p2-build-works",
      "My agent built my project, and its main thing works",
      "quick-build",
    ),
  ],
  guideAnchor: "build-and-put-it-online",
  suggestions: [
    "How do I open my project to try it?",
    "It does not work. What do I tell my agent?",
    "How long does building take?",
  ],
  body: (context) => {
    const name: string = agentName(context);
    const blocks: Block[] = [
      {
        kind: "actions",
        title: "Build and try it",
        items: [
          {
            text: `When ${name} says the build is done, ask it how to open the app.`,
          },
          {
            text: "Open it and do the main thing, the way you would every day.",
          },
          { text: "Tell your agent what happened, in your own words." },
        ],
      },
      { kind: "question", id: "build-works" },
    ];
    if (context.answers["build-works"] === "not-yet")
      blocks.push({
        kind: "say",
        to: `Tell ${name}`,
        ...sayMark(context),
        text: "I tried the main thing and this happened: (say what you saw). Please fix it, then tell me how to try again.",
      });
    if (context.answers["build-works"] === "yes")
      blocks.push({
        kind: "note",
        tone: "done",
        text: "It works. Next, put it online.",
      });
    return blocks;
  },
};

/**
 * Tailscale (Internal): the project stays on the learner's computer and
 * Tailscale Serve gives it a link only their own devices can open. Never
 * Funnel, which would make it public.
 */
function privateBlocks(context: PhaseContext): readonly Block[] {
  const name: string = agentName(context);
  const deploy = agentRoutes.deploy.tailscale;
  return [
    {
      kind: "note",
      tone: "info",
      text: `${deploy.what} ${deploy.free}`,
      link: {
        label: "About Tailscale Serve",
        url: deploy.url,
        mark: "tailscale",
      },
    },
    {
      kind: "say",
      to: `Tell ${name}`,
      ...sayMark(context),
      text: "Keep my project running on this computer and share it privately with Tailscale Serve, only with my own devices. Do not use Funnel. Then give me the private link.",
    },
    {
      kind: "actions",
      title: "Check the private app",
      marks: ["tailscale"],
      items: [
        { text: "Keep your computer on and Tailscale connected." },
        {
          text: "On your phone, turn Tailscale on, then open the private link.",
        },
        { text: "Do the main thing again. A page that loads is not enough." },
        {
          text: "Turn Tailscale off on your phone. The link stops working: only your devices can open it.",
        },
      ],
    },
    {
      kind: "link",
      id: "project-url",
      label: "What is its private link?",
    },
  ];
}

const liveStep: PhaseStep = {
  phase: 2,
  key: "project-live",
  title: "Put it online",
  what: "Where should your project run?",
  why: "Online, anyone with the link can use it. Private, it stays on your computer and only your devices can open it.",
  marks: ["cloudflare", "vercel", "tailscale"],
  marksFor: (context) => {
    const host: string | undefined = context.answers.host;
    return host === "vercel" || host === "cloudflare" || host === "tailscale"
      ? [host]
      : ["cloudflare", "vercel", "tailscale"];
  },
  checks: [
    check(
      "p2-live-works",
      "I opened its link on my phone, and the main thing works there",
      "live-deployment",
    ),
  ],
  guideAnchor: "build-and-put-it-online",
  suggestions: [
    "Does putting it online cost money?",
    "Should my project be public or private?",
    "Why try it again on the live link?",
  ],
  body: (context) => {
    const name: string = agentName(context);
    const blocks: Block[] = [{ kind: "question", id: "host" }];
    const host: string | undefined = context.answers.host;
    if (host === "tailscale") return [...blocks, ...privateBlocks(context)];
    if (host !== "cloudflare" && host !== "vercel") return blocks;
    const deploy = agentRoutes.deploy[host];
    blocks.push(
      {
        kind: "note",
        tone: "info",
        text: `${deploy.what} ${deploy.free}`,
        link: { label: `About ${deploy.label}`, url: deploy.url, mark: host },
      },
      {
        kind: "say",
        to: `Tell ${name}`,
        ...sayMark(context),
        text: `Put my project online with ${deploy.label}, then give me the live link.`,
      },
      {
        kind: "actions",
        title: "Check the live app",
        items: [
          { text: "Open the live link on your phone." },
          { text: "Do the main thing again. A page that loads is not enough." },
        ],
      },
      {
        kind: "link",
        id: "project-url",
        label: "What is its link?",
        share: "Starter Pack may share my project",
      },
    );
    return blocks;
  },
};

const finalSaveStep: PhaseStep = {
  phase: 2,
  key: "final-save",
  title: "Save your finished work",
  what: "Your agent saves your finished project and progress to GitHub one last time.",
  why: "Phase 2 is done when your work is safe on GitHub, not only on your computer.",
  marks: ["github"],
  checks: [
    check(
      "p2-final-save",
      "My agent says the final save reached GitHub",
      "final-progress-save",
    ),
  ],
  guideAnchor: "finish-with-something-you-can-return-to",
  suggestions: [
    "What gets saved?",
    "The save failed. Did I lose my work?",
    "What will Phase 3 add to my project?",
  ],
  body: (context) => [
    {
      kind: "say",
      to: `Tell ${agentName(context)}`,
      ...sayMark(context),
      text: "Save my finished Phase 2 work and progress to GitHub, and check that it arrived.",
    },
    {
      kind: "note",
      text: "If the save fails, your work is still on your computer. Ask your agent to try again.",
    },
  ],
};

// ---------------------------------------------------------------------------
// Phase 3

type LevelId = "discoverable" | "operable" | "connected" | "native";
type LaneId = "cli" | "api";

function level(context: PhaseContext): LevelId | undefined {
  const value: string | undefined = context.answers["p3-level"];
  return value === "discoverable" ||
    value === "operable" ||
    value === "connected" ||
    value === "native"
    ? value
    : undefined;
}

function lane(context: PhaseContext): LaneId | undefined {
  const value: string | undefined = context.answers["p3-lane"];
  return value === "cli" || value === "api" ? value : undefined;
}

const levelChecks: Readonly<Record<string, Check>> = {
  discoverable: check(
    "p3-website-ready",
    "Another agent answered a question from my site and linked to it",
    "agent-ready-website",
  ),
  cli: check(
    "p3-command-works",
    "A real agent ran my command, and a wrong input failed clearly",
    "agent-cli",
  ),
  api: check(
    "p3-api-works",
    "A real agent called my API, and a wrong request failed clearly",
    "agent-api",
  ),
  connected: check(
    "p3-mcp-works",
    "My assistant used my MCP tool, and a denied call stayed denied",
    "agent-mcp",
  ),
  native: check(
    "p3-native-works",
    "A real agent used my Agent Native command, API or tool, and a denied call stayed denied",
    "agent-native-package",
  ),
};

function levelCheck(context: PhaseContext): Check | undefined {
  const chosen: LevelId | undefined = level(context);
  if (chosen === "operable") {
    const picked: LaneId | undefined = lane(context);
    return picked ? levelChecks[picked] : undefined;
  }
  return chosen ? levelChecks[chosen] : undefined;
}

const levelExamples: Readonly<
  Record<
    LevelId | LaneId,
    { readonly title: string; readonly items: readonly Action[] }
  >
> = {
  discoverable: {
    title: "Try Song2Vid’s site with an agent",
    items: [
      {
        text: "Open Song2Vid’s site. Its pages are easy for an agent to read.",
        link: { label: "Song2Vid", url: "https://song2vid.pages.dev/" },
      },
      {
        text: "Ask your agent a question about Song2Vid, and ask for the link it used.",
      },
      {
        text: "Read the lesson with your agent.",
        link: { label: "Level 1 lesson", url: "/phases/3/agent-ready-website" },
      },
    ],
  },
  operable: { title: "", items: [] },
  cli: {
    title: "Try the song2vid command",
    items: [
      {
        text: "Read the command lesson with your agent. It uses Song2Vid’s real command.",
        link: { label: "Command lesson", url: "/phases/3/agent-cli" },
      },
      {
        text: "Ask your agent to run the command’s help and explain what it shows.",
      },
    ],
  },
  api: {
    title: "Try Perfect Playlist’s web API",
    items: [
      {
        text: "Read the web API lesson with your agent. It uses Perfect Playlist.",
        link: { label: "Web API lesson", url: "/phases/3/agent-api" },
      },
      {
        text: "Ask your agent to call the web API and show you the answer.",
      },
    ],
  },
  connected: {
    title: "Connect a working MCP server first",
    items: [
      {
        text: "Give your agent the workshop guide.",
        link: {
          label: "MCP workshop",
          url: "/examples/mcp-tool-library/README.md",
          mark: "mcp",
        },
      },
      {
        text: "Add EditBay’s server: https://editbay.uppercut-labs.com/mcp. It needs no account.",
      },
      { text: "Ask your assistant to list EditBay’s tools." },
    ],
  },
  native: {
    title: "Run the Agent Native example",
    items: [
      {
        text: "Give your agent the example’s guide.",
        link: {
          label: "Agent Native example",
          url: "/artifacts/agent-native-example/README.md",
        },
      },
      { text: "Ask it to run the example’s command and its web API." },
      { text: "Watch a denied call stay denied on both." },
    ],
  },
};

const p3ProjectStep: PhaseStep = {
  phase: 3,
  key: "agent-project",
  title: "Choose your project",
  what: "Which project will you work on?",
  why: "In Phase 3 you make a project agent native, so AI agents can find, read and use it.",
  marks: ["starter-pack"],
  marksFor: agentMark,
  checks: [
    check(
      "p3-project-chosen",
      "I picked a project and told my agent what an agent should do with it",
      "phase-3-project",
    ),
  ],
  guideAnchor: "choose-your-project",
  suggestions: [
    "What does agent native mean?",
    "Which of my projects fits best?",
    "What will Phase 3 add to my project?",
  ],
  body: (context) => {
    const blocks: Block[] = [{ kind: "question", id: "p3-project" }];
    if (context.answers["p3-project"] === undefined) return blocks;
    blocks.push({
      kind: "text",
      id: "p3-goal",
      label: "What should an agent be able to do with it?",
      placeholder: "Tell me today’s challenge",
    });
    const goal: string | undefined = context.texts["p3-goal"]?.trim();
    blocks.push({
      kind: "say",
      to: `Tell ${agentName(context)}`,
      ...sayMark(context),
      text: `Start Phase 3 of Starter Pack with ${context.answers["p3-project"] === "new" ? "a new project" : "my project"}. An agent should be able to: ${goal || "(say what an agent should do)"}`,
    });
    return blocks;
  },
};

const p3LevelStep: PhaseStep = {
  phase: 3,
  key: "agent-level",
  title: "Choose a level",
  what: "What should an agent be able to do with your project?",
  why: "Pick one level. One verified level finishes Phase 3, and you can add more later.",
  marks: ["mcp"],
  marksFor: (context) =>
    level(context) === "connected" ? ["mcp"] : ["mcp", "starter-pack"],
  checks: [],
  guideAnchor: "choose-what-an-agent-should-do",
  suggestions: [
    "Which level fits my project?",
    "What is MCP, in plain words?",
    "What is the difference between a command and a web API?",
  ],
  body: (context) => {
    const blocks: Block[] = [{ kind: "question", id: "p3-level" }];
    const chosen: LevelId | undefined = level(context);
    if (chosen === "operable") blocks.push({ kind: "question", id: "p3-lane" });
    if (chosen === "discoverable")
      blocks.push({
        kind: "note",
        text: "Level 1 is a good start, but it does not finish Phase 3 alone. Add a level 2, 3 or 4 action to finish.",
      });
    if (chosen === "native")
      blocks.push({
        kind: "note",
        text: "Level 4 describes each action once and serves it as a command, a web API and an MCP server. If you need only one of those, Level 2 or 3 takes less setup.",
      });
    return blocks;
  },
};

const p3ExampleStep: PhaseStep = {
  phase: 3,
  key: "agent-example",
  title: "Try a working example",
  what: "Use a real example with your agent before you change your own project.",
  why: "Seeing one that works shows you what done looks like.",
  marks: ["starter-pack"],
  marksFor: (context) =>
    level(context) === "connected" ? ["mcp"] : ["starter-pack"],
  checks: [],
  guideAnchor: "choose-what-an-agent-should-do",
  suggestions: [
    "What should I look for in the example?",
    "The example did not run. What now?",
    "How is my project different?",
  ],
  body: (context) => {
    const chosen: LevelId | undefined = level(context);
    if (chosen === undefined)
      return [
        {
          kind: "note",
          text: "Choose a level first, and this page shows its example.",
          link: { label: "Choose a level", url: "/phase-3/agent-level" },
        },
      ];
    const key: LevelId | LaneId =
      chosen === "operable" ? (lane(context) ?? "cli") : chosen;
    const example = levelExamples[key];
    return [{ kind: "actions", title: example.title, items: example.items }];
  },
};

/** What the learner's level asks the agent to build, in the copy prompt. */
const planAsks: Readonly<Record<LevelId | LaneId, string>> = {
  discoverable:
    "so agents can find and read it. Use Prerender for Agents (https://starter.uppercut-labs.com/skills/prerender-for-agents) and the Level 1 site checks (https://starter.uppercut-labs.com/phases/3/agent-ready-website).",
  operable:
    "so my agents can use it. Give it a command or a web API with its most useful actions.",
  cli: "so my agents can use it. Give it a command with its most useful actions (https://starter.uppercut-labs.com/phases/3/agent-cli).",
  api: "so my agents can use it. Give it a web API with its most useful actions (https://starter.uppercut-labs.com/phases/3/agent-api).",
  connected:
    "so I can use it from my assistant. Give it an MCP server with its most useful tools (https://starter.uppercut-labs.com/examples/mcp-tool-library/README.md).",
  native:
    "so agents can use it anywhere. Use Uppercut Agent Native (https://starter.uppercut-labs.com/artifacts/agent-native-example/README.md) for its most useful actions.",
};

/** The plan prompt: the learner's level, then what they said an agent should do. */
export function planPrompt(context: PhaseContext): string {
  const chosen: LevelId | undefined = level(context);
  const key: LevelId | LaneId | undefined =
    chosen === "operable" ? (lane(context) ?? "operable") : chosen;
  const goal: string | undefined = context.texts["p3-goal"]?.trim();
  return [
    `Help me make my project agent native ${key ? planAsks[key] : "so my agents can use it. Recommend the most useful way to do it."}`,
    goal ? `An agent should be able to: ${goal.replace(/[.!]$/, "")}.` : "",
    "Plan it first, and build nothing until I say go.",
  ]
    .filter((part) => part.length > 0)
    .join(" ");
}

const p3PlanStep: PhaseStep = {
  phase: 3,
  key: "agent-plan",
  title: "Plan it with your agent",
  what: "Ask your agent to make your project agent native, in the most useful way for your level.",
  why: "Your agent knows your project. Ask for its best plan, then read it before anything is built.",
  marks: ["starter-pack"],
  marksFor: agentMark,
  checks: [],
  guideAnchor: "plan-it-with-your-agent",
  suggestions: [
    "What would agents find most useful in my project?",
    "What should a wrong input do?",
    "Does it need a sign-in?",
  ],
  body: (context) => [
    {
      kind: "say",
      to: `Tell ${agentName(context)}`,
      ...sayMark(context),
      text: planPrompt(context),
    },
    {
      kind: "actions",
      title: "While you plan",
      items: [
        {
          text: "Tell your agent what you use your project for most. Those make the best actions.",
        },
        { text: "Keep passwords and keys out of the project’s files." },
        { text: "Read the plan, then say: go." },
      ],
    },
  ],
};

const p3BuildStep: PhaseStep = {
  phase: 3,
  key: "agent-build",
  title: "Build it and test it with a real agent",
  what: "Your agent builds it. Then a real agent uses it, and a wrong input fails clearly.",
  why: "Phase 3 is done when a real agent uses it, not when the code exists.",
  marks: ["starter-pack"],
  marksFor: agentMark,
  checks: Object.values(levelChecks),
  checksFor: (context) => {
    const picked: Check | undefined = levelCheck(context);
    return picked ? [picked] : [];
  },
  guideAnchor: "prove-it-with-a-real-client",
  suggestions: [
    "How do I test it with a real agent?",
    "What counts as a clear failure?",
    "What gets saved in my progress file?",
  ],
  body: (context) => {
    const name: string = agentName(context);
    if (levelCheck(context) === undefined)
      return [
        {
          kind: "note",
          text: "Choose a level first, and this page shows its check.",
          link: { label: "Choose a level", url: "/phase-3/agent-level" },
        },
      ];
    return [
      {
        kind: "actions",
        title: "Prove it works",
        items: [
          { text: "Say go, and let your agent build it." },
          {
            text: "Have a real agent or app use it. A description of the call does not count.",
          },
          { text: "Check the answer is what you expected." },
          {
            text: "Try one wrong input or a denied request. It must fail with a clear message.",
          },
        ],
      },
      {
        kind: "say",
        to: `Tell ${name}`,
        ...sayMark(context),
        text: "Record my Phase 3 check in my progress file: which client ran it, what it called, and whether each check passed.",
      },
    ];
  },
};

const p3ReleaseStep: PhaseStep = {
  phase: 3,
  key: "agent-release",
  title: "Release it (optional)",
  what: "Do you want other people to install it?",
  why: "A release has a version number, install steps and a working example.",
  marks: ["github", "npm", "pypi"],
  optional: true,
  checks: [],
  guideAnchor: "release-something-another-person-can-install",
  suggestions: [
    "What is a release?",
    "Should I use npm or PyPI?",
    "Can I skip this?",
  ],
  body: (context) => {
    const blocks: Block[] = [{ kind: "question", id: "p3-release" }];
    const answer: string | undefined = context.answers["p3-release"];
    if (answer === "yes")
      blocks.push(
        {
          kind: "tools",
          title: "Where people install from",
          items: [
            {
              mark: "npm",
              label: "npm",
              what: "For JavaScript and Node.js projects.",
            },
            { mark: "pypi", label: "PyPI", what: "For Python projects." },
            {
              mark: "github",
              label: "GitHub Releases",
              what: "For apps people download.",
            },
          ],
        },
        {
          kind: "say",
          to: `Tell ${agentName(context)}`,
          ...sayMark(context),
          text: "Help me release version 1.0.0 with install steps and a working example. Test the install outside this project folder first.",
        },
      );
    if (answer === "no")
      blocks.push({
        kind: "note",
        text: "That is fine. Phase 3 does not need a release.",
      });
    return blocks;
  },
};

const p3HomeStep: PhaseStep = {
  phase: 3,
  key: "agent-home",
  title: "Give it a home (optional)",
  what: "Put your project on a page people can find, and link it from your portfolio.",
  why: "A home page helps people use it and shows employers what you built.",
  marks: ["cloudflare"],
  optional: true,
  checks: [],
  guideAnchor: "give-the-release-a-home",
  suggestions: [
    "Do I need my own web address?",
    "What goes on the home page?",
    "How do I add it to my portfolio?",
  ],
  body: (context) => [
    {
      kind: "actions",
      title: "Make its home page",
      items: [
        { text: "Say what problem it solves, in one sentence." },
        {
          text: "Add a screenshot, the install or use steps, and a link to the source.",
        },
        { text: "Link it from your portfolio, with what you built and why." },
      ],
    },
    {
      kind: "say",
      to: `Tell ${agentName(context)}`,
      ...sayMark(context),
      text: "Help me make a home page for my project with a screenshot, how to use it, and a source link.",
    },
    {
      kind: "link",
      id: "p3-url",
      label: "What is its link?",
      share: "Starter Pack may share my project",
    },
  ],
};

export const phase2Steps: readonly PhaseStep[] = [
  agentStep,
  progressStep,
  setupStep,
  saveStep,
  networkStep,
  filesStep,
  remoteStep,
  ideaStep,
  buildStep,
  liveStep,
  finalSaveStep,
];

export const phase3Steps: readonly PhaseStep[] = [
  p3ProjectStep,
  p3LevelStep,
  p3ExampleStep,
  p3PlanStep,
  p3BuildStep,
  p3ReleaseStep,
  p3HomeStep,
];

export const phaseSteps: readonly PhaseStep[] = [
  ...phase2Steps,
  ...phase3Steps,
];
