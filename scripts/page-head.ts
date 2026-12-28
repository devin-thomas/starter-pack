import { spawnSync } from "node:child_process";
import type { SiteData } from "../src/site-data";
import {
  claudeApiUsagePageDescription,
  claudeApiUsagePageTitle,
} from "../src/claude-api-usage-seo";
import {
  godotStylePageDescription,
  godotStylePageTitle,
} from "../src/godot-style-seo";
import { phasesSeo } from "../src/phases-seo";
import { pageEntry } from "../src/skill-catalog";
import { phase1Steps, stepPath } from "../src/flow";
import { phasePath } from "../src/phase-flow";
import { phaseSteps } from "../src/phase-steps";
import siteOrigins from "../src/site-origin.json";

const pages: Record<string, [title: string, description: string, ...sources: string[]]> = {
  "/": ["Starter Pack", "Make your first working app, then build and deploy something meaningful with your own agent.", "public/prompts/get-started.txt"],
  "/start/finish": ["You finished Phase 1", "Save your progress file, then start Phase 2 on your computer.", "src/StepPage.tsx"],
  "/phase-2/finish": ["You finished Phase 2", "Your computer is set up, and your project is online and saved on GitHub.", "src/PhaseStepPage.tsx"],
  "/phase-3/finish": ["You finished Phase 3", "A real agent can now use your project, and you proved it.", "src/PhaseStepPage.tsx"],
  "/guide": ["Starter Pack guide: make your first app with an AI agent", "A phase-by-phase guide for making your first working app with your own AI coding agent, from Uppercut Labs.", "content/pages/guide.md"],
  "/style": ["Style guides", "Coding conventions for Uppercut Labs projects and agent-directed work.", "content/style"],
  "/recommendations": ["Tools and hosting to build your first AI app", "The tools you need, app builders to try first, and hosting options for making and deploying your first working app with an AI coding agent.", "content/recommendations.json"],
  "/resources": ["Agent instructions, guides and setup links", "Links your AI coding agent can follow for each Starter Pack step: companion instructions, phase guides, progress templates and setup resources.", "public/agent/resource-links.md"],
  "/artifacts": ["Project templates", "Get progress templates, project files, and the downloadable Progress Workbench.", "public/artifacts"],
  "/about": ["About this pack", "Why Devin Thomas put together Starter Pack and how it helps you build with an AI agent.", "content/pages/about.md"],
  "/contact": ["Feedback and project stories", "Share feedback, suggest a feature, or tell Uppercut Labs what you built.", "src/Feedback.tsx"],
  "/help/cloudflare-iphone": ["Deploy a static site to Cloudflare on iPhone", "Put a small HTML, CSS and JavaScript site online from your iPhone with Files, Safari and Cloudflare. No computer needed, with screenshots.", "content/pages/cloudflare-iphone.md"],
  "/skills": ["Skills", "Find and install agent skills for planning, building, maintaining, and shipping software.", "content/skills/catalog.generated.json", "content/packages.json"],
  "/skills/recommendations": ["Skill recommendations", "Browse third-party skills and resources that complement the Starter Pack collection.", "content/skills/recommendations.json"],
};

export function markdownPath(route: string) {
  return route === "/" ? "/index.md" : route + ".md";
}

function sourceDate(paths: string[]) {
  const result = spawnSync("git", ["log", "-1", "--format=%cs", "--", "src/App.tsx", ...paths], { encoding: "utf8" });
  // Exported source archives can be built without Git history.
  return result.status === 0 ? result.stdout.trim() || undefined : undefined;
}

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function decodeVisible(html: string) {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#(?:39|x27);|&apos;/gi, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_match, digits: string) => String.fromCodePoint(Number(digits)))
    .replace(/&#x([0-9a-f]+);/gi, (_match, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/\s+/g, " ")
    .trim();
}

// The visible FAQ and this JSON-LD both come from content/pages/guide.md, after
// the same prose render, so the curly apostrophes cannot drift apart.
function faqPageJsonLd(guideHtml: string) {
  const heading = /<h2\b[^>]*>[\s\S]*?Frequently asked questions[\s\S]*?<\/h2>/.exec(guideHtml);
  if (!heading) throw new Error("Guide page is missing Frequently asked questions");
  const after = guideHtml.slice(heading.index + heading[0].length);
  const nextHeading = /<h2\b/.exec(after);
  const section = nextHeading ? after.slice(0, nextHeading.index) : after;
  const pairs = [...section.matchAll(/<h3\b[^>]*>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)];
  if (pairs.length !== 4) throw new Error(`Guide FAQ should have 4 questions, found ${pairs.length}`);
  const entity = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: pairs.map((match) => ({
      "@type": "Question",
      name: decodeVisible(match[1] ?? ""),
      acceptedAnswer: {
        "@type": "Answer",
        text: decodeVisible(match[2] ?? ""),
      },
    })),
  };
  return JSON.stringify(entity).replace(/</g, "\\u003c");
}

