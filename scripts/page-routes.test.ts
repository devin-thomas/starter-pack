import assert from "node:assert/strict";
import test from "node:test";
import {
  canonicalRoute,
  desktopApi,
  guidedRoutes,
  notFoundFile,
  pageFileForRoute,
  rawCanonicalRoute,
  resolveSitePath,
  workbenchIndexFile,
} from "../src/page-routes";

test("reading routes map to their html files, including the html and trailing-slash aliases", () => {
  const routes: readonly string[] = guidedRoutes();
  for (const route of ["/", "/phases/1", "/start/github", "/start/finish", "/guide"]) {
    assert.ok(routes.includes(route), route);
    assert.equal(canonicalRoute(route, routes), route);
    assert.equal(
      canonicalRoute(pageFileForRoute(route), routes),
      route,
      pageFileForRoute(route),
    );
    if (route !== "/") assert.equal(canonicalRoute(`${route}/`, routes), route);
    assert.equal(
      pageFileForRoute(route),
      route === "/" ? "/index.html" : `${route}.html`,
    );
  }
  assert.equal(canonicalRoute("/skills/starter-pack", routes), "/skills/starter-pack");
  assert.equal(canonicalRoute("/start/unknown", routes), undefined);
});

test("the workbench directory address serves its index", () => {
  assert.equal(
    workbenchIndexFile("/artifacts/progress-workbench"),
    "/artifacts/progress-workbench/index.html",
  );
  assert.equal(
    workbenchIndexFile("/artifacts/progress-workbench/"),
    "/artifacts/progress-workbench/index.html",
  );
  assert.equal(
    workbenchIndexFile("/artifacts/progress-workbench/index.html"),
    undefined,
  );
  assert.equal(workbenchIndexFile("/artifacts/progress-workbench/catalog.json"), undefined);
});

test("a missing page is the 404 page and a file that exists is served as itself", () => {
  const files: ReadonlySet<string> = new Set([
    "/uppercut-labs-logo.png",
    "/404.html",
    "/assets/app.js",
    "/artifacts/progress-workbench/index.html",
    "/artifacts/progress-workbench/catalog.json",
  ]);
  const exists = (file: string): boolean => files.has(file);
  assert.deepEqual(resolveSitePath("/", exists), { file: "/index.html", status: 200 });
  assert.deepEqual(resolveSitePath("/phases/1/", exists), {
    file: "/phases/1.html",
    status: 200,
  });
  assert.deepEqual(resolveSitePath("/uppercut-labs-logo.png", exists), {
    file: "/uppercut-labs-logo.png",
    status: 200,
  });
  assert.deepEqual(resolveSitePath("/artifacts/progress-workbench", exists), {
    file: "/artifacts/progress-workbench/index.html",
    status: 200,
  });
  assert.deepEqual(resolveSitePath("/artifacts/progress-workbench/catalog.json", exists), {
    file: "/artifacts/progress-workbench/catalog.json",
    status: 200,
  });
  assert.deepEqual(resolveSitePath("/missing", exists), {
    file: notFoundFile,
    status: 404,
  });
  assert.deepEqual(resolveSitePath("/skills/missing", exists), {
    file: notFoundFile,
    status: 404,
  });
});

test("raw agent files canonicalize to the matching page, or the closest parent page", () => {
  const routes: readonly string[] = guidedRoutes();
  const originCases: Readonly<Record<string, string>> = {
    "/skills/task-execution-prompt/current/SKILL.md": "/skills/task-execution-prompt",
    "/skills/task-execution-prompt/1.1.0/SKILL.md": "/skills/task-execution-prompt",
    "/skills/task-execution-prompt/SKILL.md": "/skills/task-execution-prompt",
    "/skills/task-execution-prompt/current/references/notes.md": "/skills/task-execution-prompt",
    "/skills/task-execution-prompt.json": "/skills/task-execution-prompt",
    "/style/TypeScript.json": "/style/TypeScript",
    "/style/catalog.json": "/style",
    "/recommendations.json": "/recommendations",
  };
  for (const [path, page] of Object.entries(originCases))
    assert.equal(rawCanonicalRoute(path, routes), page, path);
  const parentCases: Readonly<Record<string, string>> = {
    "/prompts/get-started.txt": "/",
    "/prompts/phase-2.txt": "/",
    "/agent/start.md": "/",
    "/agent/resource-links.md": "/",
    "/agent/catalog.json": "/",
    "/agent/requirements.json": "/",
    "/agent/phase-1-packet.txt": "/",
    "/agent/packets/phase-1-c188c77f94c0811e.md": "/",
    "/setup/codex-readiness.md": "/",
    "/setup/mobile-deployment.md": "/",
    "/setup/computer-setup.manifest.json": "/",
    "/llms.txt": "/",
    "/AGENTS.md": "/",
    "/schemas/starter-progress.schema.json": "/",
    "/artifacts/progress/README.md": "/artifacts",
    "/artifacts/progress/starter-progress.json": "/artifacts",
    "/artifacts/progress-workbench/README.md": "/artifacts",
    "/artifacts/progress-workbench/catalog.json": "/artifacts",
    "/artifacts/grill-to-build/SPEC.md": "/artifacts",
    "/examples/mcp-tool-library/README.md": "/",
    "/skills/not-a-page/current/SKILL.md": "/skills",
    "/skills/versions.json": "/skills",
  };
  for (const [path, page] of Object.entries(parentCases)) {
    assert.equal(routes.includes(path.replace(/\.(md|txt|json)$/i, "")), false, path);
    assert.equal(rawCanonicalRoute(path, routes), page, path);
  }
  for (const path of [
    "/",
    "/guide",
    "/guide.html",
    "/guide.md",
    "/index.md",
    "/about.md",
    "/resources.md",
    "/skills.md",
    "/skills/task-execution-prompt",
    "/skills/task-execution-prompt.md",
    "/style/TypeScript.md",
    "/phases/1.md",
    "/phases/2/planning.md",
    "/phases/3/agent-cli.md",
    "/start/ai-app.md",
    "/help/cloudflare-iphone.md",
    "/robots.txt",
    "/sitemap.xml",
    "/starter-logo.png",
    "/assets/app.js",
  ])
    assert.equal(rawCanonicalRoute(path, routes), undefined, path);
});

test("the desktop app forwards chat and feedback and answers every other api path with 404", () => {
  assert.equal(desktopApi("/api/chat"), "forward");
  assert.equal(desktopApi("/api/feedback"), "forward");
  assert.equal(desktopApi("/api/other"), "missing");
  assert.equal(desktopApi("/api/"), "missing");
  assert.equal(desktopApi("/mcp"), "missing");
  assert.equal(desktopApi("/oauth/authorize"), "missing");
  assert.equal(desktopApi("/oauth/token"), "missing");
  assert.equal(desktopApi("/.well-known/oauth-authorization-server"), "missing");
  assert.equal(
    desktopApi("/.well-known/oauth-protected-resource"),
    "missing",
  );
  assert.equal(desktopApi("/phases/1"), "not-api");
  assert.equal(desktopApi("/robots.txt"), "not-api");
});
