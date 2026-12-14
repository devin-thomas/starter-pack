import type { CSSProperties, ReactElement } from "react";

export const iconNames = [
  "arrow-right",
  "arrow-up-right",
  "book-open",
  "check",
  "clipboard",
  "download",
  "file-text",
  "lock-keyhole",
  "monitor",
  "shield-check",
  "smartphone",
  "terminal",
  "sprout",
  "blocks",
  "compass",
  "list-checks",
  "folder-git-2",
  "file-json",
  "database",
  "rocket",
  "settings-2",
  "route",
  "info",
  "circle-question-mark",
  "lightbulb",
  "music",
] as const;
export type IconName = (typeof iconNames)[number];

type IconProps = {
  readonly name: IconName;
  readonly size?: number;
  readonly className?: string;
};

export function Icon({
  name,
  size = 20,
  className = "",
}: IconProps): ReactElement {
  const mask: string = `url("/icons/interface/${name}.svg")`;
  return (
    <span
      aria-hidden="true"
      className={`ui-icon ${className}`}
      style={{
        width: size,
        height: size,
        maskImage: mask,
        WebkitMaskImage: mask,
      }}
    />
  );
}

type BrandDefinition = {
  readonly name: string;
  readonly color: boolean;
};

const brands = {
  chatgpt: { name: "ChatGPT", color: false },
  claude: { name: "Claude", color: true },
  antigravity: { name: "Antigravity", color: true },
  cursor: { name: "Grok Build", color: false },
  github: { name: "GitHub", color: false },
  cloudflare: { name: "Cloudflare", color: true },
  neon: { name: "Neon", color: false },
  "google-ai-studio": { name: "Google AI Studio", color: true },
  lovable: { name: "Lovable", color: true },
  replit: { name: "Replit", color: true },
  vercel: { name: "Vercel", color: false },
  tailscale: { name: "Tailscale", color: false },
  "grok-bot": { name: "Grok Bot", color: false },
  anthropic: { name: "Anthropic", color: false },
  xai: { name: "xAI", color: false },
  google: { name: "Google", color: true },
  gemini: { name: "Gemini", color: true },
  codex: { name: "Codex", color: false },
  v0: { name: "v0", color: false },
  youtube: { name: "YouTube", color: true },
  apple: { name: "Apple", color: false },
  android: { name: "Android", color: false },
  linux: { name: "Linux", color: false },
  windows: { name: "Windows", color: true },
  git: { name: "Git", color: false },
  python: { name: "Python", color: false },
  mcp: { name: "MCP", color: false },
  pypi: { name: "PyPI", color: false },
  npm: { name: "npm", color: false },
  vscode: { name: "VS Code", color: true },
  "muse-color": { name: "Muse", color: true },
  muse: { name: "Muse", color: false },
  opencode: { name: "OpenCode", color: false },
} as const satisfies Readonly<Record<string, BrandDefinition>>;
export type BrandName = keyof typeof brands;

type CommonAgent = {
  readonly name: BrandName;
  /** What a learner opens on the phone. */
  readonly label: string;
  /** The coding agent on the computer. */
  readonly harness: string;
};

/** The four supported providers, in Devin's order of recommendation. */
export const commonAgents = [
  { name: "claude", label: "Claude", harness: "Claude Code" },
  { name: "grok-bot", label: "Grok Bot", harness: "Grok Build" },
  { name: "antigravity", label: "Antigravity", harness: "Antigravity" },
  { name: "chatgpt", label: "ChatGPT", harness: "Codex" },
] as const satisfies readonly CommonAgent[];

/** Marks whose file is a PNG; every other mark is an SVG. */
const pngBrands: ReadonlySet<string> = new Set(["google-ai-studio", "vscode"]);

export function isBrandName(name: string): name is BrandName {
  return Object.hasOwn(brands, name);
}

type BrandIconProps = {
  readonly name: BrandName;
  readonly size?: number;
};

export function BrandIcon({ name, size = 24 }: BrandIconProps): ReactElement {
  const src: string = `/icons/brands/${name}.${pngBrands.has(name) ? "png" : "svg"}`;
  const style: CSSProperties = { width: size, height: size };
  return brands[name].color ? (
    <img
      className={`brand-icon brand-icon-${name}`}
      src={src}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
    />
  ) : (
    <span
      aria-hidden="true"
      className={`brand-icon brand-icon-mask brand-icon-${name}`}
      style={{
        ...style,
        maskImage: `url("${src}")`,
        WebkitMaskImage: `url("${src}")`,
      }}
    />
  );
}

export function AgentBrands(): ReactElement {
  return (
    <div className="agent-destinations">
      <p>Supported chat agents</p>
      <ul className="agent-brands" aria-label="Agents for your starting prompt">
        {commonAgents.map(
          ({ name, label }: CommonAgent): ReactElement => (
            <li key={name}>
              <BrandIcon name={name} />
              <span>{label}</span>
            </li>
          ),
        )}
      </ul>
    </div>
  );
}
