import { useEffect, useState } from "react";
import type {
  ChangeEvent,
  Dispatch,
  ReactElement,
  ReactNode,
  SetStateAction,
  SyntheticEvent,
} from "react";
import { CopyText } from "./CopyText";
import siteOrigins from "./site-origin.json";
import { Feedback } from "./Feedback";
import {
  installKindLabel,
  isCommandStep,
  skillHosts,
  skillInstallation,
  skillsPackageUrl,
} from "./skill-installation";
import { pageEntry } from "./skill-catalog";
import type { SkillHost, SkillInstallation } from "./skill-installation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { GuidedPhase, GuidedStart } from "./Guided";
import { StepFinishPage, StepPage } from "./StepPage";
import { PhaseFinishPage, PhaseStepPage } from "./PhaseStepPage";
import { usePhaseStore } from "./phase-store";
import { phaseSteps } from "./phase-steps";
import {
  phaseFinishPath,
  phasePath,
  stepsOf,
  type PhaseEvent,
  type PhaseNumber,
  type PhaseStep,
} from "./phase-flow";
import { applyFlowEvent, phase1Steps, placePath, stepPath } from "./flow";
import type { FlowEvent } from "./flow";
import type { FlowState, Step } from "./flow";
import { useFlowStore } from "./flow-store";
import { trackAdvance, trackOption, trackPlace } from "./analytics-progress";
import { AnalyticsSettings, ConsentBar } from "./ConsentBar";
import { guidedPhase } from "./guided-steps";
import type { GuidedPhaseDefinition } from "./guided-steps";
import {
  Icon,
  AgentBrands,
  BrandIcon,
  commonAgents,
  isBrandName,
} from "./Icons";
import type { IconName } from "./Icons";

import type {
  LessonEntry,
  PackageEntry,
  ProductInstall,
  PhaseEntry,
  ProductSkill,
  RecommendationEntry,
  SiteData,
  SiteSkills,
  SkillEntry,
  SkillLesson,
  SkillPrerequisite,
  SkillRecommendation,
  SkillRecommendationGroup,
  StyleGuideEntry,
} from "./site-data";

// Preserve the existing import boundary while consumers move to site-data.
export type {
  PackageEntry,
  SiteData,
  SkillEntry,
  SkillLesson,
} from "./site-data";
import { buttonVariants } from "@/components/ui/button";
import { SiteMenu, ThemeToggle } from "./SiteMenu";
import { claudeApiUsagePageTitle } from "./claude-api-usage-seo";
import { curly } from "./typography";
import { cn } from "@/lib/utils";

type PhaseSummary = {
  readonly number: number;
  readonly title: string;
  readonly shortLabel: string;
  readonly icon: IconName;
  readonly description: string;
  readonly outcome: string;
};

type CommonAgent = (typeof commonAgents)[number];

const phaseSummaries: readonly PhaseSummary[] = [
  {
    number: 1,
    title: "Make something new",
    shortLabel: "Make",
    icon: "sprout",
    description:
      "Set up your accounts. Make one small thing work. A phone is enough to begin.",
    outcome: "A working first build",
  },
  {
    number: 2,
    title: "Harness your power",
    shortLabel: "Harness",
    icon: "blocks",
    description:
      "Set up your computer. Shape a real idea, build it, and put it online.",
    outcome: "A meaningful project, live",
  },
  {
    number: 3,
    title: "Make It Agent Native",
    shortLabel: "Agent",
    icon: "compass",
    description:
      "Give your software an interface agents can use, and prove it with a real client.",
    outcome: "An agent interface, proven with a real client",
  },
];

type NavigationLink = readonly [href: string, label: string];

// The heading id of the guide's optional connector section, from content/pages/guide.md.

const nav: readonly NavigationLink[] = [
  ["/guide", "Guide"],
  ["/skills", "Skills"],
  ["/style", "Style guides"],
  ["/recommendations", "Recommendations"],
  ["/resources", "Agent resources"],
  ["/about", "About"],
  ["/contact", "Share feedback"],
];

type PromptProps = {
  readonly prompt: string;
  readonly phase2?: boolean;
  readonly instructionPacket?: string;
};

type ExternalLinkProps = {
  readonly href: string;
  readonly children: ReactNode;
  readonly label?: string;
};

type ResourceListProps = {
  readonly items: readonly Resource[];
};

type ResourcesProps = {
  readonly phase?: number;
};

type AgentFilesProps = {
  readonly phase: number;
};

type RecommendationCardProps = {
  readonly item: RecommendationEntry;
  /** Position among the four agents, in order of preference. */
  readonly rank?: number;
};

type ContextRailProps = {
  readonly phase: number;
  readonly recommendations: readonly RecommendationEntry[];
};

type SkillInstallProps = {
  readonly entry?: SkillEntry;
};

type SkillPageProps = {
  readonly entry: SkillEntry;
  readonly lesson: SkillLesson | undefined;
  readonly manifest: readonly SkillEntry[];
  readonly lessons: Readonly<Record<string, SkillLesson>>;
};

type SkillsHubProps = {
  readonly skills: SiteSkills;
  readonly packages: readonly PackageEntry[];
};

type SkillRecommendationsProps = {
  readonly groups: readonly SkillRecommendationGroup[];
};

type StyleHubProps = {
  readonly guides: readonly StyleGuideEntry[];
};

type StyleGuideProps = {
  readonly guide: StyleGuideEntry;
};

type AppProps = {
  readonly path: string;
  readonly data: SiteData;
};

type PageHeadingProps = {
  readonly title: string;
  readonly description: string;
};

type CopyStatus = "idle" | "copied" | "failed";

type ResolvedSkillPage = {
  readonly entry: SkillEntry;
  readonly lesson: SkillLesson | undefined;
};

function Prompt({
  prompt,
  phase2 = false,
  instructionPacket,
}: PromptProps): ReactElement {
  return (
    <section
      id="starting-prompt"
      className="prompt-workbench"
      aria-labelledby="prompt-label"
    >
      <div className="document-toolbar">
        <span id="prompt-label">
          <Icon name="terminal" size={20} />
          {phase2 ? "Phase 2 handoff" : "Your starting prompt"}
        </span>
      </div>
      {!phase2 && <AgentBrands />}
      <CopyText
        text={prompt}
        label={phase2 ? "Phase 2 handoff text" : "Starting prompt text"}
        buttonLabel={phase2 ? "Copy Phase 2 handoff" : "Copy prompt"}
        copiedLabel={phase2 ? "Handoff copied" : "Prompt copied"}
        instruction={
          phase2
            ? "Paste into your computer agent. Attach your saved progress before sending."
            : "Paste into your agent, then send."
        }
        download={phase2 ? "/prompts/phase-2.txt" : "/prompts/get-started.txt"}
      />
      {!phase2 && (
        <p className="resume-hint">
          Returning? Attach your saved progress file or paste its full contents
          with the prompt.{" "}
          <a href="/artifacts#workbench-download">View your progress locally</a>
          .
        </p>
      )}
      {!phase2 && instructionPacket && (
        <details
          className="prompt-explainer packet-recovery"
          onToggle={(event: SyntheticEvent<HTMLDetailsElement>): void => {
            const section: HTMLDetailsElement = event.currentTarget;
            if (!section.open) return;
            const action: HTMLButtonElement | null = section.querySelector(
              ".prompt-controls button",
            );
            const bounds: DOMRect | undefined = action?.getBoundingClientRect();
            if (
              bounds &&
              (bounds.top < 0 || bounds.bottom > window.innerHeight)
            )
              section.scrollIntoView({ block: "start", behavior: "instant" });
          }}
        >
          <summary>Can’t open the guide? Copy instruction packet</summary>
          <CopyText
            text={instructionPacket}
            label="Phase 1 instruction packet"
            buttonLabel="Copy instruction packet"
            disclosureLabel="Read or select the instruction packet"
            copiedLabel="Instruction packet copied"
            instruction="Paste into the same chat. Keep your existing progress."
            download="/agent/phase-1-packet.txt"
          />
          <a
            className="text-link"
            href="/agent/phase-1-packet.txt"
            download="starter-pack-phase-1.txt"
          >
            <Icon name="download" size={17} /> Download instruction packet
            (.txt)
          </a>
        </details>
      )}
    </section>
  );
}

