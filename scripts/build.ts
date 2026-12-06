import { spawnSync } from "node:child_process";
import { readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { build } from "vite";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { App } from "../src/App";
import { addPageHead } from "./page-head";
import { buildWorkbench } from "./workbench";
import { jsonResourceReferences, markdownResourceReferences } from "./style-guide-links";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { deployStamp, gitHead } from "./deploy-stamp";
import { restoreHostedBlobBytes } from "./hosted-bytes.mjs";
import {
  files,
  generateResources,
  loadContent,
  origin,
  routes,
  write,
} from "./content";

// The generated skill files must be exactly what the last sync wrote (npm run sync-skills).
// This needs git to hash files; a source archive without git skips it, and `npm run check` still runs it.
const insideGit = spawnSync("git", ["rev-parse", "--is-inside-work-tree"], { stdio: "ignore" }).status === 0;
if (insideGit) {
  const synced = spawnSync(process.execPath, ["scripts/check-starterpack-plugin.mjs"], { stdio: "inherit" });
  if (synced.status !== 0) throw new Error("The generated skill files are not what the last sync wrote; see the check above.");
} else {
  console.warn("Skipping the synced skill files check: this is not a git checkout.");
}
const data = await loadContent();
await build();
await generateResources(data, "dist");
await buildWorkbench("dist", data);
if (insideGit) {
  // Hosted skill files are served as the release holds them, not as checkout line endings left them.
  const restored = restoreHostedBlobBytes(".", "dist");
  if (restored.length) console.log(`Serving ${restored.length} hosted skill files with their committed bytes (checkout changed their line endings).`);
}
await writeFile(
  "dist/deploy.json",
  JSON.stringify(deployStamp(process.env, gitHead), null, 2) + "\n",
);
const ajv = new Ajv2020({ allErrors: true });
addFormats(ajv);
for (const [schemaName, instancePaths] of [
  ["agent-catalog", ["dist/agent/catalog.json"]],
  [
    "starter-progress",
    [
      "dist/artifacts/progress/starter-progress.json",
      "dist/artifacts/progress/starter-progress.example.json",
      "dist/artifacts/progress/starter-progress.completed-phase-1.example.json",
    ],
  ],
  ["requirements", ["dist/agent/requirements.json"]],
  ["recommendation", ["dist/recommendations.json"]],
] as const) {
  const validate = ajv.compile(
    JSON.parse(
      await readFile(`public/schemas/${schemaName}.schema.json`, "utf8"),
    ),
  );
  for (const instancePath of instancePaths) {
    const instance = JSON.parse(await readFile(instancePath, "utf8"));
    for (const record of Array.isArray(instance) ? instance : [instance]) {
      if (!validate(record))
        throw new Error(`${instancePath}: ${ajv.errorsText(validate.errors)}`);
    }
  }
}
const template = await readFile("dist/index.html", "utf8");
const analyticsConfig = JSON.parse(await readFile("analytics.json", "utf8"));
const analyticsToken =
  process.env.CLOUDFLARE_WEB_ANALYTICS_TOKEN || analyticsConfig.beaconId;
if (analyticsToken && !/^[a-f0-9]{32}$/i.test(analyticsToken))
  throw new Error("Invalid Cloudflare Web Analytics token");
for (const route of routes) {
  const html = addPageHead(template, route, data)
    .replace(
      "<!--app-html-->",
      renderToString(createElement(App, { path: route, data })),
    )
    .replace(
      "<!--app-data-->",
      `<script id="site-data" type="application/json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`,
    )
    .replace(
      "</body>",
      `${analyticsToken ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${analyticsToken}"}'></script>` : ""}</body>`,
    );
  await write(route === "/" ? "dist/index.html" : `dist${route}.html`, html);
}
await write(
  "dist/404.html",
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Page not found | Starter Pack</title><body style="background:#111419;color:#f3f6fa;font-family:sans-serif;padding:3rem"><h1>Page not found</h1><p>This resource is not available.</p><a style="color:#7eb1f5" href="/">Return to Starter Pack</a></body></html>',
);
await write(
  "dist/_headers",
  "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n\n/*.md\n  Content-Type: text/plain; charset=utf-8\n  Cache-Control: no-transform\n\n/artifacts/progress-workbench/index.html\n  Content-Disposition: attachment; filename=\"index.html\"\n  Content-Type: application/octet-stream\n  Cache-Control: no-transform\n\n/artifacts/progress-workbench/\n  Content-Disposition: attachment; filename=\"index.html\"\n  Content-Type: application/octet-stream\n  Cache-Control: no-transform\n\n/artifacts/progress-workbench\n  Content-Disposition: attachment; filename=\"index.html\"\n  Content-Type: application/octet-stream\n  Cache-Control: no-transform\n\n/artifacts/progress-workbench/catalog.json\n  Access-Control-Allow-Origin: *\n",
);

// Resolve local resources and enforce the human-facing link contract before publishing.
const outputFiles = await files("dist");
async function exists(candidate: string) {
  try {
    return (await stat(candidate)).isFile();
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "ENOTDIR") return false;
    throw error;
  }
}
function decodeHtml(value: string) {
  return value.replace(/&(?:amp|quot|apos|lt|gt|#\d+|#x[\da-f]+);/gi, (entity) => {
    const named: Record<string, string> = {
      "&amp;": "&", "&quot;": '"', "&apos;": "'", "&lt;": "<", "&gt;": ">",
    };
    if (entity[1] !== "#") return named[entity.toLowerCase()];
    return String.fromCodePoint(
      entity[2].toLowerCase() === "x"
        ? parseInt(entity.slice(3, -1), 16)
        : parseInt(entity.slice(2, -1), 10),
    );
  });
}
function attributes(tag: string) {
  const result = new Map<string, string>();
  for (const match of tag.matchAll(
    /([^\s=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g,
  ))
    result.set(
      match[1].toLowerCase(),
      decodeHtml(match[2] ?? match[3] ?? match[4] ?? ""),
    );
  return result;
}
function hostedUrls(text: string) {
  return [
    ...decodeHtml(text).matchAll(/https:\/\/[^\s<>"'`]+/g),
  ].map((match) => match[0].replace(/[.,;:!?)\]]+$/, "")).filter(url => url.startsWith(origin + "/"));
}
const htmlIds = new Map<string, Set<string>>();
async function destinationIds(file: string) {
  let ids = htmlIds.get(file);
  if (!ids) {
    const html = await readFile(file, "utf8");
    ids = new Set(
      [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => decodeHtml(match[1])),
    );
    if (ids.size !== [...html.matchAll(/\bid="([^"]+)"/g)].length)
      throw new Error(`Duplicate HTML IDs in ${file}`);
    htmlIds.set(file, ids);
  }
  return ids;
}
const broken = new Set<string>();
const invalidLinks = new Set<string>();
for (const file of outputFiles.filter(
  (file) => /\.(html|md|json|txt)$/.test(file) && !file.includes(".vite"),
)) {
  const raw = await readFile(file, "utf8");
  const text = file.endsWith(".html")
    ? raw.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    : raw;
  const basePath =
    "/" + path.relative("dist", file)
      .replace(/\\/g, "/")
      .replace(/(?:^|\/)index\.html$/, "/")
      .replace(/\.html$/, "");
  const baseUrl = origin + basePath.replace(/^\/\//, "/");
  // A hosted skill file is served byte for byte and keeps the relative links it has in an installed skills
  // folder: `../<id>/SKILL.md` for a sibling skill, `references/templates` for a folder, fixture pages.
  // Those are not site addresses, so only its links to this site's own pages are checked.
  const hostedSkillFile = /^\/skills\/[^/]+\/./.test(basePath);
  if (hostedSkillFile && file.endsWith(".html")) continue;
  if (file.endsWith(".html")) {
    const ids = await destinationIds(file);
    for (const element of text.matchAll(/<[a-z][^>]*\baria-labelledby="([^"]+)"[^>]*>/gi)) {
      for (const id of decodeHtml(element[1]).split(/\s+/)) {
        if (!ids.has(id))
          throw new Error(`${file}: missing accessible label target ${id}`);
      }
    }
    for (const anchor of text.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
      const attrs = attributes(anchor[1]);
      const href = attrs.get("href");
      if (!href) continue;
      const url = new URL(href, baseUrl);
      // Example sites model a learner's own website, which links its machine-readable files.
      const exampleSite = path.resolve(file).startsWith(path.resolve("dist/examples") + path.sep);
      if (/\.(md|json|txt)$/i.test(url.pathname) && !attrs.has("download") && !exampleSite)
        invalidLinks.add(
          `${file}: raw resource link ${href} must be a copyable URL or an explicit download`,
        );
      // Downloaded Workbench links leave the learner's local viewer, even for our guide.
      const downloadableWorkbench = path.resolve(file) === path.resolve("dist/artifacts/progress-workbench/index.html");
      const external = /^https?:$/.test(url.protocol) && (url.origin !== origin || (downloadableWorkbench && /^https?:/.test(href)));
      const opensNewTab = attrs.get("target")?.toLowerCase() === "_blank";
      if (external && !opensNewTab)
        invalidLinks.add(
          `${file}: external link ${href} must open in a new tab`,
        );
      if (!external && opensNewTab)
        invalidLinks.add(
          `${file}: internal link ${href} must stay in the same tab`,
        );
      if (opensNewTab) {
        const rel = new Set((attrs.get("rel") || "").toLowerCase().split(/\s+/));
        if (!rel.has("noopener") || !rel.has("noreferrer"))
          invalidLinks.add(
            `${file}: new-tab link ${href} needs rel="noopener noreferrer"`,
          );
        const accessibleLabel =
          attrs.get("aria-label") ?? decodeHtml(anchor[2].replace(/<[^>]+>/g, ""));
        if (!/opens in a new tab/i.test(accessibleLabel))
          invalidLinks.add(
            `${file}: new-tab link ${href} needs an accessible new-tab cue`,
          );
      }
    }
  }
  const references = file.endsWith(".html")
    ? [
        ...[...text.matchAll(/(?:href|src)="([^"]+)"/g)].map((match) => match[1]),
        ...[...text.matchAll(/<textarea\b([^>]*)>([\s\S]*?)<\/textarea>/gi)]
          .filter((match) => attributes(match[1]).has("readonly"))
          .flatMap((match) => hostedUrls(match[2])),
      ]
    : file.endsWith(".json")
      ? jsonResourceReferences(text)
      : file.endsWith(".txt")
        ? hostedUrls(text)
        : markdownResourceReferences(text);
  for (const reference of references) {
    if (/^(mailto:|data:|tel:)/.test(reference)) continue;
    if (hostedSkillFile && !/^(?:https?:\/\/|\/)/i.test(reference)) continue;
    const url = new URL(decodeHtml(reference), baseUrl);
    if (url.origin !== origin) continue;
    const pathname = decodeURIComponent(url.pathname);
    // The read-only course MCP endpoint is answered by the Worker, not a file.
    if (pathname === "/mcp") continue;
    const candidate = path.resolve("dist", "." + pathname);
    if (
      !candidate.startsWith(path.resolve("dist") + path.sep) &&
      candidate !== path.resolve("dist")
    )
      throw new Error(`Invalid resource path ${reference}`);
    const matches = pathname.endsWith("/")
      ? [path.join(candidate, "index.html"), candidate + ".html"]
      : [candidate, candidate + ".html", path.join(candidate, "index.html")];
    const found = await Promise.all(matches.map(exists));
    const destination = matches[found.indexOf(true)];
    if (!destination) {
      broken.add(`${file}: ${reference}`);
    } else if (
      file.endsWith(".html") && url.hash && destination.endsWith(".html")
    ) {
      const fragment = decodeURIComponent(url.hash.slice(1));
      // The live-site SKILL.md instruction packet still links /#starting-prompt; the v2 preview moved it to /guide#starting-prompt.
      if (
        !(pathname === "/" && fragment === "starting-prompt") &&
        !(await destinationIds(destination)).has(fragment)
      )
        broken.add(`${file}: missing fragment ${reference}`);
    }
  }
}
if (invalidLinks.size)
  throw new Error(`Invalid human links:\n${[...invalidLinks].join("\n")}`);
if (broken.size)
  throw new Error(`Broken public links:\n${[...broken].join("\n")}`);
console.log(
  `Generated ${routes.length} HTML pages and ${outputFiles.length} public files; local links, fragments, and human link semantics passed.`,
);
console.log(
  `Web Analytics: ${analyticsToken ? "beacon included" : "not configured"}.`,
);
