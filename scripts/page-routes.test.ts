import assert from "node:assert/strict";
import test from "node:test";
import {
  canonicalRoute,
  desktopApi,
  guidedRoutes,
  notFoundFile,
  pageFileForRoute,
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