function ExternalLink({
  href,
  children,
  label,
}: ExternalLinkProps): ReactElement {
  const internal: boolean =
    new URL(href, resourceOrigin).origin === resourceOrigin;
  return (
    <a
      href={href}
      target={internal ? undefined : "_blank"}
      rel={internal ? undefined : "noopener noreferrer"}
      aria-label={
        label ? (internal ? label : `${label} (opens in a new tab)`) : undefined
      }
    >
      {children}
      {!internal && <span className="sr-only"> (opens in a new tab)</span>}
    </a>
  );
}

function PhaseCards(): ReactElement {
  return (
    <div className="phase-cards">
      {phaseSummaries.map(
        (summary: PhaseSummary): ReactElement => (
          <a
            href={`/phases/${summary.number}`}
            className={`phase-card phase-${summary.number}`}
            key={summary.number}
          >
            <span className="concept-icon">
              <Icon name={summary.icon} size={24} />
            </span>
            <h2>
              Phase {summary.number}: {summary.title}
            </h2>
            <p>{curly(summary.description)}</p>
            <span className="card-link">
              Open phase
              <Icon name="arrow-right" size={16} />
            </span>
          </a>
        ),
      )}
    </div>
  );
}

const resourceOrigin: string = siteOrigins.canonicalOrigin;
type Resource = readonly [path: string, label: string, description?: string];
const templateResources: readonly Resource[] = [
  [
    "/artifacts/progress-workbench/README.md",
    "Progress Workbench instructions",
    "Your agent assembles and runs your local progress dashboard during setup.",
  ],
  [
    "/artifacts/progress/README.md",
    "Progress repository template",
    "Your agent uses this to keep a private record of completed work.",
  ],
  [
    "/artifacts/grill-to-build/README.md",
    "Grill to Build templates",
    "Your agent creates the plan and project notes from these files.",
  ],
  [
    "/artifacts/quick-build/README.md",
    "Quick Build templates",
    "Used instead when you ask for Quick Build.",
  ],
  ["/setup/computer-setup.manifest.json", "Computer Setup manifest"],
  ["/setup/state.example.json", "Setup state example"],
  ["/skills/versions.json", "Skill versions"],
];

function ResourceList({ items }: ResourceListProps): ReactElement {
  return (
    <div className="resource-list">
      {items.map(
        ([path, label, description]: Resource): ReactElement => (
          <div className="resource-item" key={path}>
            <div className="resource-heading">
              <span className="resource-symbol">
                <Icon name={resourceIcon(path)} size={21} />
              </span>
              <div>
                <strong>{label}</strong>
                {description && <small>{description}</small>}
              </div>
            </div>
            <CopyText
              text={`${resourceOrigin}${path}`}
              label={`${label} address`}
              alwaysVisible
              buttonLabel="Copy address"
              copiedLabel="Address copied"
              instruction="Paste into your agent."
            />
          </div>
        ),
      )}
    </div>
  );
}

function Resources({ phase }: ResourcesProps): ReactElement {
  const items: readonly Resource[] = phase
    ? [
        [`/phases/${phase}.md`, "Phase guide for your agent"],
        [`/phases/${phase}.json`, "Phase data"],
        ...(phase === 2
          ? ([
              [
                "/skills/computer-setup/SKILL.md",
                "Computer Setup instructions",
              ],
              [
                "/skills/grill-to-build/SKILL.md",
                "Grill to Build instructions",
              ],
              ["/skills/quick-build/SKILL.md", "Quick Build instructions"],
            ] satisfies Resource[])
          : ([
              ["/skills/starter-pack/SKILL.md", "Starter Pack instructions"],
            ] satisfies Resource[])),
      ]
    : [
        [
          "/agent/start.md",
          "Agent entry point",
          "General startup instructions. The starting prompt directs your agent to the Phase 1 packet.",
        ],
        [
          "/skills/starter-pack/SKILL.md",
          "Starter Pack instructions",
          "How your agent guides you and keeps your place.",
        ],
        [
          "/skills/computer-setup/SKILL.md",
          "Computer Setup instructions",
          "How your agent inspects and sets up a computer with your approval.",
        ],
        [
          "/skills/grill-to-build/SKILL.md",
          "Grill to Build instructions",
          "How your agent turns an idea into an approved plan and a live project.",
        ],
        [
          "/skills/quick-build/SKILL.md",
          "Quick Build instructions",
          "A shorter planning path, used only when you ask for it.",
        ],
        ["/agent/catalog.json", "Resource catalog"],
        ["/recommendations.json", "Recommendations data"],
        ["/guide.md", "Guide for your agent"],
        ["/about.md", "About the pack for your agent"],
        ["/guide.json", "Guide data"],
        ["/about.json", "About data"],
        ["/style/TypeScript.md", "TypeScript style guide"],
        ["/style/Godot.md", "Godot style guide"],
        ["/style/catalog.json", "Style guide catalog"],
        ["/llms.txt", "Agent discovery index"],
      ];
  if (phase) return <ResourceList items={items} />;
  return (
    <>
      <ResourceList items={items.slice(0, 4)} />
      <details className="content-section agent-files">
        <summary>Catalog and reference files</summary>
        <ResourceList items={items.slice(4)} />
      </details>
    </>
  );
}

function AgentFiles({ phase }: AgentFilesProps): ReactElement {
  return (
    <details className="content-section agent-files">
      <summary>Files for your agent</summary>
      <p className="muted">
        Your agent follows these files from the prompt. If it asks for an
        address, copy one here. On iPhone, you can also touch and hold the
        address to select and copy it.
      </p>
      <Resources phase={phase} />
    </details>
  );
}

const choiceOrdinals: readonly string[] = ["1st", "2nd", "3rd", "4th"];

function RecommendationCard({
  item,
  rank,
}: RecommendationCardProps): ReactElement {
  const devinsPick: boolean = item.id === "google-ai-studio";
  const badgeLabel: string =
    rank !== undefined && choiceOrdinals[rank] !== undefined
      ? `${choiceOrdinals[rank]} choice`
      : item.category === "harness" && item.status === "recommended"
        ? "Recommended"
        : item.status === "alternative"
          ? "Option"
          : item.status === "deprecated"
            ? "Deprecated"
            : devinsPick
              ? "Devin’s Pick"
              : item.requirement.replaceAll("_", " ");
  const internal: boolean =
    new URL(item.url, resourceOrigin).origin === resourceOrigin;
  return (
    <article className="recommendation">
      <div className="recommendation-top">
        <span
          className={`requirement ${devinsPick ? "devin-pick" : `requirement-${item.requirement}`}`}
        >
          {badgeLabel}
        </span>
      </div>
      <h2>
        <ExternalLink href={item.url} label={item.name}>
          <span className="tool-mark">
            {isBrandName(item.id) ? (
              <BrandIcon name={item.id} size={27} />
            ) : (
              <Icon
                name={item.category === "phone-app" ? "smartphone" : "blocks"}
                size={25}
              />
            )}
          </span>
          <span>{item.name}</span>
          <Icon name={internal ? "arrow-right" : "arrow-up-right"} size={17} />
        </ExternalLink>
      </h2>
      {item.reason.split("\n\n").map(
        (paragraph: string, index: number): ReactElement => (
          <p key={index}>
            {item.id === "primary-ai-phone-app"
              ? curly(paragraph)
                  .split(/(ChatGPT|Claude|Grok Bot|Grok Build|Antigravity)/g)
                  .map(
                    (part: string, partIndex: number): ReactElement | string =>
                      /^(ChatGPT|Claude|Grok Bot|Grok Build|Antigravity)$/.test(
                        part,
                      ) ? (
                        <strong key={partIndex}>{part}</strong>
                      ) : (
                        part
                      ),
                  )
              : curly(paragraph)}
          </p>
        ),
      )}
      {item.referral && (
        <div className="recommendation-referral">
          <p>
            No AI subscription yet? If you decide to try ChatGPT, you can use my
            optional referral link.
          </p>
          <p>
            <ExternalLink href={item.referral.url}>
              Use my ChatGPT referral
            </ExternalLink>
            {" or "}
            <ExternalLink href="https://chatgpt.com/">
              go directly to ChatGPT
            </ExternalLink>
            .
          </p>
          <p>{item.referral.disclosure}</p>
        </div>
      )}
      <div className="recommendation-meta">
        <span>Recommended by {item.recommended_by || "Devin Thomas"}</span>
        <span>Checked {item.checked_at}</span>
      </div>
    </article>
  );
}

