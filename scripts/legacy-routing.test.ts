import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import test from "node:test";
import { createLocalWorker } from "./local-worker";
import { files, loadContent, routes } from "./content";
import worker, { readingRoute } from "../src/worker";
import { rawCanonicalRoute } from "../src/page-routes";
import origins from "../src/site-origin.json";

const digest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

// The test requests every file of the site, and each release adds hundreds, so 16 checks run at a time.
async function each<T>(items: readonly T[], check: (item: T) => Promise<void>) {
  const queue = items.values();
  await Promise.all(Array.from({ length: 16 }, async () => {
    for (const item of queue) await check(item);
  }));
}

test("Worker and real static-assets pipeline preserve the legacy routing contract", { timeout: 120_000 }, async (t) => {
  await loadContent();
  const config = JSON.parse(await readFile("wrangler.jsonc", "utf8"));
  assert.equal(config.assets.run_worker_first, true);
  assert.equal(config.assets.html_handling, "none");
  assert.equal(config.vars.LEGACY_HUMAN_REDIRECTS, "enabled");
  const mf = await createLocalWorker("enabled");
  t.after(() => mf.dispose());
  const fetch = async (origin: string, path: string, method = "GET") => {
    const response = await mf.dispatchFetch(origin + path, { method, redirect: "manual" });
    return new Response(await response.arrayBuffer(), { status: response.status, headers: Array.from(response.headers.entries()) });
  };
  const htmlFiles = (await files("dist")).filter(file => file.endsWith(".html") && file !== "dist/404.html" && !file.startsWith("dist/artifacts/progress-workbench/") && !file.startsWith("dist/examples/") && !/^dist\/skills\/[^/]+\/./.test(file));
  assert.deepEqual(new Set(htmlFiles.map(file => file === "dist/index.html" ? "/" : file.slice(4, -5))), new Set(routes));
  await each(routes, async (route) => {
    assert.equal(readingRoute(route), route, route);
    for (const alias of new Set([route, route === "/" ? "/index.html" : route + ".html", route === "/" ? "/" : route + "/"])) {
      for (const method of ["GET", "HEAD"]) {
        const response = await fetch(origins.legacyOrigin, alias + "?from=bookmark&next=https%3A%2F%2Fevil.example", method);
        assert.equal(response.status, 301, alias);
        const target = origins.canonicalOrigin + alias + "?from=bookmark&next=https%3A%2F%2Fevil.example";
        assert.equal(response.headers.get("Location"), target);
        const destination = await fetch(origins.canonicalOrigin, alias + "?from=bookmark&next=https%3A%2F%2Fevil.example", method);
        assert.equal(destination.status, 200, `one hop: ${target}`);
        assert.match(destination.headers.get("Content-Type") ?? "", /text\/html/);
        const bytes = await destination.arrayBuffer();
        if (method === "HEAD") assert.equal(bytes.byteLength, 0);
        else assert.ok(Buffer.from(bytes).toString().includes(`<link rel="canonical" href="${origins.canonicalOrigin}${route}"`), `served canonical: ${route}`);
      }
    }
  });
  // Example sites route their own pages (clean addresses, 301 and 410); their tests cover them.
  const rawFiles = (await files("dist")).filter(file => !htmlFiles.includes(file) && !(file.startsWith("dist/examples/") && file.endsWith(".html")) && !["dist/404.html", "dist/_headers", "dist/_redirects"].includes(file));
  await each(rawFiles, async (file) => {
    const path = file.slice(4);
    assert.equal(readingRoute(path), undefined, `machine overlap: ${path}`);
    const response = await fetch(origins.legacyOrigin, path);
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get("Location"), null, path);
    assert.equal(digest(new Uint8Array(await response.arrayBuffer())), digest(await readFile(file)), path);
    const head = await fetch(origins.legacyOrigin, path, "HEAD");
    assert.equal(head.status, 200, path);
    assert.equal((await head.arrayBuffer()).byteLength, 0);
    const canonical = rawCanonicalRoute(path);
    const link = canonical === undefined ? null : `<${origins.canonicalOrigin}${canonical}>; rel="canonical"`;
    assert.equal(response.headers.get("link"), link, path);
    assert.equal(head.headers.get("link"), link, path);
    assert.equal(response.headers.get("x-robots-tag"), null, path);
    assert.equal(head.headers.get("x-robots-tag"), null, path);
  });
  for (const path of ["/artifacts/progress-workbench/index.html", "/artifacts/progress-workbench", "/artifacts/progress-workbench/"]) {
    const download = await fetch(origins.legacyOrigin, path);
    assert.equal(download.status, 200, path);
    assert.equal(download.headers.get("Location"), null);
    assert.match(download.headers.get("Content-Disposition") ?? "", /attachment/);
    assert.match(download.headers.get("Content-Type") ?? "", /application\/octet-stream/);
    assert.equal(digest(new Uint8Array(await download.arrayBuffer())), digest(await readFile("dist/artifacts/progress-workbench/index.html")));
    const head = await fetch(origins.legacyOrigin, path, "HEAD");
    assert.equal(head.status, 200);
    assert.equal((await head.arrayBuffer()).byteLength, 0);
  }
  assert.equal((await fetch(origins.legacyOrigin, "/artifacts/progress-workbench/catalog.json")).headers.get("Access-Control-Allow-Origin"), "*");
  for (const path of ["/agent/catalog.json", "/guide", "/skills/starter-pack/current/SKILL.md"]) {
    assert.equal((await fetch(origins.canonicalOrigin, path)).headers.get("Access-Control-Allow-Origin"), null, path);
  }
  for (const method of ["POST", "OPTIONS"]) {
    const denied = await fetch(origins.canonicalOrigin, "/api/feedback", method);
    assert.equal(denied.status, method === "POST" ? 403 : 405);
    assert.equal(denied.headers.get("Access-Control-Allow-Origin"), null);
  }
  for (const host of [origins.canonicalOrigin, origins.workerOrigin, "https://starter.devthomas.site.evil.example", "https://unrelated.example"]) {
    assert.equal((await fetch(host, "/guide")).status, 200, host);
  }
  for (const path of ["/missing", "/skills/missing", "/style/missing.md", "/artifacts/progress-workbench/missing.html", "/guide/extra", "/start/unknown"]) {
    const response = await fetch(origins.legacyOrigin, path);
    assert.equal(response.status, 404, path);
    assert.equal(response.headers.get("Location"), null);
  }
  const missingPage = await fetch(origins.legacyOrigin, "/missing");
  const missingText = await missingPage.text();
  const withdrawn = "/examples/" + "lant" + "ern-tools/v1";
  for (const path of [
    withdrawn,
    `${withdrawn}/`,
    `${withdrawn}/tools/cordless-drill`,
    `${withdrawn}/tools?available=false`,
    `${withdrawn}/tools/chainsaw`,
    `${withdrawn}/openapi.json`,
    `${withdrawn}/loans`,
  ]) {
    const response = await fetch(origins.legacyOrigin, path);
    assert.equal(response.status, missingPage.status, path);
    assert.equal(response.headers.get("content-type"), missingPage.headers.get("content-type"), path);
    assert.equal(await response.text(), missingText, path);
  }
  const missingPost = await fetch(origins.legacyOrigin, "/missing", "POST");
  const loansPost = await fetch(origins.legacyOrigin, `${withdrawn}/loans`, "POST");
  assert.equal(loansPost.status, missingPost.status);
  assert.equal(await loansPost.text(), await missingPost.text());
  const encoded = await fetch(origins.legacyOrigin, "/%67uide");
  assert.equal(encoded.status, 307, "platform normalization precedes Worker dispatch");
  assert.equal(new URL(encoded.headers.get("Location")!, origins.legacyOrigin).href, origins.legacyOrigin + "/guide");
  assert.equal((await fetch(origins.legacyOrigin, "/guide", "POST")).status, 405);
  assert.equal((await fetch(origins.legacyOrigin, "/api/feedback", "POST")).status, 403);
  assert.equal((await fetch(origins.legacyOrigin, "/api/missing", "POST")).status, 404);
  const disabled = await worker.fetch(new Request(origins.legacyOrigin + "/guide"), {
    ASSETS: { async fetch(request) { assert.equal(new URL(request.url).pathname, "/guide.html"); return new Response("page"); } },
    FEEDBACK_RATE_LIMITER: { async limit() { return { success: true }; } },
    FEEDBACK_TOTAL_LIMITER: { async limit() { return { success: true }; } },
  });
  assert.equal(disabled.status, 200, "missing switch keeps legacy human pages usable");
});

