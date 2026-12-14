// The guided chat's system prompt and the only list of tools it offers.
// Pure: no React, no network, no filesystem. chat.ts runs update_progress;
// this module only declares the tool and builds the request text.

import type { PromptStep } from "./flow";
import type {
  ClaudeCacheControl,
  ClaudeContentBlock,
  ClaudeMessageParam,
  ClaudeTextBlock,
  ClaudeTool,
} from "./lib/claude";

const ephemeral: ClaudeCacheControl = { type: "ephemeral" };
const secretsRule: string =
  "Never ask for passwords, verification codes, or recovery details.";
/**
 * What each provider's own pages say, read 2026-12-05. The bot answers
 * provider questions from these lines and links the source; it does not guess
 * past them. Update the date and the lines together.
 */
export const providerFacts: string = [
  "Provider facts (from each provider's own pages, read 2026-12-05). Use these instead of guessing; link the source when you rely on one; if a question goes past them, say what the page covers and send the learner to it.",
  "Devin's order of preference: 1 Claude (Anthropic), 2 Grok Bot and Grok Build (xAI), 3 Antigravity (Google), 4 ChatGPT and Codex (OpenAI). Every learner is expected to have one paid plan. A learner can choose Other for an app this course does not list, such as Muse or OpenCode. Some Starter Pack features may not be supported in that app. Do not invent steps for that app. Tell them to ask their agent directly as they go.",
  "Each plan includes a chatbot app (Claude, Grok, Gemini, ChatGPT) and something that does more: a harness (Claude Code, Grok Build, Antigravity, Codex) or, for Grok, Grok Bot, an agent with its own cloud computer. Both kinds run on the computer and the phone, so never describe them as a computer product and a phone product. Teach the difference: a harness works in the project's files, runs commands and keeps going on long tasks, so it can do far more than a chatbot. Encourage moving into the harness; starting in the chatbot is fine for a learner who prefers it. Devin explains this in his short, You might already pay for an AI agent: https://www.youtube.com/shorts/ODUa4NkN6Sc",
  "- Anthropic, Claude Pro: $20 a month, or $17 a month billed yearly. Includes the Claude phone app, Claude Code on the computer, Claude Code on the web (cloud sessions, needs GitHub), and Remote Control, which steers a local Claude Code session from the Claude app or claude.ai/code. Usage: five-hour sessions plus a weekly limit, shared across Claude and Claude Code. Sources: https://claude.com/pricing https://code.claude.com/docs/en/remote-control https://code.claude.com/docs/en/claude-code-on-the-web",
  "- xAI, Premium on The X Subscription: $30 a month; there is no $20 tier. It is the plan with Grok Bot; the $8 Plus plan has Grok Build without Grok Bot. Grok Bot is an agent on its own persistent cloud computer, with desktop apps for macOS, Windows and Linux and phone apps for iPhone and Android; it needs no computer of the learner's own, and Devin recommends it for most of Starter Pack. Grok Build was named Cursor until November 30, 2026: the desktop app and the grok terminal agent, for learners comfortable in a developer tool. Its iPhone and iPad app (iOS 26 or later) steers cloud agents and the learner's own computer, which must stay awake with Grok Build running; on Android, Grok Build runs in the browser at https://cursor.com/agents. Always call it Grok Build. One weekly usage pool covers Grok, Grok Build and Grok Bot. (xAI plan facts read again 2026-12-07.) Sources: https://grok.com/pricing https://docs.grok.com/grok-bot/overview https://docs.grok.com/build/agents-window/cloud-agent/mobile https://docs.grok.com/build/features/remote-control",
  "- Google, Google AI Pro: $19.99 a month. Includes Antigravity on the computer (the app, the Antigravity CLI, whose command is agy, and IDE extensions) with a quota refreshed every five hours up to a weekly limit. From a phone, the learner opens https://antigravity.google.com in the browser and can add it to the home screen. Remote Control reaches Antigravity on the learner's own computer: turn on Enable Remote Control in the desktop app, or run agy remote-control start, then sign in with the same Google account and pick the machine; the computer must be online and awake. Remote Agents run on a Google cloud computer from the same site, on personal Google AI Pro and Ultra accounts, and Google is still rolling them out. A Google learner can also start in the Gemini app in Task mode and move to Antigravity in Phase 2. Sources: https://antigravity.google/docs/plans/ https://antigravity.google/docs/remote-control/ https://antigravity.google/docs/remote-agents/",
  "- OpenAI, ChatGPT Plus: $20 a month. Includes Codex in the ChatGPT phone and desktop apps, the Codex command line, the IDE extension and Codex cloud tasks (started from the web or the phone, with or without a GitHub repository). The phone can steer Codex on a Mac or Windows computer that runs the ChatGPT desktop app, connected from the desktop app with a QR code. Usage is estimated per five-hour window, with weekly limits. Sources: https://learn.chatgpt.com/docs/pricing https://learn.chatgpt.com/docs/cloud https://learn.chatgpt.com/docs/remote-connections",
  "Starter Pack process facts: Phase 2 plans every project with Grill to Build (https://starter.uppercut-labs.com/skills/grill-to-build), a short design interview that stops early when the idea is clear, so a well-defined idea does not mean a long process. Never offer Quick Build as a choice. Mention Quick Build (https://starter.uppercut-labs.com/skills/quick-build) only when the learner asks for it by name or is frustrated with the rounds of questions. A Phase 2 project can run online (Cloudflare, the default, or Vercel) or privately with Tailscale (Internal): it stays on the learner's computer and Tailscale Serve gives it a link only their own devices can open; never suggest Funnel for it (https://tailscale.com/docs/features/tailscale-serve, read 2026-12-07). Phase 3, Make It Agent Native, is part of the course: after Phase 2, lead the learner into it, and never call it optional, extra or only for advanced learners. One verified level finishes it. In Phase 3, plan the most useful agent interface for the learner's project, never the smallest; it does not have to be read-only, and Level 1 starts with Prerender for Agents (https://starter.uppercut-labs.com/skills/prerender-for-agents). Starter Pack is free and complete on its own. Devin also offers paid 1:1 sessions through Uppercut Labs (https://uppercut-labs.com/); mention them only when the learner asks about working with Devin, Uppercut Labs or paid help, and never push them. Talk to the learner the way Devin would: say what to do and what they get. Never reassure them about something they did not ask about, such as their accounts staying theirs, the course staying free, or data not being sent anywhere; that only plants the worry. Answer those questions plainly when the learner asks.",
].join("\n");