function resourceIcon(href: string): IconName {
  if (href.includes("computer-setup")) return "monitor";
  if (href.includes("quick-build") || href.includes("grill-to-build"))
    return "blocks";
  if (href.includes("starter-pack") || href.includes("start.md"))
    return "compass";
  if (href.includes("artifacts")) return "folder-git-2";
  if (href.includes("recommendations")) return "list-checks";
  if (href.endsWith(".json")) return "file-json";
  if (href.includes("prompts")) return "terminal";
  return "file-text";
}

function ContextRail({
  phase,
  recommendations,
}: ContextRailProps): ReactElement {
  const checked: string | undefined = recommendations
    .map((item: RecommendationEntry): string => item.checked_at)
    .filter((date: string): boolean => date.length > 0)
    .sort()
    .at(-1);
  return (
    <aside className="context-rail" aria-label="Your starting point">
      <section>
        <h2>What you need</h2>
        <div className="need-item">
          <Icon name="terminal" size={18} />
          <div>
            <strong>
              {phase === 2
                ? "One development harness"
                : "An AI companion on your phone"}
            </strong>
            <p>
              {phase === 2
                ? "Choose a harness for your project work."
                : "Supported phone companions:"}
            </p>
            <ul
              className="rail-agent-options"
              aria-label="Common AI agent options"
            >
              {commonAgents.map(
                ({ name, label, harness }: CommonAgent): ReactElement => (
                  <li key={name}>
                    <BrandIcon name={name} size={20} />
                    <span>{phase === 2 ? harness : label}</span>
                  </li>
                ),
              )}
            </ul>
          </div>
        </div>
        <div className="need-item">
          {phase === 2 ? (
            <Icon name="monitor" size={18} />
          ) : (
            <Icon name="smartphone" size={18} />
          )}
          <div>
            <strong>
              {phase === 2
                ? "A computer + your phone"
                : "A phone, then a computer"}
            </strong>
            <p>
              {phase === 2
                ? "Phase 2 is computer-based; your phone can connect remotely."
                : "Phase 1 works from a phone. Phase 2 requires a computer or a reliable remote connection to one."}
            </p>
          </div>
        </div>
        <p className="account-summary">
          On Antigravity, open antigravity.google.com on your phone: Remote
          Control reaches your own computer, and Remote Agents run on a Google
          cloud computer.
        </p>
        <p className="account-summary">
          One paid plan: Claude Pro, X Premium for Grok, Google AI Pro or
          ChatGPT Plus.
        </p>
        <p className="account-summary">
          Required phone apps: your primary AI app and GitHub Mobile.
        </p>
        <p className="account-summary">
          Account checklist: GitHub, Cloudflare, Neon, your phone companion, and
          one instant app builder.
        </p>
        <a className="text-link" href="/recommendations">
          See the recommended tools
          <Icon name="arrow-right" size={14} />
        </a>
      </section>
      <section>
        <h2>Milestones</h2>
        <ol className="milestone-list">
          {phaseSummaries.map(
            (summary: PhaseSummary): ReactElement => (
              <li
                key={summary.number}
                className={`phase-${summary.number} ${phase === summary.number ? "current" : ""}`}
              >
                <span className="rail-number">
                  <Icon name={summary.icon} size={17} />
                </span>
                <div>
                  <strong>{summary.title}</strong>
                  <small>{summary.outcome}</small>
                </div>
              </li>
            ),
          )}
        </ol>
      </section>
      <section className="privacy-note">
        <Icon name="folder-git-2" size={20} />
        <h2>Your progress</h2>
        <p>
          Your agent keeps your progress in your own files and your private
          GitHub repo.
        </p>
      </section>
      <div className="rail-footnote">
        Curated by Devin Thomas
        {checked && (
          <>
            <br />
            Recommendations checked {checked}
          </>
        )}
      </div>
    </aside>
  );
}

const platformLabels: Readonly<Record<string, string>> = {
  macos: "macOS",
  windows: "Windows",
  linux: "Linux",
};

const categoryLabels: Readonly<Record<string, string>> = {
  plan: "Plan",
  build: "Build",
  specialized: "Specialized",
  fun: "Fun",
};

function ProductInstallSteps({
  steps,
}: {
  readonly steps: readonly ProductInstall[];
}): ReactElement {
  return (
    <>
      {steps.map(
        (step: ProductInstall): ReactElement => (
          <div key={`${step.kind}:${step.text}`} className="product-install">
            <h3>{installKindLabel(step.kind)}</h3>
            {isCommandStep(step) ? (
              <>
                <pre className="skill-command">
                  <code>{step.text}</code>
                </pre>
                <CopyText
                  key={step.text}
                  text={step.text}
                  label="Terminal command"
                  buttonLabel="Copy command"
                  copiedLabel="Command copied"
                  disclosureLabel="Read or select the command"
                  instruction="Run in your project folder."
                />
              </>
            ) : (
              <p>{step.text}</p>
            )}
            <p>
              {/\.(md|json|txt)$/i.test(step.url) ? (
                <>
                  Install details: <code>{step.url}</code>
                </>
              ) : (
                <ExternalLink href={step.url}>
                  Install details
                  <Icon name="arrow-up-right" size={12} />
                </ExternalLink>
              )}
            </p>
          </div>
        ),
      )}
    </>
  );
}

function SkillInstall({ entry }: SkillInstallProps): ReactElement {
  const [host, setHost]: [SkillHost, Dispatch<SetStateAction<SkillHost>>] =
    useState<SkillHost>("codex");
  const installation: SkillInstallation = skillInstallation(entry, host);
  const product: SkillEntry["product"] =
    entry && entry.kind !== "skill" ? entry.product : null;
  return (
    <section id="get-skills" className="content-section skill-install">
      <h2>
        {entry ? `Get ${entry.title}` : "Get the skills with Uppercut Labs"}
      </h2>
      <p>{curly(installation.description)}</p>
      <p>
        {product ? (
          <ExternalLink href={product.homepage}>
            Visit {product.title}
            <Icon name="arrow-up-right" size={12} />
          </ExternalLink>
        ) : (
          <ExternalLink href={skillsPackageUrl}>
            Meet @uppercut-labs/skills on npm
            <Icon name="arrow-up-right" size={12} />
          </ExternalLink>
        )}
      </p>
      {entry && entry.kind === "skill" && (
        <label className="skill-host">
          Your agent
          <select
            value={host}
            onChange={(event: ChangeEvent<HTMLSelectElement>): void => {
              const selected: SkillHost | undefined = skillHosts.find(
                (candidate: SkillHost): boolean =>
                  candidate === event.currentTarget.value,
              );
              if (selected) {
                setHost(selected);
                trackOption("skill_host", selected, {
                  skill: entry.id,
                });
              }
            }}
          >
            {skillHosts.map(
              (value: SkillHost): ReactElement => (
                <option key={value} value={value}>
                  {value}
                </option>
              ),
            )}
          </select>
        </label>
      )}
      {product ? (
        <ProductInstallSteps steps={product.install} />
      ) : (
        <>
          <pre className="skill-command">
            <code>{installation.command}</code>
          </pre>
          <CopyText
            key={installation.command}
            text={installation.command}
            label="Terminal command"
            buttonLabel="Copy command"
            copiedLabel="Command copied"
            disclosureLabel="Read or select the command"
            instruction={
              entry
                ? "Run in your project folder."
                : "Run in your terminal to browse available skills."
            }
          />
        </>
      )}
      {!entry && (
        <p className="muted">
          To install one, use{" "}
          <code>
            npx @uppercut-labs/skills add &lt;skillname&gt; --host &lt;host&gt;
            --project .
          </code>
          . Each skill page has a ready-to-copy command. Skills that ship with a
          product give that product’s install steps on their own page.
        </p>
      )}
      <h3>Install with your agent</h3>
      <CopyText
        text={installation.prompt}
        label={
          entry
            ? `Install ${entry.title} with your agent`
            : "Choose and install skills with your agent"
        }
        buttonLabel="Copy installation prompt"
        copiedLabel="Installation prompt copied"
        disclosureLabel="Read or select the installation prompt"
      />
    </section>
  );
}