export function addPageHead(template: string, route: string, data: SiteData) {
  const phase = data.phases.find(item => route === `/phases/${item.order}`);
  const step = phase1Steps.find(item => route === stepPath(item.key)) ?? phaseSteps.find(item => route === phasePath(item.phase, item.key));
  const guide = data.styles.guides.find(item => route === item.route);
  const skill = route.startsWith("/skills/") ? pageEntry(data.skills.manifest, route.slice("/skills/".length)) : undefined;
  const lesson = data.lessons.find(item => route === item.route);
  const page = pages[route];
  const searchOverride =
    route === "/skills/claude-api-usage"
      ? { title: claudeApiUsagePageTitle, description: claudeApiUsagePageDescription }
      : route === "/style/Godot"
        ? { title: godotStylePageTitle, description: godotStylePageDescription }
        : Object.hasOwn(phasesSeo, route)
          ? phasesSeo[route]
          : undefined;
  const title = searchOverride?.title ?? (guide ? `${guide.title} Style Guide` : step?.title ?? phase?.title ?? lesson?.title ?? skill?.title ?? page?.[0]);
  const description = searchOverride?.description ?? guide?.humanSummary ?? (step ? `${step.what} ${step.why}` : undefined) ?? phase?.summary ?? lesson?.summary ?? skill?.summary ?? page?.[1];
  if (!title || !description) throw new Error(`Missing page metadata for ${route}`);
  const updated = guide?.updated ?? phase?.updated ?? lesson?.updated ?? (skill && data.skills.lessons[skill.id]?.updated);
  const dateModified = updated ? new Date(updated).toISOString().slice(0, 10) : step ? sourceDate(["src/flow.ts", "src/phase-steps.ts"]) : page ? sourceDate(page.slice(2)) : skill ? sourceDate(["content/skills/catalog.generated.json"]) : undefined;
  const origin = siteOrigins.canonicalOrigin;
  const url = origin + route;
  const article = Boolean(phase || lesson || guide || skill || route === "/help/cloudflare-iphone");
  const entity = {
    "@context": "https://schema.org",
    "@type": article ? "TechArticle" : "WebPage",
    name: title,
    headline: title,
    description,
    url,
    dateModified,
  };
  // /skills/claude-api-usage, /style/Godot and /phases/1-3 keep the search wording in the title.
  // Every other skill page still uses the " skill | Uppercut Labs" suffix.
  const fullTitle = escapeHtml(searchOverride ? searchOverride.title : `${title}${skill ? " skill" : ""} | Uppercut Labs`);
  const content = escapeHtml(description);
  const head = [
    `<link rel="canonical" href="${url}" />`,
    `<link rel="alternate" type="text/markdown" href="${origin}${markdownPath(route)}" />`,
    `<link rel="describedby" href="${origin}/llms.txt" />`,
    `<meta name="description" content="${content}" />`,
    `<meta property="og:title" content="${fullTitle}" />`,
    `<meta property="og:description" content="${content}" />`,
    `<meta property="og:type" content="${article ? "article" : "website"}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${origin}/starter-logo.png" />`,
    `<script type="application/ld+json">${JSON.stringify(entity).replace(/</g, "\\u003c")}</script>`,
    ...(route === "/guide" ? [`<script type="application/ld+json">${faqPageJsonLd(data.pages.guide)}</script>`] : []),
  ].join("\n");
  return template
    .replace("<title>Starter Pack | Uppercut Labs</title>", () => `<title>${fullTitle}</title>`)
    .replace("</head>", () => head + "\n</head>");
}
