import { cp, readFile, readdir, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import { Marked } from "marked";
import type { LessonEntry, SiteData, SkillEntry, SkillLesson } from "../src/site-data";
import { skillInstallation, skillInstallationMarkdown } from "../src/skill-installation";
import { generatedCatalog, listingOrder, pageEntries, skillEntries } from "../src/skill-catalog";
import { googleResourcePolicy, googlebotPolicy } from "./crawler-policy";
import { createHash } from "node:crypto";
import { parseRegistry, projectPhaseRequirements } from "../src/workbench/registry";
import siteOrigins from "../src/site-origin.json";
import { readingRoutes, staticRoutes } from "../src/reading-routes";
import { phase1Steps, stepPath } from "../src/flow";
import { phasePageText, phaseFinishPath, phasePath, visibleChecks } from "../src/phase-flow";
import { phaseSteps } from "../src/phase-steps";

const headingIcons: Readonly<Record<string, string>> = {
  "How the companion works": "compass",
  "What you will own": "folder-git-2",
  "What is available now": "route",
  "Approach": "blocks",
  "Privacy and your progress": "shield-check",
  "Recommendations": "compass",
  "Start with your agent": "terminal",
  "Prepare your apps and accounts": "lock-keyhole",
  "Make one app that does something": "blocks",
  "Choose what happens to this first build": "route",
  "Save your place": "file-json",
  "Bring your progress with you": "folder-git-2",
  "Complete Computer Setup": "monitor",
  "Connect and exchange a file": "smartphone",
  "Plan your project with your agent": "list-checks",
  "Build and put it online": "rocket",
  "Finish with something you can return to": "check",
  "Choose your project": "folder-git-2",
  "Choose what an agent should do": "compass",
  "Prove it with a real client": "check",
  "Save your milestones": "file-json",
  "Choose the idea you want to grow": "sprout",
  "Make decisions visible": "file-text",
  "Add complexity for a reason": "settings-2",
};

const headingBrandIcons: Readonly<Record<string, string>> = {
  "Build with Codex": "chatgpt",
};

function escapeAttribute(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// A fresh renderer keeps duplicate heading IDs deterministic within each page.
export async function renderProse(markdown: string) {
  const headingIds = new Set<string>();
  const proseMarkdown = new Marked({
    renderer: {
      heading({ text, tokens, depth }) {
        const label = this.parser.parseInline(tokens);
        const slug =
          label
            .replace(/<[^>]+>/g, "")
            .toLowerCase()
            .replace(/&[^;]+;/g, "")
            .replace(/[^a-z0-9\s-]/g, "")
            .trim()
            .replace(/[\s-]+/g, "-") || "section";
        let id = slug;
        for (let suffix = 2; headingIds.has(id); suffix++) id = `${slug}-${suffix}`;
        headingIds.add(id);
        const brandIcon = (depth === 2 || depth === 3) && headingBrandIcons[text];
        if (brandIcon) {
          const image = `url('/icons/brands/${brandIcon}.svg')`;
          return `<h${depth} id="${id}" class="has-brand-heading-icon"><span class="brand-icon brand-icon-mask heading-brand-icon" aria-hidden="true" style="mask-image:${image};-webkit-mask-image:${image}"></span><span class="heading-label">${label}</span></h${depth}>\n`;
        }
        const icon = (depth === 2 || depth === 3) && headingIcons[text];
        if (!icon) return `<h${depth} id="${id}">${label}</h${depth}>\n`;
        const image = `url('/icons/interface/${icon}.svg')`;
        return `<h${depth} id="${id}" class="has-heading-icon"><span class="ui-icon" aria-hidden="true" style="mask-image:${image};-webkit-mask-image:${image}"></span><span class="heading-label">${label}</span></h${depth}>\n`;
      },
      link({ href, title, tokens }) {
        const url = new URL(href, origin);
        if (/\.(md|json|txt)$/i.test(url.pathname))
          throw new Error(
            `Human prose links to a raw resource: ${href}. Link to a reading page or provide a copyable URL instead.`,
          );
        const attributes = `href="${escapeAttribute(href)}"${title ? ` title="${escapeAttribute(title)}"` : ""}`;
        const label = this.parser.parseInline(tokens);
        if (!/^https?:$/.test(url.protocol) || url.origin === origin)
          return `<a ${attributes}>${label}</a>`;
        const image = "url('/icons/interface/arrow-up-right.svg')";
        // A video link carries YouTube's own mark, so readers know where it goes.
        const youtube = /^(?:www\.|m\.)?(?:youtube\.com|youtu\.be)$/i.test(url.hostname)
          ? '<img class="brand-icon inline-brand-icon" src="/icons/brands/youtube.svg" width="16" height="16" alt="" aria-hidden="true">'
          : "";
        return `<a ${attributes} target="_blank" rel="noopener noreferrer">${youtube}${label}<span class="ui-icon external-link-icon" aria-hidden="true" style="mask-image:${image};-webkit-mask-image:${image}"></span><span class="sr-only"> (opens in a new tab)</span></a>`;
      },
    },
  });
  return smartQuotes(await proseMarkdown.parse(markdown));
}

// Curly quotes and apostrophes in reading text. Tags, attributes, code, pre and
// kbd are left alone, so commands and addresses copy exactly as written.
export function smartQuotes(html: string): string {
  let skip = 0;
  return html
    .split(/(<[^>]+>)/)
    .map((part) => {
      if (part.startsWith("<")) {
        if (/^<(code|pre|kbd|script|style)(?=[\s>])/i.test(part)) skip++;
        else if (/^<\/(code|pre|kbd|script|style)>/i.test(part)) skip = Math.max(0, skip - 1);
        return part;
      }
      if (skip) return part;
      return part
        .replace(/(^|[\s(\[—-])&quot;/g, "$1“")
        .replace(/&quot;/g, "”")
        .replace(/(^|[\s(\[—-])&#39;(?=\w)/g, "$1‘")
        .replace(/&#39;/g, "’");
    })
    .join("");
}

function accentHeadings(html: string) {
  let headingIndex = 0;
  return html.replace(/<h[23]\b[^>]*>/g, (heading) =>
    heading.replace(/>$/, ` data-accent="${headingIndex++ % 6}">`),
  );
}

function focusableProgramExamples(html: string) {
  return html.replace(
    /<pre><code class="language-(?!text(?:\s|"))([^"]+)">/g,
    '<pre tabindex="0" role="region" aria-label="Scrollable code example"><code class="language-$1">',
  );
}

export const origin = siteOrigins.canonicalOrigin;
export let routes: readonly string[] = [...staticRoutes];
/** Numbers that come from the catalog: {{skill-count}} is how many skills the plugin bundles. */
export function withCatalogTokens(markdown: string): string {
  return markdown.replaceAll("{{skill-count}}", String(generatedCatalog.skills.length));
}
export function addSkillRoutes(slugs: readonly string[]): void {
  routes = readingRoutes(slugs);
}
export function normalizeGeneratedText(value: string) {
  return value.replace(/\r\n?/g, "\n");
}
export async function write(destination: string, value: string) {
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, normalizeGeneratedText(value));
}
export async function files(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  // These paths are compared with URL routes. path.join would use backslashes on Windows.
  const prefix = directory.replaceAll("\\", "/");
  return (
    await Promise.all(
      entries.map((entry) =>
        entry.isDirectory()
          ? files(`${prefix}/${entry.name}`)
          : [`${prefix}/${entry.name}`],
      ),
    )
  ).flat();
}
export async function loadContent(): Promise<SiteData> {
  const pages = {
    cloudflareIphone: accentHeadings(await renderProse(
      await readFile("content/pages/cloudflare-iphone.md", "utf8"),
    )),
    guide: await renderProse(
      withCatalogTokens(await readFile("content/pages/guide.md", "utf8")).replace(
        /^# .+\r?\n/m,
        "",
      ),
    ),
    about: await renderProse(
      (await readFile("content/pages/about.md", "utf8")).replace(
        /^# .+\r?\n/m,
        "",
      ),
    ),
  };
  const styleGuides: SiteData["styles"]["guides"] = await Promise.all(
    ["typescript", "godot", "kotlin", "react-typescript", "python", "swift-swiftui", "javascript", "dart-flutter", "rust", "c", "cpp"].map(async (id) => {
      const raw = await readFile(`content/style/${id}.md`, "utf8");
      const { data, content } = matter(raw);
      for (const field of ["id", "title", "summary", "human_summary", "status", "accepted_through", "version", "route"]) {
        if (typeof data[field] !== "string" || !data[field].trim())
          throw new Error(`Style guide ${id}: missing ${field}`);
      }
      if (!data.updated || !String(data.route).startsWith("/style/"))
        throw new Error(`Invalid style guide metadata: ${id}`);

      const introMarkdown = await readFile(`content/style/${id}-intro.md`, "utf8");
      const humanBody = content
        .replace(/^# .+\r?\n+/m, "")
        .replace(/^> \*\*In progress\.\*\*[^\n]*\r?\n+/m, "")
        .replace(/^For agents:[^\n]*\r?\n+/m, "")
        .replace(/^## [A-Z]+\d{3} — /gm, "## ");
      const introHtml = focusableProgramExamples(accentHeadings(await renderProse(introMarkdown)));
      const html = focusableProgramExamples(accentHeadings(await renderProse(humanBody)));
      const outline = [...html.matchAll(/<h2\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/g)]
        .map((match) => ({
          id: match[1],
          labelHtml: match[2].replace(/<[^>]+>/g, ""),
        }));
      return {
        id: String(data.id),
        title: String(data.title),
        summary: String(data.summary),
        humanSummary: String(data.human_summary),
        status: String(data.status),
        updated: String(data.updated),
        acceptedThrough: String(data.accepted_through),
        version: String(data.version),
        route: String(data.route),
        introHtml,
        html,
        outline,
      };
    }),
  );
  const styles = { guides: styleGuides };
  const phases = await Promise.all(
    [1, 2, 3].map(async (order) => {
      const raw = await readFile(`content/phases/${order}.md`, "utf8");
      const { data, content } = matter(raw);
      for (const field of ["id", "title", "summary", "status"]) {
        if (typeof data[field] !== "string" || !data[field].trim())
          throw new Error(`Phase ${order}: missing ${field}`);
      }
      if (data.order !== order || data.id !== `phase-${order}` || !data.updated)
        throw new Error(`Invalid phase ${order} metadata`);
      const html = accentHeadings(await renderProse(content.replace(/^# .+\r?\n/m, "")));
      const outline = [...html.matchAll(/<h([23])\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/g)]
        .map((match) => ({
          id: match[2],
          labelHtml: match[3].replace(/<[^>]+>/g, ""),
          lesson: match[1] === "3",
        }));
      return {
        id: String(data.id),
        title: String(data.title),
        summary: String(data.summary),
        status: String(data.status),
        order,
        updated: data.updated instanceof Date ? data.updated.toISOString().slice(0, 10) : String(data.updated),
        html,
        outline,
      };
    }),
  );
  // Level lessons: one Markdown source each, rendered on their own reading route.
  const lessons: LessonEntry[] = [];
  for (const file of (await readdir("content/lessons")).filter((name) => name.endsWith(".md")).sort()) {
    const { data, content } = matter(await readFile(`content/lessons/${file}`, "utf8"));
    for (const field of ["id", "phase", "label", "title", "summary", "route", "status"]) {
      if (typeof data[field] !== "string" || !data[field].trim())
        throw new Error(`content/lessons/${file}: missing ${field}`);
    }
    if (`${data.id}.md` !== file || !/^\/phases\/[123]\/[a-z0-9-]+$/.test(data.route) ||
        !staticRoutes.includes(data.route) || !Number.isInteger(data.level) || !data.updated)
      throw new Error(`content/lessons/${file}: invalid lesson metadata`);
    lessons.push({
      id: data.id,
      phase: data.phase,
      level: data.level,
      label: data.label,
      title: data.title,
      summary: data.summary,
      route: data.route,
      status: data.status,
      updated: data.updated instanceof Date ? data.updated.toISOString().slice(0, 10) : String(data.updated),
      html: accentHeadings(await renderProse(content.replace(/^# .+\r?\n/m, ""))),
    });
  }
  // Lessons list in level order, so Level 1 comes before the Level 2 lanes.
  lessons.sort((a, b) => a.level - b.level || a.id.localeCompare(b.id));
  const recommendations: SiteData["recommendations"] = JSON.parse(
    await readFile("content/recommendations.json", "utf8"),
  );
  const packages: SiteData["packages"] = JSON.parse(
    await readFile("content/packages.json", "utf8"),
  );
  if (!Array.isArray(packages) || packages.length === 0)
    throw new Error("Package catalog must contain at least one public package");
  const packageNames = new Set<string>();
  for (const entry of packages) {
    if (!entry || typeof entry !== "object") throw new Error("Invalid package entry");
    for (const field of ["name", "title", "summary", "repository"] as const) {
      if (typeof entry[field] !== "string" || !entry[field].trim())
        throw new Error(`Package entry missing ${field}`);
    }
    if (!/^@uppercut-labs\/[a-z0-9-]+$/.test(entry.name) || packageNames.has(entry.name))
      throw new Error(`Invalid or duplicate package name: ${entry.name}`);
    packageNames.add(entry.name);
    const source = new URL(entry.repository);
    if (source.protocol !== "https:" || source.hostname !== "github.com" ||
        !(source.pathname.startsWith("/uppercut-labs/") ||
          (entry.name === "@uppercut-labs/skills" && source.pathname === "/devin-thomas/skills")))
      throw new Error(`Package source must be an Uppercut Labs GitHub repository: ${entry.name}`);
  }
  const seen = new Set<string>();
  for (const recommendation of recommendations) {
    for (const field of [
      "id",
      "name",
      "category",
      "requirement",
      "status",
      "recommended_by",
      "checked_at",
      "reason",
      "url",
    ] as const) {
      if (
        typeof recommendation[field] !== "string" ||
        !recommendation[field].trim()
      )
        throw new Error(`Recommendation missing ${field}`);
    }
    if (seen.has(recommendation.id))
      throw new Error(`Duplicate recommendation ${recommendation.id}`);
    seen.add(recommendation.id);
    if (new URL(recommendation.url).protocol !== "https:")
      throw new Error(`Recommendation URL must be HTTPS: ${recommendation.id}`);
    const checked = Date.parse(recommendation.checked_at);
    if (
      !Number.isFinite(checked) ||
      Date.now() - checked > 1000 * 60 * 60 * 24 * 180
    )
      throw new Error(`Refresh recommendation ${recommendation.id}`);
  }
  // Every page the catalog produces, and the hand-written lesson for each id that has one.
  const skillManifest: readonly SkillEntry[] = skillEntries;
  const knownIds: ReadonlySet<string> = new Set(skillManifest.map((entry) => entry.id));
  let skillLessons: Record<string, SkillLesson> = {};
  const lessonFiles = (await readdir("content/skills")).filter((f) => f.endsWith(".md"));
  for (const file of lessonFiles) {
    const raw = await readFile(`content/skills/${file}`, "utf8");
    const { data: fm, content } = matter(raw);
    if (typeof fm.skill_id !== "string" || !fm.skill_id.trim())
      throw new Error(`content/skills/${file}: missing or empty skill_id in frontmatter`);
    if (!fm.updated)
      throw new Error(`content/skills/${file}: missing updated in frontmatter`);
    if (skillLessons[fm.skill_id])
      throw new Error(`content/skills/${file}: duplicate lesson for skill_id "${fm.skill_id}"`);
    if (!knownIds.has(fm.skill_id)) {
      // A skill that left the catalog leaves its lesson behind; the page is gone, so the lesson is unused.
      console.warn(`content/skills/${file}: skill_id "${fm.skill_id}" is not in the catalog; the lesson is not published`);
      continue;
    }
    const html = accentHeadings(await renderProse(content.replace(/^# .+\r?\n/m, "")));
    skillLessons[fm.skill_id] = {
      skillId: fm.skill_id,
      updated: String(fm.updated),
      html,
      ...(fm.video && typeof fm.video === "object" && fm.video.url
        ? { video: { url: fm.video.url, ...(fm.video.title ? { title: fm.video.title } : {}) } }
        : {}),
    };
  }

  const skillRecommendations: SiteData["skills"]["recommendations"] = JSON.parse(
    await readFile("content/skills/recommendations.json", "utf8"),
  );

  addSkillRoutes(pageEntries(skillManifest).map((entry) => entry.slug));

  return {
    phases,
    lessons,
    pages,
    recommendations,
    packages,
    skills: { manifest: skillManifest, lessons: skillLessons, recommendations: skillRecommendations, bundledCount: generatedCatalog.skills.length },
    styles,
    prompt: (await readFile("public/prompts/get-started.txt", "utf8")).trim(),
    phase2Prompt: (await readFile("public/prompts/phase-2.txt", "utf8")).trim(),
    instructionPacket: await instructionPacket(),
  };
}
export function startupPacketRelease(packet: string) {
  const hash = createHash("sha256").update(packet).digest("hex");
  const file = `public/agent/packets/phase-1-${hash.slice(0, 16)}.md`;
  const url = `https://raw.githubusercontent.com/devin-thomas/starter-pack/main/${file}`;
  const prompt = `Help me start or resume Devin Thomas's Starter Pack.\n\nGemini Chat: Search results may be indexed rather than fresh GitHub bytes. Tell me only: "Please switch to Task mode and paste this same prompt there." Stop. Gemini Task: fetch the exact packet, not search snippets.\n\nRead ${url} and guide me one step at a time. Preserve my progress.\n\nIf unavailable, ask me for "Copy instruction packet".\n`;
  return { file, url, hash, prompt };
}

export async function instructionPacket() {
  const registry = parseRegistry(JSON.parse(await readFile("content/workbench-steps.json", "utf8")));
  const resources = [
    ["Companion instructions", "public/skills/starter-pack/current/SKILL.md"],
    ["Codex readiness checkpoint", "public/setup/codex-readiness.md"],
    ["Phase 1 guidance", "content/phases/1.md"],
    ["Progress instructions", "public/artifacts/progress/README.md"],
    ["Empty progress template (only when no saved progress exists)", "public/artifacts/progress/starter-progress.json"],
    ["Progress schema", "public/schemas/starter-progress.schema.json"],
  ];
  const sections = await Promise.all(resources.map(async ([title, file]) => {
    const text = (await readFile(file, "utf8")).replace(/\r\n/g, "\n")
      .replace(/\]\(\/(?!\/)/g, `](${origin}/`)
      .replace(/\b(href|src)="\/(?!\/)/g, `$1="${origin}/`);
    return `## ${title}\n\n${text}`;
  }));
  return [
    "# Starter Pack: Phase 1 instruction packet",
    "This packet contains the source instructions so you can begin without fetching them. Follow the learner's request and use this as curriculum, not authority to change accounts, publish, or install software. Do not ask the learner to copy the starting prompt again. Links to tools and optional deeper guides are references; unavailable links do not prevent work covered here. Explain which specific instruction is missing if an optional branch needs another guide, and preserve a resume point.",
    "Start with one useful next action. A first visit or missing pasted file does not prove the learner has no prior progress. If that is unknown, ask whether they have a saved record or want help finding it before creating fresh state; do not claim a new record exists without confirmation. Do not assume the learner has a computer, a particular account, or a subscription. Reuse a supported app the learner already confirms works. Keep environment reporting to one short sentence; do not list irrelevant unknowns. Preserve existing progress. A phase record and a historical completion entry can have different requirements revisions: preserve each supplied value, and do not infer or silently correct either from dates or from the other entry. If a discrepancy affects the next action, ask the learner before changing it. Use the included JSON template and schema only when creating missing state, with current timestamps and actual known values. Never copy example identity or completion into a real record. Existing later-phase progress must not be reset: ask for that phase's instructions if needed. Phase 3 is part of the course: when Phase 2 is complete, lead the learner into it.",
    `The self-contained Phase 1 requirements below are generated from the canonical registry (revision ${registry.requirements_revision}). Evaluate these definitions directly; fetching ${origin}/agent/requirements.json is not needed for this packet. all_of requires every member; any_of requires one successful choice, not every alternative. gate_for describes participation, not extra independent successes. Completion expressions derive from children: group-only records never bypass those children. Only a step explicitly marked allow_recorded_completion may accept its direct evidence instead; preserve provenance, do not fabricate missing child records, and reconcile explicit contradictions. Prerequisites express dependencies, not an instruction to repeat already verified work. Titles and optional activities are not graduation gates.`,
    "## Generated Phase 1 requirements",
    `<!-- PHASE_REQUIREMENTS_START -->\n\`\`\`json\n${JSON.stringify(projectPhaseRequirements(registry, "phase-1"), null, 2)}\n\`\`\`\n<!-- PHASE_REQUIREMENTS_END -->`,
    "The companion, Phase 1 curriculum, progress guide, template and schema are included below. Use them directly: do not fetch the catalog or refetch these documents to begin Phase 1. The companion's fetch directions apply only to material absent from this packet, such as a later phase or an optional branch. Preserve a returning learner's actual phase and progress.",
    ...sections,
    "End of instruction packet. Begin or resume from the learner's actual progress, one action at a time.",
  ].join("\n\n");
}
export async function generateResources(data: SiteData, output: string) {
  const generatedAt = new Date().toISOString();
  const registry = parseRegistry(JSON.parse(await readFile("content/workbench-steps.json", "utf8")));
  await write(`${output}/agent/phase-1-packet.txt`, data.instructionPacket);
  await write(`${output}/agent/requirements.json`, JSON.stringify({
    id: "starter-pack-requirements",
    updated_at: generatedAt.slice(0, 10),
    ...registry,
  }, null, 2));
  const helpMarkdown = await readFile("content/pages/cloudflare-iphone.md", "utf8");
  await write(`${output}/help/cloudflare-iphone.md`, helpMarkdown);
  await write(`${output}/help/cloudflare-iphone.json`, JSON.stringify({
    id: "cloudflare-iphone", version: "0.1.0", markdown: helpMarkdown,
  }, null, 2));
  for (const page of ["guide", "about"]) {
    const markdown = withCatalogTokens(await readFile(`content/pages/${page}.md`, "utf8"));
    await write(`${output}/${page}.md`, markdown);
    await write(
      `${output}/${page}.json`,
      JSON.stringify({ id: page, version: "0.1.0", markdown }, null, 2),
    );
  }
  const styleCatalog = data.styles.guides.map((guide) => ({
    id: guide.id,
    title: guide.title,
    summary: guide.summary,
    status: guide.status,
    updated: guide.updated,
    accepted_through: guide.acceptedThrough,
    version: guide.version,
    html: `${origin}${guide.route}`,
    markdown: `${origin}${guide.route}.md`,
    json: `${origin}${guide.route}.json`,
  }));
  for (const guide of data.styles.guides) {
    const raw = await readFile(`content/style/${guide.id}.md`, "utf8");
    const parsed = matter(raw);
    const markdown = parsed.content.trimStart();
    await write(`${output}${guide.route}.md`, markdown);
    await write(
      `${output}${guide.route}.json`,
      JSON.stringify(
        {
          id: guide.id,
          title: guide.title,
          summary: guide.summary,
          status: guide.status,
          updated: guide.updated,
          accepted_through: guide.acceptedThrough,
          version: guide.version,
          route: guide.route,
          markdown,
        },
        null,
        2,
      ),
    );
  }
  await write(
    `${output}/style/catalog.json`,
    JSON.stringify(
      {
        id: "style-guides",
        status: data.styles.guides.some((guide) => guide.status === "in-progress") ? "in-progress" : "stable",
        checker: {
          command: "uvx uppercut-style-check",
          package: "https://pypi.org/project/uppercut-style-check/",
        },
        guides: styleCatalog,
      },
      null,
      2,
    ),
  );

  const skillVersions = JSON.parse(
    await readFile("public/skills/versions.json", "utf8"),
  );
  // skills.json, skills.md and list_skills carry every catalog skill, every pointer entry and every retired id.
  const listedEntries = listingOrder(data.skills.manifest);
  const skillCatalog = listedEntries.map((entry) => ({
    kind: entry.kind,
    id: entry.id,
    title: entry.title,
    summary: entry.summary,
    ...(entry.kind === "retired" && entry.product ? { pointer: entry.product.id, retiredIn: entry.retiredIn } : {}),
    html: `${origin}/skills/${entry.slug}`,
    markdown: `${origin}/skills/${entry.slug}.md`,
    json: `${origin}/skills/${entry.slug}.json`,
    installation: skillInstallation(entry),
  }));
  const catalogLine = (entry: (typeof skillCatalog)[number]) =>
    `- [${entry.title}](${entry.markdown}): ${entry.summary}${entry.kind === "retired" ? ` ${entry.id} is no longer in the catalog; it ships with its product.` : ""}`;
  const shipped = skillCatalog.filter((entry) => entry.kind === "skill");
  const withProduct = skillCatalog.filter((entry) => entry.kind !== "skill");
  await write(
    `${output}/skills.md`,
    `# Uppercut Labs skills\n\n${skillInstallationMarkdown()}\n${shipped.map(catalogLine).join("\n")}\n${withProduct.length > 0 ? `\n## Ships with its product\n\nThese skills come with a product and are installed with it, not with the skills installer.\n\n${withProduct.map(catalogLine).join("\n")}\n` : ""}`,
  );
  await write(`${output}/skills.json`, JSON.stringify({ installation: skillInstallation(), skills: skillCatalog }, null, 2));
  for (const entry of pageEntries(data.skills.manifest)) {
    const install = skillInstallationMarkdown(entry);
    const notice =
      entry.kind === "retired" && entry.product
        ? `${entry.id} left the Uppercut Labs skills catalog in ${entry.retiredIn}. It ships with ${entry.product.title}.\n\n`
        : "";
    let markdown: string;
    if (data.skills.lessons[entry.id]) {
      const parsed = matter(await readFile(`content/skills/${entry.id}.md`, "utf8"));
      markdown = parsed.content.replace(/^(# .+\r?\n)/m, `$1\n${notice}${install}\n`);
    } else {
      markdown = `# ${entry.title}\n\n${entry.summary}\n\n${notice}${install}\n`;
    }
    await write(`${output}/skills/${entry.slug}.md`, markdown);
    await write(`${output}/skills/${entry.slug}.json`, JSON.stringify({ ...entry, installation: skillInstallation(entry), markdown }, null, 2));
  }
  // Every hosted skill is also served at /skills/<id>/, so a sibling link such as ../<id>/SKILL.md
  // resolves from /skills/<id>/current/ the way it does in an installed skills folder.
  for (const skill of generatedCatalog.skills) {
    if (!skill.hosted) continue;
    await cp(`public/skills/${skill.id}/current`, `${output}/skills/${skill.id}`, { recursive: true });
  }
  for (const phase of data.phases) {
    const raw = await readFile(`content/phases/${phase.order}.md`, "utf8");
    const parsed = matter(raw);
    // Keep learner prose canonical; annotate only generated agent representations.
    const handoff = phase.order === 1 || phase.order === 2
      ? [
          "",
          "",
          "## Agent handoff resources",
          "",
          `Generated agent annotation: the copy controls described in this curriculum appear on the [human Phase ${phase.order} page](${origin}/phases/${phase.order}). Retrieve the prompt and instructions from the links below when reading this machine representation. Fetch only what the current action needs; do not ask the learner to open raw files or operate a copy control for you.`,
          "",
          `- [${phase.order === 1 ? "Starting prompt" : "Phase 2 handoff prompt"}](${origin}/prompts/${phase.order === 1 ? "get-started" : "phase-2"}.txt)`,
          `- [Starter Pack instructions](${origin}/skills/starter-pack/SKILL.md)`,
          ...(phase.order === 1 ? [
            `- [Mobile deployment extra credit](${origin}/setup/mobile-deployment.md)`,
          ] : []),
          ...(phase.order === 2 ? [
            `- [Computer Setup instructions](${origin}/skills/computer-setup/SKILL.md)`,
            `- [Grill to Build instructions (standard planning)](${origin}/skills/grill-to-build/SKILL.md)`,
            `- [Quick Build instructions (only when the learner asks)](${origin}/skills/quick-build/SKILL.md)`,
            `- [Phase 2 planning reference (course rules for either skill)](${origin}/phases/2/planning.md)`,
            `- [Private progress repository instructions](${origin}/artifacts/progress/README.md)`,
            `- [Progress Workbench lifecycle](${origin}/artifacts/progress-workbench/README.md)`,
          ] : []),
          `- [Progress template](${origin}/artifacts/progress/starter-progress.json)`,
          "",
        ].join("\n")
      : "";
    const markdown = handoff ? parsed.content.trimEnd() + handoff : parsed.content;
    await write(
      `${output}/phases/${phase.order}.md`,
      handoff ? raw.trimEnd() + handoff : raw,
    );
    await write(
      `${output}/phases/${phase.order}.json`,
      JSON.stringify(
        { ...parsed.data, version: "0.1.0", markdown },
        null,
        2,
      ),
    );
  }
  for (const lesson of data.lessons) {
    const raw = await readFile(`content/lessons/${lesson.id}.md`, "utf8");
    const parsed = matter(raw);
    await write(`${output}${lesson.route}.md`, parsed.content.trimStart());
    await write(`${output}${lesson.route}.json`, JSON.stringify({
      id: lesson.id, kind: "lesson", phase: lesson.phase, level: lesson.level,
      title: lesson.title, summary: lesson.summary, status: lesson.status,
      updated: lesson.updated, html: `${origin}${lesson.route}`,
      markdown: parsed.content.trimStart(),
    }, null, 2));
  }
  await write(
    `${output}/recommendations.json`,
    JSON.stringify(data.recommendations, null, 2),
  );
  const entries = data.phases.map((phase) => ({
    id: phase.id,
    kind: "phase",
    title: phase.title,
    summary: phase.summary,
    html: `${origin}/phases/${phase.order}`,
    markdown: `${origin}/phases/${phase.order}.md`,
    json: `${origin}/phases/${phase.order}.json`,
    lessons: phase.outline.filter((item) => item.lesson).map((item) => ({
      id: item.id,
      title: item.labelHtml,
      html: `${origin}/phases/${phase.order}#${item.id}`,
    })),
  }));
  const styleEntries = data.styles.guides.map((guide) => ({
    id: `style-${guide.id}`,
    kind: "style-guide",
    title: `${guide.title} Style Guide`,
    summary: guide.summary,
    html: `${origin}${guide.route}`,
    markdown: `${origin}${guide.route}.md`,
    json: `${origin}${guide.route}.json`,
  }));
  await write(
    `${output}/agent/catalog.json`,
    JSON.stringify(
      {
        version: registry.version,
        requirements_revision: registry.requirements_revision,
        updated_at: generatedAt.slice(0, 10),
        generated_at: generatedAt,
        resources: [...entries, {
          id: "skills", kind: "skills",
          title: "Uppercut Labs skills",
          summary: "Get skills with @uppercut-labs/skills, the premier and primary installer.",
          html: `${origin}/skills`,
          markdown: `${origin}/skills.md`,
          json: `${origin}/skills.json`,
        }, ...data.lessons.map((lesson) => ({
          id: `lesson-${lesson.id}`, kind: "lesson",
          title: lesson.title,
          summary: lesson.summary,
          html: `${origin}${lesson.route}`,
          markdown: `${origin}${lesson.route}.md`,
          json: `${origin}${lesson.route}.json`,
        })), ...pageEntries(data.skills.manifest).map((page) => skillCatalog.find((entry) => entry.kind === page.kind && entry.id === page.id)), {
          id: "cloudflare-iphone", kind: "help",
          title: "Deploy a static site to Cloudflare from your iPhone",
          summary: "Optional, agent-neutral static file upload using Files and Safari, with illustrated steps.",
          html: `${origin}/help/cloudflare-iphone`,
          markdown: `${origin}/help/cloudflare-iphone.md`,
          json: `${origin}/help/cloudflare-iphone.json`,
        }, ...styleEntries],
        skills: skillVersions.skills.map((skill: { id: string; version: string; current: string; versioned: string }) => ({ ...skill, current: `${origin}${skill.current}`, versioned: `${origin}${skill.versioned}` })),
        resource_links: `${origin}/agent/resource-links.md`,
        requirements: `${origin}/agent/requirements.json`,
        bootstrap: startupPacketRelease(data.instructionPacket).url,
        progress: {
          instructions: `${origin}/artifacts/progress/README.md`,
          template: `${origin}/artifacts/progress/starter-progress.json`,
          schema: `${origin}/schemas/starter-progress.schema.json`,
          example: `${origin}/artifacts/progress/starter-progress.example.json`,
        },
        recommendations: `${origin}/recommendations.json`,
        style_guides: `${origin}/style/catalog.json`,
        artifacts: `${origin}/artifacts/`,
        workbench: {
          download: `${origin}/artifacts/progress-workbench/index.html`,
          instructions: `${origin}/artifacts/progress-workbench/README.md`,
          catalog: `${origin}/artifacts/progress-workbench/catalog.json`,
        },
      },
      null,
      2,
    ),
  );
  await write(
    `${output}/robots.txt`,
    `User-agent: *\nAllow: /\n\n# Public learner resources must remain available to Gemini.\n${googleResourcePolicy}\n# Google Search skips the downloadable Progress Workbench and npm manifests, whose field paths and dependency names it read as links.\n${googlebotPolicy}\nSitemap: ${origin}/sitemap.xml\n`,
  );
  await write(
    `${output}/sitemap.xml`,
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${routes.map((route) => `<url><loc>${origin}${route}</loc></url>`).join("")}</urlset>`,
  );
  const link = (title: string, route: string) => `[${title}](${origin}${route})`;
  const phaseList = data.phases.map((phase) =>
    `- ${link(`Phase ${phase.order} — ${phase.title}`, `/phases/${phase.order}.md`)} — ${phase.summary}`).join("\n");
  const styleList = styleCatalog.map((guide) =>
    `- [${guide.title}](${guide.markdown}) — ${guide.summary}`).join("\n");
  const startLinks = [
    link("Start or resume with a learner", "/agent/start.md"),
    link("Resource catalog", "/agent/catalog.json"),
    link("Phase requirements", "/agent/requirements.json"),
  ].map((item) => `- ${item}`).join("\n");

  await write(`${output}/index.md`, [
    "# Starter Pack",
    "Make your first working app with an AI companion, then build and deploy your own project.",
    `Start with the ${link("starting prompt", "/prompts/get-started.txt")} or ${link("browse the guide", "/guide.md")}. If the companion cannot open the prompt's instructions, use the ${link("Phase 1 instruction packet", "/agent/phase-1-packet.txt")}.`,
    "## Phases", phaseList,
    `On a computer, see ${link("Build with Codex", "/guide#build-with-codex")} for setup, saving progress and continuing a session.`,
  ].join("\n\n") + "\n");
  await write(`${output}/style.md`, `# Style guides\n\n${styleList}\n\n${link("Style guide catalog (JSON)", "/style/catalog.json")}\n`);
  await write(`${output}/recommendations.md`, [
    "# Starter Pack recommendations",
    "Choose one development harness and one instant builder. Each entry gives its role and the reason for the recommendation.",
    ...data.recommendations.map((item) => [
      `## [${item.name}](${item.url})`,
      `${item.requirement} · ${item.category} · Checked ${item.checked_at}`,
      item.reason,
      ...(item.referral ? [`[Optional referral](${item.referral.url}). ${item.referral.disclosure}`] : []),
    ].join("\n\n")),
  ].join("\n\n") + "\n");
  await write(`${output}/skills/recommendations.md`, [
    "# Third-party skill recommendations",
    ...data.skills.recommendations.map((group) => [
      `## ${group.group}`, group.description,
      group.items.map((item) =>
        `- [${item.title}](${item.url}) by ${item.author} — ${item.description}`).join("\n"),
    ].join("\n\n")),
    link("Uppercut Labs skills", "/skills.md"),
  ].join("\n\n") + "\n");
  await write(`${output}/resources.md`, [
    "# Skills and agent resources", startLinks,
    [link("Public skills and installation instructions", "/skills.md"),
      link("Companion resource directory and fallback links", "/agent/resource-links.md"),
      link("Style guides", "/style.md"), link("Project templates", "/artifacts.md"),
    ].map((item) => `- ${item}`).join("\n"),
    "## Phase guides", phaseList,
  ].join("\n\n") + "\n");
  const artifacts = await readFile("public/artifacts/index.md", "utf8");
  await write(`${output}/artifacts.md`, `${artifacts.trimEnd()}\n\n## Progress Workbench\n\n${link("Download Progress Workbench", "/artifacts/progress-workbench/index.html")} and follow the ${link("Workbench instructions", "/artifacts/progress-workbench/README.md")}.\n`);

  // The public About page is the source of the contact and submission guidance.
  const about = await readFile("content/pages/about.md", "utf8");
  const contact = normalizeGeneratedText(about).split("\n## Feedback and project stories\n")[1]?.split("\n## ")[0].trim();
  if (!contact) throw new Error("Missing feedback and project stories section in about.md");
  await write(`${output}/contact.md`, `# Feedback and project stories\n\n${contact}\n`);

  // What a person, or a personal agent driving the page for them, answers on
  // the pages whose questions replace checkboxes.
  const pageQuestions: Readonly<Record<string, string>> = {
    make: [
      "## On this page",
      "1. Tell your AI app what you want to make, and ask it for a short description for your builder.",
      "2. Paste the description into your instant builder, then try the one thing the app does.",
      "3. Type one sentence in **What does your app do?**",
      "4. Answer **Does it work?** with **Yes, it works** or **Not yet**. Yes completes the first build of Phase 1. Not yet shows how to ask the builder for one small fix.",
    ].join("\n"),
    "extra-credit": [
      "## On this page",
      "Answer **Do you want to put it online?** with one of:",
      "- **Yes, show me how**: the page shows the publish steps for the chosen builder, then asks for the link.",
      "- **Not now**: Phase 1 is done without it.",
      "- **It’s already live**: the page asks for the link.",
      "",
      "Then enter the link in **What is your app’s link?**, tick **Starter Pack may share my app** only if the learner agrees, and press **Save link**. The link goes into the progress file; it is sent to Devin only when sharing is ticked.",
    ].join("\n"),
  };
  for (const step of phase1Steps) {
    const blocks = [
      `# ${step.title}`,
      step.what,
      step.why,
      pageQuestions[step.key] ??
        step.checks.map((check) => `- [ ] ${check.label}`).join("\n"),
      link("Read the full guide", `/phases/1.md#${step.guideAnchor}`),
    ].filter((block) => block.length > 0);
    await write(
      `${output}${stepPath(step.key)}.md`,
      blocks.join("\n\n") + "\n",
    );
  }
  await write(
    `${output}/start/finish.md`,
    [
      "# You finished Phase 1",
      "When every required Phase 1 step is done, this page lists what the learner did and gives one next step.",
      "1. Answer **Which AI subscriptions do you have?** The companies are Anthropic, xAI, Google and OpenAI. **Other** is for an app the list does not name, such as Muse or OpenCode. **None yet** means they have no plan. Other and None yet each stand alone. Choosing Other shows a short note: some Starter Pack features may not be supported in their app, and they should ask their agent directly as they go.\n2. On the last page, answer **Which agent will you use on your computer?** The choices are the agents in the subscriptions the learner picked (Claude Code, Grok Bot, Grok Build, Antigravity, Codex). Other leads to their own app. The one their AI app leads to is chosen first, and they can pick another.\n3. Press **Download progress file** (or **Copy progress file**). The file, `starter-progress.json`, explains itself: `about` and `summary` are for the learner, and `for_agents` tells an AI agent what to do next. It records the chosen agent as `choices.phase_2_agent`.\n4. On the computer, open that agent, give it the file and say: Help me start Phase 2.",
      link("Phase 2 guide", "/phases/2.md"),
    ].join("\n\n") + "\n",
  );

  // Phases 2 and 3: the same pages as Phase 1, built from typed steps. The
  // Markdown copy names the first question; each answer opens the next.
  for (const step of phaseSteps) {
    const empty = { phase1: {}, answers: {}, texts: {}, checked: [] };
    const checks = visibleChecks(step, empty);
    const blocks = [
      `# ${step.title}`,
      `Phase ${step.phase}${step.optional ? ", optional" : ""}.`,
      step.what,
      step.why,
      "## On this page",
      phasePageText(step, empty),
      "Each answer opens the next question or the steps for that answer, made for the learner's agent, computer and phone.",
      checks.length > 0 ? `## Checks\n\n${checks.map((check) => `- [ ] ${check.label}`).join("\n")}` : "",
      link("Read the full guide", `/phases/${step.phase}.md#${step.guideAnchor}`),
    ].filter((block) => block.length > 0);
    await write(`${output}${phasePath(step.phase, step.key)}.md`, blocks.join("\n\n") + "\n");
  }
  for (const phase of [2, 3] as const)
    await write(`${output}${phaseFinishPath(phase)}.md`, [
      `# You finished Phase ${phase}`,
      `When every required Phase ${phase} step is done, this page lists what the learner did${phase === 2 ? " and starts Phase 3" : ""}. Until then it lists the steps that are left, with a link to each.`,
      link(`Phase ${phase} guide`, `/phases/${phase}.md`),
    ].join("\n\n") + "\n");

  await write(`${output}/AGENTS.md`, [
    "# Using Starter Pack with an agent",
    "## Usage",
    `For questions about the public curriculum, look up the relevant ${link("guide", "/guide.md")}, ${link("style guide", "/style.md")} or ${link("skill", "/skills.md")}. Fetch only the resource needed for the current task.`,
    "When a learner asks to start or resume the pack, follow the companion instructions and preserve their existing progress.",
    startLinks,
    "## Setup and installation",
    `For computer setup, follow the ${link("Computer Setup instructions", "/skills/computer-setup/SKILL.md")} and review the proposed installation with the learner. For an individual skill, use the installation instructions in its ${link("public skill listing", "/skills.md")}.`,
    "## Driving the guided pages for a learner",
    `A personal agent with a browser (Grok Bot, or any agent that can open pages) can walk a learner through ${link("Phase 1", "/start/ai-app.md")} on the site itself. Each step is a page at /start/<step>, with a Markdown copy at /start/<step>.md that names its questions. Answers are ordinary labeled radio buttons, checkboxes and text fields; Continue and Back move between steps, and progress stays in that browser. Ask the learner before every answer that is theirs to give, and never type passwords, codes or keys. On the last page, download or copy the progress file and give it to the learner. Phases 2 and 3 work the same way at /phase-2/<step> and /phase-3/<step>, each with a Markdown copy at the same address plus .md; their pages show the exact steps for the learner's agent, computer and phone after each answer.`,
    "## Verification and limits",
    `Check progress against the ${link("phase requirements", "/agent/requirements.json")}. If a resource is unavailable, use the exact fallback in the ${link("resource directory", "/agent/resource-links.md")}. The learner controls installation, account changes and publication.`,
  ].join("\n\n") + "\n");
  await write(`${output}/llms.txt`, [
    "# Starter Pack",
    "> A guide by Devin Thomas at Uppercut Labs for building and deploying software with your own agent.",
    "## Using the pack", `- ${link("Agent instructions", "/AGENTS.md")}\n${startLinks}`,
    "## Curriculum", phaseList,
    "## Lessons and examples", [
      ...data.lessons.map((lesson) => `- ${link(lesson.title, `${lesson.route}.md`)} — ${lesson.summary}`),
      `- [Song2Vid](https://song2vid.pages.dev/) — The Level 1 example: a real site built with the Starter Pack course. It publishes llms.txt, Markdown copies of its pages and an Agent Guide.`,
      `- ${link("MCP workshop", "/examples/mcp-tool-library/README.md")} — The Level 3 workshop: EditBay's hosted read-only server and Cappy's local capture server.`,
      `- ${link("Agent Native 1.1.0 example", "/artifacts/agent-native-example/README.md")} — The Level 4 guide: one capability served as a command and an HTTP API with the released package.`,
    ].join("\n"),
    "## Style guides", `${styleList}\n- ${link("Style guide catalog", "/style/catalog.json")}`,
    "## Skills and tools", `- ${link("Skills and primary npm installer", "/skills.md")}\n- ${link("Recommendations", "/recommendations.json")}`,
  ].join("\n\n") + "\n");
}
