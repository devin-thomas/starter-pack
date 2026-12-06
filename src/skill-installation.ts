import { generatedCatalog } from "./skill-catalog";
import type { InstallKind, ProductInstall, SkillEntry } from "./site-data";

export type SkillInstallation = {
  readonly package: string;
  readonly description: string;
  readonly command: string;
  readonly prompt: string;
};

export const skillsPackage: string = "@uppercut-labs/skills";
export const skillsPackageUrl: string = `https://www.npmjs.com/package/${skillsPackage}`;
export const skillsInstallDescription: string = `${skillsPackage} is the premier and primary way to get Uppercut Labs agent skills. Pick a skill and the installer brings along its required skill dependencies. Requires Node.js 22 or newer.`;
export const skillHosts = [
  "codex",
  "claude",
  "grok-build",
  "antigravity",
  "grokbot",
] as const;
export type SkillHost = (typeof skillHosts)[number];

/** The installer version of the release this site is synced to (catalog/install.json). */
export const installerVersion: string = generatedCatalog.install.version;

const installKindLabels: Readonly<Record<InstallKind, string>> = {
  pypi: "Install from PyPI",
  npm: "Install from npm",
  "app-download": "Download the app",
  "plugin-marketplace": "Install the plugin",
  repository: "Copy the skill from the repository",
};

export function installKindLabel(kind: InstallKind): string {
  return installKindLabels[kind];
}

/** True for an install step whose text is a command to run (the others are sentences). */
export function isCommandStep(step: ProductInstall): boolean {
  return step.kind === "pypi" || step.kind === "npm";
}

/** The addresses of the skills an entry's product ships, as text for an agent. */
function productSkills(entry: SkillEntry): string {
  return (entry.product?.skills ?? [])
    .map(
      (skill): string =>
        skill.hostedUrl ??
        `https://github.com/${skill.repository}/blob/HEAD/${skill.path}`,
    )
    .join(", ");
}

/** What the product's own install steps ask for, first step first. */
function productInstallation(entry: SkillEntry): SkillInstallation {
  const product = entry.product;
  if (product === null || product.install.length === 0)
    throw new Error(`No install steps for ${entry.id}`);
  const steps: readonly ProductInstall[] = product.install;
  return {
    package: product.title,
    description: `The ${entry.title} skill ships with ${product.title}, separately from ${skillsPackage}. Follow ${product.title}'s own install steps below.`,
    command: (steps.find(isCommandStep) ?? steps[0])?.text ?? "",
    prompt: `Help me install and use ${product.title} and its agent skill. ${steps
      .map(
        (step: ProductInstall): string =>
          `${installKindLabels[step.kind]}: ${step.text} (${step.url}).`,
      )
      .join(
        " ",
      )} Then read the skill at ${productSkills(entry)} and follow its setup instructions. Report any installation failure.`,
  };
}

export function skillInstallation(
  entry?: SkillEntry,
  host: SkillHost = "codex",
): SkillInstallation {
  if (entry?.id === "agent-prompt" && entry.kind === "skill") {
    return {
      package: skillsPackage,
      description:
        "Install Agent Prompt with the Uppercut Labs skills installer.",
      command: `npx ${skillsPackage}@${installerVersion} add agent-prompt --host ${host} --project .`,
      prompt: `Install agent-prompt for this project's agent host using @uppercut-labs/skills@${installerVersion}, then help me add a branded handoff that follows the project's visual style.`,
    };
  }
  if (entry && entry.kind !== "skill") return productInstallation(entry);
  return {
    package: skillsPackage,
    description: skillsInstallDescription,
    command: entry
      ? `npx ${skillsPackage} add ${entry.id} --host ${host} --project .`
      : `npx ${skillsPackage} list`,
    prompt: entry
      ? `Install the ${entry.title} skill (${entry.id}) for this project using ${skillsPackage}, the primary Uppercut Labs skills installer. Identify my agent host and project folder, then run npx ${skillsPackage} add ${entry.id} --host <host> --project <project-folder> with the actual values. Supported hosts: ${skillHosts.join(", ")}. Keep required skill dependencies enabled. Read the installed skill and help me use it for my next task. Report any installation failure or existing-file conflict.`
      : `Help me choose and install an Uppercut Labs agent skill using ${skillsPackage}, the premier and primary way to get these skills. Run npx ${skillsPackage} list, match a skill to my next task, and identify my agent host and project folder. Then run npx ${skillsPackage} add <skillname> --host <host> --project <project-folder> with the actual values. Supported hosts: ${skillHosts.join(", ")}. Keep required skill dependencies enabled. Read the installed skill and help me use it. Some skills ship with their own product instead of the installer: their pages give that product's install steps. Report any installation failure or existing-file conflict.`,
  };
}

const fence = "```";

export function skillInstallationMarkdown(entry?: SkillEntry): string {
  const installation: SkillInstallation = skillInstallation(entry);
  const product: ProductInstall[] | null =
    entry && entry.kind !== "skill" && entry.product
      ? [...entry.product.install]
      : null;
  const steps: string = product
    ? product
        .map((step: ProductInstall): string =>
          isCommandStep(step)
            ? `${installKindLabels[step.kind]}:\n\n${fence}sh\n${step.text}\n${fence}\n\nDetails: ${step.url}`
            : `${installKindLabels[step.kind]}: ${step.text}\n\nDetails: ${step.url}`,
        )
        .join("\n\n") + "\n\n"
    : `${fence}sh\n${installation.command}\n${fence}\n\n`;
  const hostNote: string =
    entry && entry.kind === "skill"
      ? "Run in your project folder. This command selects Codex; replace codex with your host: " +
        skillHosts.join(", ") +
        ".\n\n"
      : "";
  const trailer: string = product
    ? ""
    : `\n[npm package](${skillsPackageUrl})\n`;
  return `## Get ${entry?.title ?? "the skills"}\n\n${installation.description}\n\n${steps}${hostNote}Copy this prompt to your agent:\n\n${fence}text\n${installation.prompt}\n${fence}\n${trailer}`;
}