test("raw agent files send the canonical Link and stay free of noindex, including on a preview", async () => {
  const limiters = {
    FEEDBACK_RATE_LIMITER: { async limit() { return { success: true }; } },
    FEEDBACK_TOTAL_LIMITER: { async limit() { return { success: true }; } },
  };
  const assets = {
    async fetch(request: Request) {
      const path = new URL(request.url).pathname;
      const headers = new Headers({ "X-Robots-Tag": "noindex, nofollow" });
      if (path.endsWith(".html")) headers.set("content-type", "text/html; charset=utf-8");
      else headers.set("content-type", "text/plain; charset=utf-8");
      return new Response(request.method === "HEAD" ? null : "body", { status: 200, headers });
    },
  };
  for (const method of ["GET", "HEAD"]) {
    const response = await worker.fetch(new Request(origins.canonicalOrigin + "/skills/task-execution-prompt/current/SKILL.md", { method }), {
      PREVIEW_NOINDEX: "enabled",
      ASSETS: assets,
      ...limiters,
    });
    assert.equal(response.status, 200, method);
    assert.equal(response.headers.get("link"), `<${origins.canonicalOrigin}/skills/task-execution-prompt>; rel="canonical"`, method);
    assert.equal(response.headers.get("x-robots-tag"), null, method);
    if (method === "HEAD") assert.equal((await response.arrayBuffer()).byteLength, 0);
  }
  const page = await worker.fetch(new Request(origins.canonicalOrigin + "/skills/task-execution-prompt"), {
    PREVIEW_NOINDEX: "enabled",
    ASSETS: assets,
    ...limiters,
  });
  assert.equal(page.status, 200);
  assert.equal(page.headers.get("link"), null);
  assert.match(page.headers.get("x-robots-tag") ?? "", /noindex/);
  const prompt = await worker.fetch(new Request(origins.canonicalOrigin + "/prompts/get-started.txt"), {
    ASSETS: assets,
    ...limiters,
  });
  assert.equal(prompt.status, 200);
  assert.equal(prompt.headers.get("link"), `<${origins.canonicalOrigin}/>; rel="canonical"`);
  assert.equal(prompt.headers.get("x-robots-tag"), null);
  for (const path of ["/guide.md", "/skills/claude-api-usage.md", "/style/TypeScript.md", "/phases/1.md", "/index.md"]) {
    const copy = await worker.fetch(new Request(origins.canonicalOrigin + path), { ASSETS: assets, ...limiters });
    assert.equal(copy.status, 200, path);
    assert.equal(copy.headers.get("link"), null, path);
  }
});

test("moved and retired pages answer with one permanent redirect", { timeout: 120_000 }, async (t) => {
  await loadContent();
  const mf = await createLocalWorker("enabled");
  t.after(() => mf.dispose());
  for (const [from, to] of [
    ["/start/try", "/start/make"],
    ["/start/try.md", "/start/make.md"],
    ["/skills/programmatic-harness", "/skills"],
  ]) {
    const response = await mf.dispatchFetch(origins.canonicalOrigin + from, { redirect: "manual" });
    await response.arrayBuffer();
    assert.equal(response.status, 301, from);
    assert.equal(response.headers.get("Location"), origins.canonicalOrigin + to, from);
    const destination = await mf.dispatchFetch(origins.canonicalOrigin + to, { redirect: "manual" });
    await destination.arrayBuffer();
    assert.equal(destination.status, 200, to);
  }
});