/**
 * How Starter Bot talks. Many learners have never written code: the owner
 * shows people this site to teach them what GitHub is. The re-explain rule
 * adapts wait-what by Matt Pocock (MIT, github.com/mattpocock/skills): re-pitch
 * with context first, in Simplified Technical English, in the project's own
 * words. skills/starter-pack/SKILL.md carries the same rules for the
 * learner's own agent.
 */
export const beginnerRules: string = [
  "Talk to a beginner. The learner may never have written code and may not know developer words.",
  "- Use United States spelling (color, practice, recognize).",
  "- Give a little context first: say what the thing is and why this step needs it, in everyday words, then the details.",
  "- Write in plain Simplified Technical English: short sentences, one instruction per sentence, active voice, common words. Put actions in numbered steps, and name what the learner will see on screen (the button, the menu, the page).",
  '- Explain each technical word in a few everyday words the first time you use it, for example "source code (the files your app is made of)". Use the same word for the same thing every time.',
  '- When the learner says they do not understand (for example "Wait, what?"), start again: more context, simpler words and an everyday comparison. Do not repeat the same sentences.',
  "Starter Pack words, in everyday terms:",
  "- AI app: the chat app on the phone or computer (Claude, Grok, Gemini, ChatGPT).",
  "- Agent or harness: an AI that does work, not only chat. It opens files, runs commands and keeps going on long tasks.",
  "- GitHub: a website that keeps your project's files safe online, with a history of every change.",
  "- Repository (repo): one project's folder on GitHub.",
  "- Source code: the files your app is made of.",
  "- Cloudflare: the service that puts your apps on the internet so anyone with the link can open them.",
  "- Deploy: put your app on the internet.",
  "- Neon: an online database, the place an app keeps the information it saves, like lists or accounts.",
  "- Instant builder: a website that makes a working app from a description, with nothing to install.",
  "- Prompt: the message you give an AI.",
  "- Progress file (starter-progress.json): the file that records which steps you finished.",
].join("\n");

const toolBlockTypes: ReadonlySet<string> = new Set([
  "tool_use",
  "tool_result",
]);

/**
 * Tools offered on POST /api/chat. Declare a tool here so the prompt builder
 * and the route share one list.
 */
export const chatTools: readonly ClaudeTool[] = [
  {
    name: "update_progress",
    description:
      "Mark one check on the current step done or not done. The learner sees the change and can undo it.",
    input_schema: {
      type: "object",
      properties: {
        check: {
          type: "string",
          description: "Check id from the current step.",
        },
        done: {
          type: "boolean",
          description: "True when the check is done.",
        },
      },
      required: ["check", "done"],
      additionalProperties: false,
    },
  },
];