/** The folder of a product's skill on GitHub (the repository itself for a SKILL.md at its root). */
function skillFolderUrl(skill: ProductSkill): string {
  const folder: string = skill.path.replace(/\/?SKILL\.md$/, "");
  return folder === ""
    ? `https://github.com/${skill.repository}`
    : `https://github.com/${skill.repository}/tree/HEAD/${folder}`;
}

function SkillSource({ entry }: { readonly entry: SkillEntry }): ReactElement {
  const product: SkillEntry["product"] = entry.product;
  return (
    <section className="skill-meta-section skill-source">
      <h2>Source</h2>
      {product ? (
        <>
          <p>
            The {entry.title} skill ships with{" "}
            <ExternalLink href={product.homepage}>
              {product.title}
              <Icon name="arrow-up-right" size={13} />
            </ExternalLink>
            . Its skill files live in the product’s own repository.
          </p>
          <ul>
            {product.skills.map(
              (skill: ProductSkill): ReactElement => (
                <li key={skill.id}>
                  <code>{skill.id}</code>
                  {": "}
                  <ExternalLink href={skillFolderUrl(skill)}>
                    {skill.repository}
                    <Icon name="arrow-up-right" size={13} />
                  </ExternalLink>
                  {skill.hostedUrl && (
                    <>
                      {", skill file "}
                      <code>{skill.hostedUrl}</code>
                    </>
                  )}
                </li>
              ),
            )}
          </ul>
        </>
      ) : (
        <p>
          Canonical implementation:{" "}
          <ExternalLink
            href={
              entry.source === "devin-thomas/skills"
                ? `https://github.com/devin-thomas/skills/tree/main/${entry.id}`
                : `https://github.com/${entry.source}`
            }
          >
            {entry.source}
            <Icon name="arrow-up-right" size={13} />
          </ExternalLink>
          {entry.version && <span className="metadata"> v{entry.version}</span>}
        </p>
      )}
    </section>
  );
}