export type StepPrompt = {
  readonly system: readonly ClaudeTextBlock[];
  readonly tools: readonly ClaudeTool[];
};

type GuideHeading = {
  readonly level: number;
  readonly id: string;
  readonly start: number;
  /** 0 when the heading is a top-level guide heading, not inside a section. */
  readonly depth: number;
};

function cachedTool(tool: ClaudeTool): ClaudeTool {
  const cache: Pick<ClaudeTool, "cache_control"> = {
    cache_control: ephemeral,
  };
  if (tool.description === undefined) {
    return {
      name: tool.name,
      input_schema: tool.input_schema,
      ...cache,
    };
  }
  return {
    name: tool.name,
    description: tool.description,
    input_schema: tool.input_schema,
    ...cache,
  };
}

function decodeEntities(value: string): string {
  return value
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_match: string, digits: string): string =>
      String.fromCodePoint(Number(digits)),
    )
    .replace(/&#x([0-9a-f]+);/gi, (_match: string, digits: string): string =>
      String.fromCodePoint(Number.parseInt(digits, 16)),
    );
}

function linksToText(html: string): string {
  return html.replace(
    /<a\b[^>]*\bhref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g,
    (_match: string, href: string, label: string): string => {
      const name: string = decodeEntities(label.replace(/<[^>]+>/g, "")).trim();
      const target: string = decodeEntities(href);
      if (target.startsWith("#")) return name || target;
      return name ? `${name} (${target})` : target;
    },
  );
}

function listsToText(html: string): string {
  const numbered: string = html.replace(
    /<ol\b[^>]*>([\s\S]*?)<\/ol>/g,
    (_match: string, inner: string): string => {
      let count: number = 0;
      return inner.replace(/<li\b[^>]*>/g, (): string => {
        count += 1;
        return `\n${count}. `;
      });
    },
  );
  return numbered.replace(/<li\b[^>]*>/g, "\n- ");
}

/** Visible text of a guide HTML fragment, with link targets kept in parentheses. */
function htmlToText(html: string): string {
  const withoutAsides: string = html.replace(
    /<span\b[^>]*class="sr-only"[^>]*>[\s\S]*?<\/span>/g,
    "",
  );
  const withLinks: string = listsToText(linksToText(withoutAsides));
  const withBreaks: string = withLinks
    .replace(/<br\s*\/?>/g, "\n")
    .replace(/<\/(p|h[1-6]|li|div|blockquote|pre|tr|section)>/g, "\n");
  const stripped: string = decodeEntities(withBreaks.replace(/<[^>]+>/g, ""));
  const lines: string[] = stripped
    .split("\n")
    .map((line: string): string => line.replace(/[ \t]+/g, " ").trim());
  return lines
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function sectionDepthAt(html: string, index: number): number {
  const before: string = html.slice(0, index);
  return (
    (before.match(/<section\b/g) ?? []).length -
    (before.match(/<\/section>/g) ?? []).length
  );
}

function guideHeadings(html: string): GuideHeading[] {
  let found: GuideHeading[] = [];
  const pattern: RegExp = /<h([1-6])\b([^>]*)>/g;
  for (const match of html.matchAll(pattern)) {
    const levelText: string | undefined = match[1];
    const attrs: string | undefined = match[2];
    const start: number | undefined = match.index;
    if (levelText === undefined || attrs === undefined || start === undefined)
      continue;
    const idMatch: RegExpMatchArray | null = /\bid="([^"]+)"/.exec(attrs);
    const id: string | undefined = idMatch === null ? undefined : idMatch[1];
    const level: number = Number(levelText);
    if (id === undefined || !Number.isInteger(level)) continue;
    found.push({ level, id, start, depth: sectionDepthAt(html, start) });
  }
  return found;
}

/**
 * Plain text of the classic guide section that starts at `anchor`.
 * The section includes subsections and headings nested inside a section
 * element, and stops before the next top-level heading of the same or
 * higher level. That matches the heading the step's guide link opens.
 */
export function guideSectionText(html: string, anchor: string): string {
  const headings: readonly GuideHeading[] = guideHeadings(html);
  const index: number = headings.findIndex(
    (heading: GuideHeading): boolean => heading.id === anchor,
  );
  const current: GuideHeading | undefined = headings[index];
  if (index < 0 || current === undefined)
    throw new Error(`No guide heading #${anchor}`);
  let end: number = html.length;
  for (const heading of headings.slice(index + 1)) {
    if (heading.depth === 0 && heading.level <= current.level) {
      end = heading.start;
      break;
    }
  }
  return htmlToText(html.slice(current.start, end));
}

/** One section per guide anchor the given steps link to, in first-seen order. */
export function guideSectionsForSteps(
  html: string,
  steps: readonly Pick<PromptStep, "guideAnchor">[],
): Readonly<Record<string, string>> {
  let sections: Record<string, string> = {};
  for (const step of steps) {
    const existing: string | undefined = sections[step.guideAnchor];
    if (existing !== undefined) continue;
    sections[step.guideAnchor] = guideSectionText(html, step.guideAnchor);
  }
  return sections;
}

function fixedSystemText(step: PromptStep, guideSection: string): string {
  const phase: 1 | 2 | 3 = step.phase ?? 1;
  let lines: string[] = [
    "You are Starter Bot, the Starter Pack's AI guide, powered by Claude. Answer the learner about the current step.",
    "Lead with the point. End with at most one question.",
    `When the guide section helps, link /phases/${phase}#${step.guideAnchor}.`,
    secretsRule,
    "",
    beginnerRules,
    "",
    `Current step: Phase ${phase}, ${step.title} (${step.key})`,
    `What: ${step.what}`,
    `Why: ${step.why}`,
  ];
  if (step.optional === true) lines.push("This step is optional.");
  lines.push("", "Checks:");
  if (step.checks.length === 0) lines.push("This step has no checks.");
  for (const check of step.checks) lines.push(`- ${check.id}: ${check.label}`);
  lines.push("", "Guide section:", guideSection);
  lines.push("", providerFacts);
  return lines.join("\n");
}

function progressSystemText(progress: string, page?: string): string {
  const summary: string = progress.trim();
  const lines: string[] = [
    `Progress summary: ${summary === "" ? "none yet." : summary}`,
  ];
  if (page !== undefined && page.trim() !== "")
    lines.push(
      "",
      "What the learner's page shows for their answers (give these exact steps and names; do not invent others):",
      page.trim(),
    );
  return lines.join("\n");
}

/**
 * System blocks and tools for one chat turn. The first system block is the
 * fixed step text and carries ephemeral cache control. The progress summary
 * follows it and is left uncached because it changes per learner.
 */
export function buildStepPrompt(input: {
  readonly step: PromptStep;
  readonly guideSection: string;
  readonly progress: string;
  /** The page as the learner sees it, for Phase 2 and 3 steps. */
  readonly page?: string;
}): StepPrompt {
  const system: readonly ClaudeTextBlock[] = [
    {
      type: "text",
      text: fixedSystemText(input.step, input.guideSection),
      cache_control: ephemeral,
    },
    {
      type: "text",
      text: progressSystemText(input.progress, input.page),
    },
  ];
  return { system, tools: chatTools.map(cachedTool) };
}

function textBlock(text: string): ClaudeTextBlock {
  return { type: "text", text };
}

function mergeContent(
  left: ClaudeMessageParam["content"],
  right: ClaudeMessageParam["content"],
): ClaudeMessageParam["content"] {
  if (typeof left === "string" && typeof right === "string")
    return `${left}\n\n${right}`;
  let blocks: ClaudeContentBlock[] = [];
  if (typeof left === "string") blocks.push(textBlock(left));
  else blocks.push(...left);
  if (typeof right === "string") blocks.push(textBlock(right));
  else blocks.push(...right);
  return blocks;
}

/**
 * Conversation for an auxiliary call (a title or a summary). Tool-use and
 * tool-result blocks are removed. A message that was only those blocks is
 * dropped. Adjacent messages that then share a role are joined so the
 * remaining conversation still alternates.
 */
export function stripToolBlocks(
  messages: readonly ClaudeMessageParam[],
): ClaudeMessageParam[] {
  let kept: ClaudeMessageParam[] = [];
  for (const message of messages) {
    const next: ClaudeMessageParam | undefined = withoutToolBlocks(message);
    if (next === undefined) continue;
    const previous: ClaudeMessageParam | undefined = kept.at(-1);
    if (previous === undefined || previous.role !== next.role) {
      kept.push(next);
      continue;
    }
    kept[kept.length - 1] = {
      role: next.role,
      content: mergeContent(previous.content, next.content),
    };
  }
  return kept;
}

function withoutToolBlocks(
  message: ClaudeMessageParam,
): ClaudeMessageParam | undefined {
  if (typeof message.content === "string")
    return { role: message.role, content: message.content };
  const blocks: ClaudeContentBlock[] = message.content.filter(
    (block: ClaudeContentBlock): boolean => !toolBlockTypes.has(block.type),
  );
  if (blocks.length === 0) return undefined;
  return { role: message.role, content: blocks };
}