function SkillPage({
  entry,
  lesson,
  manifest,
  lessons,
}: SkillPageProps): ReactElement {
  const relatedEntries: readonly SkillEntry[] = entry.relatedSkills
    .map((id: string): SkillEntry | undefined =>
      manifest.find(
        (skill: SkillEntry): boolean =>
          skill.kind === "skill" && skill.id === id,
      ),
    )
    .filter(
      (skill: SkillEntry | undefined): skill is SkillEntry =>
        skill !== undefined,
    );
  const skillPrereqs: readonly SkillPrerequisite[] = entry.prerequisites.filter(
    (prerequisite: SkillPrerequisite): boolean => Boolean(prerequisite.skillId),
  );
  const platformPrereqs: readonly SkillPrerequisite[] =
    entry.prerequisites.filter((prerequisite: SkillPrerequisite): boolean =>
      Boolean(prerequisite.platform || prerequisite.application),
    );

  return (
    <>
      <PageHeading
        title={
          entry.id === "claude-api-usage"
            ? claudeApiUsagePageTitle
            : entry.title
        }
        description={curly(entry.summary)}
      />
      {entry.kind === "retired" && entry.product && (
        <p className="muted" role="note">
          {`${entry.id} left the Uppercut Labs skills catalog in ${entry.retiredIn}. It ships with ${entry.product.title}, which is where to get it now.`}
        </p>
      )}
      <section
        className="skill-handoff"
        aria-label="Use this skill with your agent"
      >
        <AgentBrands />
        <CopyText
          text={`Read https://starter.uppercut-labs.com/skills/${entry.slug}.md and help me install and use ${entry.title} for my project.`}
          label={`Get started with ${entry.title}`}
          buttonLabel="Copy lesson prompt"
          copiedLabel="Lesson prompt copied"
          disclosureLabel="Read or select the lesson prompt"
        />
        {entry.dvnSlugs.map(
          (slug: string): ReactElement => (
            <ExternalLink key={slug} href={`https://dvn.pw/${slug}`}>
              {entry.dvnSlugs.length > 1
                ? `Use ${slug} with dvn`
                : "Use with dvn"}
            </ExternalLink>
          ),
        )}
      </section>
      <SkillInstall entry={entry} />
      {lesson?.video && (
        <div className="skill-video">
          <video controls src={lesson.video.url}>
            {lesson.video.title && (
              <track kind="captions" label={lesson.video.title} />
            )}
          </video>
        </div>
      )}
      {lesson && (
        <article
          className="prose"
          dangerouslySetInnerHTML={{ __html: lesson.html }}
        />
      )}
      {platformPrereqs.length > 0 && (
        <section className="skill-meta-section">
          <h2>Compatibility</h2>
          <ul>
            {platformPrereqs.map(
              (p: SkillPrerequisite, i: number): ReactElement => (
                <li key={i}>
                  <strong>
                    {p.application ??
                      platformLabels[p.platform ?? ""] ??
                      p.platform}
                  </strong>
                  {p.reason && <>: {p.reason}</>}
                </li>
              ),
            )}
          </ul>
        </section>
      )}
      {(skillPrereqs.length > 0 || relatedEntries.length > 0) && (
        <section className="skill-meta-section">
          {skillPrereqs.length > 0 && (
            <>
              <h2>Prerequisites</h2>
              <ul>
                {skillPrereqs.map((p: SkillPrerequisite): ReactElement => {
                  const linked: SkillEntry | undefined = manifest.find(
                    (skill: SkillEntry): boolean =>
                      skill.kind === "skill" && skill.id === p.skillId,
                  );
                  return (
                    <li key={p.skillId}>
                      {linked ? (
                        <a href={`/skills/${linked.slug}`}>{linked.title}</a>
                      ) : (
                        p.skillId
                      )}
                      {p.reason && ` — ${p.reason}`}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          {relatedEntries.length > 0 && (
            <>
              <h2>Related skills</h2>
              <ul>
                {relatedEntries.map(
                  (s: SkillEntry): ReactElement => (
                    <li key={s.id}>
                      <a href={`/skills/${s.slug}`}>{s.title}</a> —{" "}
                      {curly(s.summary)}
                    </li>
                  ),
                )}
              </ul>
            </>
          )}
        </section>
      )}
      <SkillSource entry={entry} />
      <a href="/skills" className="text-link">
        All skills
        <Icon name="arrow-right" size={15} />
      </a>
    </>
  );
}

function SkillCard({ entry }: { readonly entry: SkillEntry }): ReactElement {
  return (
    <a href={`/skills/${entry.slug}`} className="recommendation skill-card">
      <h3>{entry.title}</h3>
      <p>{curly(entry.summary)}</p>
    </a>
  );
}

function SkillsHub({ skills, packages }: SkillsHubProps): ReactElement {
  // A pointer entry that the overlay places in a category sits there beside the skills.
  const listed: readonly SkillEntry[] = skills.manifest.filter(
    (entry: SkillEntry): boolean =>
      entry.kind === "skill" ||
      (entry.kind === "pointer" && entry.category !== ""),
  );
  const unplaced: readonly SkillEntry[] = skills.manifest.filter(
    (entry: SkillEntry): boolean =>
      entry.kind === "pointer" && entry.category === "",
  );
  const categories: readonly string[] = listed.map(
    (skill: SkillEntry): string => skill.category,
  );
  const orderedCategories: readonly string[] = [
    "plan",
    "build",
    "specialized",
    "fun",
  ].filter((category: string): boolean => categories.includes(category));
  return (
    <>
      <PageHeading
        title="Skills"
        description="Agent skills that help you plan, build, maintain, and ship. Pick what fits your current job."
      />
      <section
        className="skill-handoff"
        aria-label="Choose a skill with your agent"
      >
        <AgentBrands />
        <CopyText
          text="Read https://starter.uppercut-labs.com/skills.json and help me choose and install the public skill that fits my project."
          label="Choose a public skill"
          buttonLabel="Copy selection prompt"
          copiedLabel="Selection prompt copied"
          disclosureLabel="Read or select the selection prompt"
        />
      </section>
      <p className="muted">
        Skills are reusable instructions your agent follows. You do not need all
        of them. Start with the one that matches your next step.
      </p>
      <p className="muted">
        Looking for installable software?{" "}
        <a href="#packages">Browse Uppercut Labs packages</a>.
      </p>
      <SkillInstall />
      {orderedCategories.map(
        (cat: string): ReactElement => (
          <section key={cat} className="content-section">
            <h2>{categoryLabels[cat] || cat}</h2>
            {cat === "specialized" && (
              <p>
                Checking your Claude API bill? Read{" "}
                <a href="/skills/claude-api-usage">
                  how to check and reduce Claude API usage with prompt caching,
                  the Batch API and model choice
                </a>
                .
              </p>
            )}
            <div className="recommendation-list">
              {listed
                .filter((s: SkillEntry): boolean => s.category === cat)
                .sort(
                  (a: SkillEntry, b: SkillEntry): number =>
                    a.order - b.order || a.title.localeCompare(b.title),
                )
                .map(
                  (s: SkillEntry): ReactElement => (
                    <SkillCard key={`${s.kind}:${s.id}`} entry={s} />
                  ),
                )}
            </div>
          </section>
        ),
      )}
      {unplaced.length > 0 && (
        <section className="content-section">
          <h2>Ships with its product</h2>
          <p>
            These skills come with a product. Each page gives the product's own
            install steps.
          </p>
          <div className="recommendation-list">
            {unplaced
              .slice()
              .sort((a: SkillEntry, b: SkillEntry): number =>
                a.title.localeCompare(b.title),
              )
              .map(
                (s: SkillEntry): ReactElement => (
                  <SkillCard key={`${s.kind}:${s.id}`} entry={s} />
                ),
              )}
          </div>
        </section>
      )}
      <section id="packages" className="content-section">
        <h2>Uppercut Labs packages</h2>
        <p>
          The skills installer, plus tools and visual libraries published on
          npm.
        </p>
        <div className="recommendation-list">
          {packages.map(
            (entry: PackageEntry): ReactElement => (
              <div
                key={entry.name}
                className="recommendation skill-card package-card"
              >
                <h3>{entry.title}</h3>
                <p>{curly(entry.summary)}</p>
                <code>{entry.name}</code>
                <div className="package-links">
                  <ExternalLink
                    href={`https://www.npmjs.com/package/${entry.name}`}
                    label={`${entry.title} on npm`}
                  >
                    npm package
                    <Icon name="arrow-up-right" size={12} />
                  </ExternalLink>
                  <ExternalLink
                    href={entry.repository}
                    label={`${entry.title} source on GitHub`}
                  >
                    Source
                    <Icon name="arrow-up-right" size={12} />
                  </ExternalLink>
                </div>
              </div>
            ),
          )}
        </div>
      </section>
      <section className="content-section">
        <h2>Third-party recommendations</h2>
        <p>
          Skills and resources from other authors that complement this
          collection.
        </p>
        <a className="text-link" href="/skills/recommendations">
          Browse recommendations
          <Icon name="arrow-right" size={15} />
        </a>
      </section>
    </>
  );
}

function SkillRecommendations({
  groups,
}: SkillRecommendationsProps): ReactElement {
  return (
    <>
      <PageHeading
        title="Skill recommendations"
        description="Third-party skills and resources that complement the Starter Pack collection. These are not authored or maintained by Devin."
      />
      {groups.map(
        (group: SkillRecommendationGroup): ReactElement => (
          <section key={group.group} className="content-section">
            <div className="section-heading">
              <h2>{group.group}</h2>
              <p className="muted">{group.description}</p>
            </div>
            <div className="recommendation-list">
              {group.items.map(
                (item: SkillRecommendation): ReactElement => (
                  <div key={item.name} className="recommendation skill-card">
                    <h3>{item.title}</h3>
                    <p>{curly(item.description)}</p>
                    <span className="metadata">By {item.author}</span>
                  </div>
                ),
              )}
            </div>
          </section>
        ),
      )}
      <p className="muted">
        All skills above are authored by their respective creators. Source and
        installation:{" "}
        <ExternalLink href="https://github.com/mattpocock/skills">
          mattpocock/skills
          <Icon name="arrow-up-right" size={12} />
        </ExternalLink>{" "}
        and{" "}
        <ExternalLink href="https://aihero.dev/skills">
          aihero.dev
          <Icon name="arrow-up-right" size={12} />
        </ExternalLink>
      </p>
      <a href="/skills" className="text-link">
        Back to all skills
        <Icon name="arrow-right" size={15} />
      </a>
    </>
  );
}

function StyleHub({ guides }: StyleHubProps): ReactElement {
  return (
    <>
      <PageHeading
        title="Style guides"
        description="The coding conventions I use for my own projects and agent-directed work."
      />
      <div className="style-guide-grid">
        {guides.map(
          (guide: StyleGuideEntry): ReactElement => (
            <a className="style-guide-card" href={guide.route} key={guide.id}>
              <h2>{guide.title}</h2>
              {guide.status === "in-progress" && (
                <span className="style-status">In progress</span>
              )}
            </a>
          ),
        )}
      </div>
      <p className="muted style-hub-note">
        More languages will appear here as their guides take shape.
      </p>
    </>
  );
}

function StyleAgentLinks({ guide }: StyleGuideProps): ReactElement {
  const [copyStatus, setCopyStatus]: [
    CopyStatus,
    Dispatch<SetStateAction<CopyStatus>>,
  ] = useState<CopyStatus>("idle");
  const markdownUrl: string = `${resourceOrigin}${guide.route}.md`;

  async function copyAgentLink(): Promise<void> {
    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(markdownUrl);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }
  }

  return (
    <span className="style-agent-inline">
      <button type="button" onClick={copyAgentLink}>
        {copyStatus === "copied" ? "Agent link copied" : "Copy for agent"}
      </button>
      <a href={`${guide.route}.md`} download>
        Download agent guide
      </a>
      <span className="sr-only" role="status">
        {copyStatus === "copied" ? "Style guide address copied." : ""}
      </span>
      {copyStatus === "failed" && (
        <span className="style-agent-fallback" role="status">
          <label htmlFor="style-agent-address">
            Copy unavailable. Select this address:
          </label>
          <input id="style-agent-address" readOnly value={markdownUrl} />
        </span>
      )}
    </span>
  );
}

function StyleGuidePage({ guide }: StyleGuideProps): ReactElement {
  return (
    <>
      <PageHeading
        title={`${guide.title} style guide`}
        description={guide.humanSummary}
      />
      <div className="style-status-bar" aria-label="Guide status">
        {guide.status === "in-progress" && (
          <span className="style-status">In progress</span>
        )}
        <span>Version {guide.version}</span>
        <span>Updated {guide.updated}</span>
        <StyleAgentLinks guide={guide} />
      </div>
      <article
        className="prose style-guide-intro"
        dangerouslySetInnerHTML={{ __html: guide.introHtml }}
      />
      <article
        className="prose style-guide-prose"
        dangerouslySetInnerHTML={{ __html: guide.html }}
      />
    </>
  );
}

function findSkillPage(
  slug: string | null,
  skills: SiteSkills,
): ResolvedSkillPage | undefined {
  if (!slug) return undefined;
  const entry: SkillEntry | undefined = pageEntry(skills.manifest, slug);
  return entry ? { entry, lesson: skills.lessons[entry.id] } : undefined;
}

export function App({ path, data }: AppProps): ReactElement {
  const [currentPath, setCurrentPath] = useState<string>(
    (): string => path.replace(/\/$/, "") || "/",
  );
  const [transition, setTransition] = useState<{
    readonly direction: 1 | -1;
    readonly focusHeading: boolean;
  }>({ direction: 1, focusHeading: false });
  useEffect((): void => {
    setCurrentPath(path.replace(/\/$/, "") || "/");
  }, [path]);
  useEffect((): (() => void) => {
    function onPopState(): void {
      const nextPath = window.location.pathname.replace(/\/$/, "") || "/";
      setTransition((prev) => ({ ...prev, focusHeading: true }));
      setCurrentPath(nextPath);
    }
    window.addEventListener("popstate", onPopState);
    return (): void => window.removeEventListener("popstate", onPopState);
  }, []);
  const normalized: string = currentPath;
  useEffect((): void => {
    trackPlace(normalized, data.lessons);
  }, [normalized, data.lessons]);
  const flowStore = useFlowStore();
  function navigateFlow(
    at: "start" | "finish" | Step["key"],
    direction: 1 | -1,
  ): void {
    const target: string = placePath(at);
    if (direction === 1) trackAdvance(currentPath, target);
    flowStore.dispatch({ type: "visit", at });
    setTransition({ direction, focusHeading: true });
    if (typeof window !== "undefined")
      window.history.pushState(null, "", target);
    setCurrentPath(target);
  }
  function resumeFlow(state: FlowState): void {
    flowStore.replace(state);
    trackOption("start_path", "resumed_progress");
    const target: string = placePath(state.at);
    setTransition({ direction: 1, focusHeading: true });
    if (typeof window !== "undefined")
      window.history.pushState(null, "", target);
    setCurrentPath(target);
  }
  const phaseNumber: number = /^\/phases\/[123]$/.test(normalized)
    ? Number(normalized.at(-1))
    : 0;
  const phase: PhaseEntry | undefined = data.phases.find(
    (item: PhaseEntry): boolean => item.order === phaseNumber,
  );
  const lesson: LessonEntry | undefined = data.lessons.find(
    (item: LessonEntry): boolean => item.route === normalized,
  );
  const railPhase: number =
    phaseNumber || (lesson ? Number(lesson.phase.at(-1)) : 0);
  const skillSlug: string | null = normalized.startsWith("/skills/")
    ? normalized.slice("/skills/".length)
    : null;
  const skillPage: ResolvedSkillPage | undefined = findSkillPage(
    skillSlug,
    data.skills,
  );
  const styleGuide: StyleGuideEntry | undefined = data.styles.guides.find(
    (guide: StyleGuideEntry): boolean => guide.route === normalized,
  );
  const styleRoute: boolean =
    normalized === "/style" || normalized.startsWith("/style/");
  const reducedMotion: boolean | null = useReducedMotion();
  const stepIndex: number = phase1Steps.findIndex(
    (step: Step): boolean => stepPath(step.key) === normalized,
  );
  const activeStep: Step | undefined =
    stepIndex >= 0 ? phase1Steps[stepIndex] : undefined;
  const previousStep: Step | undefined =
    stepIndex > 0 ? phase1Steps[stepIndex - 1] : undefined;
  const stepBackHref: string = previousStep ? stepPath(previousStep.key) : "/";
  const guidedDefinition: GuidedPhaseDefinition | undefined = phase
    ? guidedPhase(phase.order)
    : undefined;
  const nextPhase: readonly [href: string, label: string] =
    phaseNumber === 1
      ? [phasePath(2, stepsOf(2, phaseSteps)[0]?.key ?? ""), "Start Phase 2"]
      : phaseNumber === 2
        ? [phasePath(3, stepsOf(3, phaseSteps)[0]?.key ?? ""), "Start Phase 3"]
        : ["/", "Back to the start"];
  const isStepFinish: boolean = normalized === "/start/finish";
  const phaseStore = usePhaseStore();
  const phaseMatch: RegExpExecArray | null =
    /^\/phase-([23])\/([a-z0-9-]+)$/.exec(normalized);
  const guidedPhaseNumber: PhaseNumber | undefined = phaseMatch
    ? (Number(phaseMatch[1]) as PhaseNumber)
    : undefined;
  const guidedPhaseSteps: readonly PhaseStep[] = guidedPhaseNumber
    ? stepsOf(guidedPhaseNumber, phaseSteps)
    : [];
  const phaseStepIndex: number = guidedPhaseSteps.findIndex(
    (step: PhaseStep): boolean => step.key === phaseMatch?.[2],
  );
  const activePhaseStep: PhaseStep | undefined =
    phaseStepIndex >= 0 ? guidedPhaseSteps[phaseStepIndex] : undefined;
  const isPhaseFinish: boolean =
    guidedPhaseNumber !== undefined && phaseMatch?.[2] === "finish";
  function phaseBackPath(phase: PhaseNumber, index: number): string {
    const steps: readonly PhaseStep[] = stepsOf(phase, phaseSteps);
    const previous: PhaseStep | undefined = steps[index - 1];
    if (previous) return phasePath(phase, previous.key);
    return phase === 2 ? "/start/finish" : phaseFinishPath(2);
  }
  function navigatePhase(target: string, direction: 1 | -1): void {
    if (direction === 1) trackAdvance(currentPath, target);
    const match = /^\/phase-([23])\/([a-z0-9-]+)$/.exec(target);
    if (match)
      phaseStore.dispatch({
        type: "visit",
        phase: Number(match[1]) as PhaseNumber,
        at: match[2] ?? "",
      });
    setTransition({ direction, focusHeading: true });
    if (typeof window !== "undefined")
      window.history.pushState(null, "", target);
    setCurrentPath(target);
  }
  const lastStep: Step | undefined = phase1Steps.at(-1);
  const stepFinishBackHref: string = lastStep ? stepPath(lastStep.key) : "/";
  const phaseView: ReactElement | null =
    guidedPhaseNumber !== undefined && (activePhaseStep || isPhaseFinish) ? (
      <main id="main" className="step-workspace">
        <AnimatePresence
          mode="wait"
          custom={transition.direction}
          initial={false}
        >
          {activePhaseStep ? (
            <PhaseStepPage
              key={activePhaseStep.key}
              step={activePhaseStep}
              state={phaseStore.state}
              phase1={flowStore.state.choices}
              backHref={phaseBackPath(guidedPhaseNumber, phaseStepIndex)}
              direction={transition.direction}
              focusHeading={transition.focusHeading}
              onEvent={(event: PhaseEvent): void => phaseStore.dispatch(event)}
              onContinue={(): void => {
                const next: PhaseStep | undefined =
                  guidedPhaseSteps[phaseStepIndex + 1];
                navigatePhase(
                  next
                    ? phasePath(guidedPhaseNumber, next.key)
                    : phaseFinishPath(guidedPhaseNumber),
                  1,
                );
              }}
              onBack={(): void =>
                navigatePhase(
                  phaseBackPath(guidedPhaseNumber, phaseStepIndex),
                  -1,
                )
              }
            />
          ) : (
            <PhaseFinishPage
              key={`finish-${guidedPhaseNumber}`}
              phase={guidedPhaseNumber}
              state={phaseStore.state}
              phase1={flowStore.state.choices}
              backHref={phaseBackPath(
                guidedPhaseNumber,
                guidedPhaseSteps.length,
              )}
              direction={transition.direction}
              focusHeading={transition.focusHeading}
              onBack={(): void =>
                navigatePhase(
                  phaseBackPath(guidedPhaseNumber, guidedPhaseSteps.length),
                  -1,
                )
              }
            />
          )}
        </AnimatePresence>
      </main>
    ) : null;
  const guidedView: ReactElement | null = phaseView ? (
    phaseView
  ) : activeStep || isStepFinish ? (
    <main id="main" className="step-workspace">
      <AnimatePresence
        mode="wait"
        custom={transition.direction}
        initial={false}
      >
        {activeStep ? (
          <StepPage
            key={activeStep.key}
            step={activeStep}
            backHref={stepBackHref}
            checked={flowStore.state.checked}
            choices={flowStore.state.choices}
            recommendations={data.recommendations}
            direction={transition.direction}
            focusHeading={transition.focusHeading}
            history={flowStore.state.history}
            onToggle={(checkId: string, done: boolean): void =>
              flowStore.dispatch({
                type: done ? "check" : "uncheck",
                check: checkId,
                by: "learner",
              })
            }
            onUndo={(changeId: string): void =>
              flowStore.dispatch({ type: "undo", change: changeId })
            }
            onAgentProgress={(checkId: string, done: boolean): void =>
              flowStore.dispatch({
                type: done ? "check" : "uncheck",
                check: checkId,
                by: "agent",
              })
            }
            onChoose={(field: "aiApp" | "builder", value: string): void =>
              flowStore.dispatch({ type: "choose", field, value })
            }
            onFlowEvent={(event: FlowEvent): void => flowStore.dispatch(event)}
            onContinue={(): void => {
              const next = applyFlowEvent(
                { ...flowStore.state, at: activeStep.key },
                { type: "continue" },
              );
              navigateFlow(next.at, 1);
            }}
            onBack={(): void => {
              const prev = applyFlowEvent(
                { ...flowStore.state, at: activeStep.key },
                { type: "back" },
              );
              navigateFlow(prev.at, -1);
            }}
          />
        ) : (
          <StepFinishPage
            key="finish"
            checked={flowStore.state.checked}
            choices={flowStore.state.choices}
            agentPrompt={data.phase2Prompt}
            onFlowEvent={(event: FlowEvent): void => flowStore.dispatch(event)}
            backHref={stepFinishBackHref}
            direction={transition.direction}
            focusHeading={transition.focusHeading}
            onBack={(): void => {
              const prev = applyFlowEvent(
                { ...flowStore.state, at: "finish" },
                { type: "back" },
              );
              navigateFlow(prev.at, -1);
            }}
          />
        )}
      </AnimatePresence>
    </main>
  ) : normalized === "/" ? (
    <GuidedStart
      firstStepHref={stepPath(phase1Steps[0]?.key ?? "ai-app")}
      phases={<PhaseCards />}
      rail={<ContextRail phase={0} recommendations={data.recommendations} />}
      saved={flowStore.state}
      ready={flowStore.loaded}
      onResume={resumeFlow}
    />
  ) : phase && guidedDefinition ? (
    <GuidedPhase
      phase={phase}
      definition={guidedDefinition}
      heading={
        <>
          <PageHeading
            title={`Phase ${phaseNumber}: ${phase.title}`}
            description={phase.summary}
          />
          {(phaseNumber === 2 || phaseNumber === 3) && (
            <p className="phase-guided-start">
              <a
                className={cn(buttonVariants({ size: "lg" }), "primary-action")}
                href={phasePath(
                  phaseNumber,
                  stepsOf(phaseNumber, phaseSteps)[0]?.key ?? "",
                )}
              >
                Go step by step
                <Icon name="arrow-right" size={16} />
              </a>
            </p>
          )}
          {phaseNumber === 3 && (
            <div className="notice">
              <Icon name="book-open" size={18} />
              <p>
                Phase 3 builds on the project you made in Phase 2. If you
                haven’t finished Phase 2,{" "}
                <a href="/phases/2">continue with Phase 2</a>.
              </p>
            </div>
          )}
        </>
      }
      insertBefore={
        phaseNumber === 1
          ? {
              "use-the-setup-you-have": (
                <Prompt
                  prompt={data.prompt}
                  instructionPacket={data.instructionPacket}
                />
              ),
            }
          : {}
      }
      after={
        phaseNumber === 2
          ? {
              "bring-progress": <Prompt prompt={data.phase2Prompt} phase2 />,
              computer: (
                <p className="prose">
                  Want to see your saved progress?{" "}
                  <a href="/artifacts#workbench-download">
                    Download the Progress Workbench
                  </a>
                  .
                </p>
              ),
            }
          : {}
      }
      agentFiles={<AgentFiles phase={phaseNumber} />}
      next={{ href: nextPhase[0], label: nextPhase[1] }}
    />
  ) : null;
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="brand-header">
        <div className="brand">
          <a className="brand-mark" href="/" aria-label="Starter Pack home">
            <img src="/starter-logo.png" alt="" width="32" height="32" />
          </a>
          <div className="brand-wordmark">
            <a className="brand-name" href="/">
              Starter Pack
            </a>
            <span className="brand-attribution">
              by{" "}
              <ExternalLink href="https://devthomas.site">
                Devin Thomas <Icon name="arrow-up-right" size={12} />
              </ExternalLink>
            </span>
          </div>
        </div>
        <nav className="header-links" aria-label="Site links">
          <a
            className="header-guide"
            href="/guide"
            aria-current={path === "/guide" ? "page" : undefined}
          >
            Guide
          </a>
          <a
            className="header-guide"
            href={styleRoute ? "/style" : "/skills"}
            aria-label={styleRoute ? "Style guides" : undefined}
          >
            <Icon name="book-open" size={16} />
            {styleRoute ? "Style" : "Skills"}
          </a>
          <a className="header-guide" href="/contact">
            Feedback
          </a>
          <SiteMenu links={nav} current={normalized} />
        </nav>
        <ThemeToggle />
      </header>
      {!styleRoute &&
        !activeStep &&
        !isStepFinish &&
        !phaseView &&
        normalized !== "/" && (
          <nav className="progress-rail" aria-label="The three phases">
            {phaseSummaries.map(
              (summary: PhaseSummary): ReactElement => (
                <a
                  href={`/phases/${summary.number}`}
                  key={summary.number}
                  className={`phase-${summary.number} ${railPhase === summary.number ? "active" : ""}`}
                  aria-current={
                    phaseNumber === summary.number ? "page" : undefined
                  }
                >
                  <span className="step-number">
                    <Icon name={summary.icon} size={22} />
                  </span>
                  <span className="progress-label">
                    <small>{`Phase ${summary.number}`}</small>
                    <span className="phase-full-label">{summary.title}</span>
                    <span className="phase-short-label">
                      {summary.shortLabel}
                    </span>
                  </span>
                </a>
              ),
            )}
          </nav>
        )}
      {guidedView ?? (
        <div className={`workspace${styleRoute ? " style-workspace" : ""}`}>
          <main id="main" className="workspace-main">
            <motion.div
              initial={false}
              animate={{ x: 0, opacity: 1 }}
              transition={{ duration: reducedMotion ? 0 : 0.24 }}
            >
              {normalized === "/guide" ? (
                <>
                  <PageHeading
                    title="Guide"
                    description="Follow the pack with your agent, or browse each phase at your own pace."
                  />
                  <section className="content-section">
                    <div className="section-heading">
                      <h2>Phases</h2>
                    </div>
                    <PhaseCards />
                  </section>
                  <article
                    className="content-section prose"
                    dangerouslySetInnerHTML={{ __html: data.pages.guide }}
                  />

                  <Prompt
                    prompt={data.prompt}
                    instructionPacket={data.instructionPacket}
                  />
                </>
              ) : normalized === "/help/cloudflare-iphone" ? (
                <>
                  <PageHeading
                    title="Deploy a static site to Cloudflare from your iPhone"
                    description="Phase 1 extra credit: turn website files from your agent into a public site using Files and Safari."
                  />
                  <div className="phase-content help-guide">
                    <article
                      className="prose"
                      dangerouslySetInnerHTML={{
                        __html: data.pages.cloudflareIphone,
                      }}
                    />
                  </div>
                  <div className="step-actions">
                    <a
                      className={cn(
                        buttonVariants({ variant: "outline", size: "lg" }),
                        "secondary-action",
                      )}
                      href="/phases/1#extra-credit-put-your-app-online"
                    >
                      Back to Phase 1 extra credit
                    </a>
                  </div>
                </>
              ) : lesson ? (
                <>
                  <PageHeading
                    title={lesson.title}
                    description={lesson.summary}
                  />
                  <div className="phase-content help-guide">
                    <article
                      className="prose"
                      dangerouslySetInnerHTML={{ __html: lesson.html }}
                    />
                  </div>
                  <div className="step-actions">
                    <a
                      className={cn(
                        buttonVariants({ variant: "outline", size: "lg" }),
                        "secondary-action",
                      )}
                      href={`/phases/${lesson.phase.at(-1)}`}
                    >
                      Back to Phase {lesson.phase.at(-1)}
                    </a>
                  </div>
                </>
              ) : normalized === "/recommendations" ? (
                <>
                  <PageHeading
                    title="Recommendations"
                    description="Start with the required tools, choose one instant builder, and keep Vercel as an optional hosting path."
                  />
                  <p className="muted">
                    Tool links open in a new tab so you can return to the pack.
                  </p>
                  <div className="recommendation-groups">
                    <section
                      id="choose-your-agent"
                      className="recommendation-group"
                    >
                      <div className="recommendation-group-heading">
                        <h2>Choose your development harness</h2>
                        <p>
                          Your primary agent helps across Phase 1 and works on
                          project files and development tools during Phase 2.
                          Pick one of these four, listed in order of preference.
                          Each card names the plan Starter Pack expects and what
                          it includes. Your phone companion below comes with the
                          same plan.
                        </p>
                      </div>
                      <div className="recommendation-list">
                        {data.recommendations
                          .filter(
                            (item: RecommendationEntry): boolean =>
                              item.category === "harness",
                          )
                          .map(
                            (
                              item: RecommendationEntry,
                              rank: number,
                            ): ReactElement => (
                              <RecommendationCard
                                item={item}
                                rank={rank}
                                key={item.id}
                              />
                            ),
                          )}
                      </div>
                    </section>
                    <section
                      id="choose-your-ide"
                      className="recommendation-group sr-only"
                    >
                      <div className="recommendation-group-heading">
                        <h2>IDE for your harness</h2>
                        <p>
                          Your agent installs and configures it as part of the
                          approved setup batch.
                        </p>
                      </div>
                      <ul>
                        <li>
                          <strong>Antigravity:</strong>{" "}
                          <ExternalLink href="https://antigravity.google/download">
                            Antigravity IDE
                          </ExternalLink>
                        </li>
                        <li>
                          <strong>Grok Build:</strong>{" "}
                          <ExternalLink href="https://grok.com/product/download">
                            Grok Build desktop app
                          </ExternalLink>
                        </li>
                        <li>
                          <strong>
                            All other routes, including ChatGPT/Codex and Claude
                            Code:
                          </strong>{" "}
                          <ExternalLink href="https://code.visualstudio.com/">
                            VS Code
                          </ExternalLink>
                        </li>
                      </ul>
                    </section>
                    <section className="recommendation-group">
                      <div className="recommendation-group-heading">
                        <h2>Required accounts and tools</h2>
                        <p>
                          Start with a companion on your phone, then prepare
                          these apps and accounts.
                        </p>
                      </div>
                      <div className="recommendation-list">
                        {data.recommendations
                          .filter(
                            (item: RecommendationEntry): boolean =>
                              item.requirement === "required",
                          )
                          .map(
                            (item: RecommendationEntry): ReactElement => (
                              <RecommendationCard item={item} key={item.id} />
                            ),
                          )}
                      </div>
                    </section>
                    <section className="recommendation-group">
                      <div className="recommendation-group-heading">
                        <h2>Choose one instant builder</h2>
                        <p>
                          Google AI Studio is my pick. These are all recommended
                          options for making your first working thing.
                        </p>
                      </div>
                      <div className="recommendation-list">
                        {data.recommendations
                          .filter(
                            (item: RecommendationEntry): boolean =>
                              item.category === "instant-builder",
                          )
                          .sort(
                            (
                              a: RecommendationEntry,
                              b: RecommendationEntry,
                            ): number =>
                              a.id === "google-ai-studio"
                                ? -1
                                : b.id === "google-ai-studio"
                                  ? 1
                                  : 0,
                          )
                          .map(
                            (item: RecommendationEntry): ReactElement => (
                              <RecommendationCard item={item} key={item.id} />
                            ),
                          )}
                      </div>
                    </section>
                    <section className="recommendation-group">
                      <div className="recommendation-group-heading">
                        <h2>Optional hosting: Vercel</h2>
                        <p>
                          Vercel is an alternate deployment option, not a
                          required account.
                        </p>
                      </div>
                      <div className="recommendation-list">
                        {data.recommendations
                          .filter(
                            (item: RecommendationEntry): boolean =>
                              item.category === "hosting" &&
                              item.requirement === "optional",
                          )
                          .map(
                            (item: RecommendationEntry): ReactElement => (
                              <RecommendationCard item={item} key={item.id} />
                            ),
                          )}
                      </div>
                    </section>
                  </div>
                </>
              ) : normalized === "/style" ? (
                <StyleHub guides={data.styles.guides} />
              ) : styleGuide ? (
                <StyleGuidePage guide={styleGuide} />
              ) : normalized === "/resources" ? (
                <>
                  <PageHeading
                    title="Agent resources"
                    description="These addresses are for your agent to read. Copy one when it asks for a specific file."
                  />
                  <p className="muted">
                    Reading on your own?{" "}
                    <a className="text-link" href="/guide">
                      Open the guide
                    </a>
                    . To begin with an agent,{" "}
                    <a className="text-link" href="/guide#starting-prompt">
                      go to the starting prompt
                    </a>
                    .
                  </p>
                  <p>
                    Building on the Claude API? See{" "}
                    <a href="/skills/claude-api-usage">
                      how to check and reduce Claude API usage
                    </a>
                    : prompt caching, the Batch API, model choice and effort.
                  </p>
                  <p className="muted">
                    Addresses are selectable text. On iPhone, touch and hold an
                    address to copy it, or use Copy address.
                  </p>
                  <Resources />
                  <p>
                    <a className="text-link" href="/artifacts">
                      Progress and planning templates{" "}
                      <Icon name="arrow-right" size={15} />
                    </a>
                  </p>
                  <section className="content-section">
                    <h2>Phase guides</h2>
                    {phaseSummaries.map(
                      (summary: PhaseSummary): ReactElement => (
                        <details
                          className="phase-resource agent-files"
                          key={summary.number}
                        >
                          <summary>
                            Phase {summary.number}: {summary.title}
                          </summary>
                          <p>
                            <a
                              className="text-link"
                              href={`/phases/${summary.number}`}
                            >
                              Read Phase {summary.number}{" "}
                              <Icon name="arrow-right" size={15} />
                            </a>
                          </p>
                          <Resources phase={summary.number} />
                        </details>
                      ),
                    )}
                  </section>
                </>
              ) : normalized === "/artifacts" ? (
                <>
                  <PageHeading
                    title="Progress and planning templates"
                    description="Your agent uses these starter files to keep your progress and prepare your project. You review its summaries and decide what to do next."
                  />
                  <p className="muted">
                    Copy an address into your agent if it asks for a template.
                  </p>
                  <section
                    className="field-lesson"
                    aria-labelledby="workbench-download"
                  >
                    <h2 id="workbench-download">
                      See your progress on your own computer
                    </h2>
                    <p>
                      Download the Workbench, then open it with your saved
                      progress JSON. Your agent keeps the record up to date.
                    </p>
                    <a
                      className={cn(
                        buttonVariants({ size: "lg" }),
                        "primary-action",
                      )}
                      href="/artifacts/progress-workbench/index.html"
                      download="index.html"
                    >
                      Download Progress Workbench{" "}
                      <Icon name="download" size={18} />
                    </a>
                  </section>
                  <ResourceList items={templateResources} />
                  <p>
                    <a className="text-link" href="/resources">
                      All agent resources
                    </a>
                  </p>
                  <a className="text-link" href="/guide#starting-prompt">
                    Go to the starting prompt
                  </a>
                </>
              ) : normalized === "/contact" ? (
                <Feedback />
              ) : normalized === "/about" ? (
                <>
                  <PageHeading
                    title="About Starter Pack"
                    description="I’m Devin Thomas. This is the collection of tools and guidance I would give a friend who wants to start building with an AI agent."
                  />
                  <article
                    className="prose"
                    dangerouslySetInnerHTML={{ __html: data.pages.about }}
                  />

                  <a
                    href="/"
                    className={cn(
                      buttonVariants({ size: "lg" }),
                      "primary-action",
                    )}
                  >
                    Get Started
                    <Icon name="arrow-right" size={16} />
                  </a>
                </>
              ) : normalized === "/skills" ? (
                <SkillsHub skills={data.skills} packages={data.packages} />
              ) : normalized === "/skills/recommendations" ? (
                <SkillRecommendations groups={data.skills.recommendations} />
              ) : normalized.startsWith("/skills/") && skillPage ? (
                <SkillPage
                  entry={skillPage.entry}
                  lesson={skillPage.lesson}
                  manifest={data.skills.manifest}
                  lessons={data.skills.lessons}
                />
              ) : (
                <>
                  <PageHeading
                    title="Page not found"
                    description="This page is not in the pack. The guide is a good place to pick up again."
                  />
                  <a
                    href="/guide"
                    className={cn(
                      buttonVariants({ size: "lg" }),
                      "primary-action",
                    )}
                  >
                    Open the guide
                    <Icon name="arrow-right" size={16} />
                  </a>
                </>
              )}
            </motion.div>
          </main>
          {!styleRoute && (
            <ContextRail
              phase={phaseNumber}
              recommendations={data.recommendations}
            />
          )}
        </div>
      )}
      {!activeStep && !isStepFinish && !phaseView && (
        <footer className="site-footer">
          <div>
            <strong>Starter Pack</strong>
            <span>By Devin Thomas / Uppercut Labs</span>
          </div>
          <nav aria-label="Footer">
            {nav.map(
              ([href, label]: NavigationLink): ReactElement => (
                <a
                  key={href}
                  href={href}
                  aria-current={normalized === href ? "page" : undefined}
                >
                  {label}
                </a>
              ),
            )}
            <a href="/prompts/get-started.txt" download>
              <Icon name="download" size={13} />
              Download prompt (.txt)
            </a>
            <AnalyticsSettings />
          </nav>
        </footer>
      )}
      <ConsentBar />
    </div>
  );
}

function PageHeading({ title, description }: PageHeadingProps): ReactElement {
  return (
    <div className="page-heading">
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
  );
}
