import assert from "node:assert/strict";
import { auditPage, launchBrowser, openPage, serveFolder } from "@uppercut-labs/browser-qa-harness";

const steps = [
  "/start/ai-app",
  "/start/github",
  "/start/cloudflare",
  "/start/neon",
  "/start/builder",
  "/start/make",
  "/start/extra-credit",
];

const server = await serveFolder("dist", {
  requireIndex: true,
  cleanUrls: true,
});
const { browser } = await launchBrowser();
const evidence = [];

try {
  const { context, page, errors } = await openPage(browser, { width: 390, height: 844 });
  try {
    for (const path of [...steps, "/start/finish"]) {
      const response = await page.goto(`${server.url}${path}`, { waitUntil: "networkidle" });
      assert.equal(response?.status(), 200, path);
      const measured = await page.evaluate(() => {
        const root = document.documentElement;
        const top = (selector) => {
          const node = document.querySelector(selector);
          return node ? Math.round(node.getBoundingClientRect().top) : null;
        };
        const filled = [...document.querySelectorAll(".primary-action")].filter(
          (node) => getComputedStyle(node).display !== "none",
        ).length;
        return {
          scrollHeight: root.scrollHeight,
          clientHeight: root.clientHeight,
          overflowX: root.scrollWidth - root.clientWidth,
          composer: document.querySelector(".step-ask")?.getAttribute("data-composer") ?? null,
          footer: Boolean(document.querySelector(".site-footer")),
          title: top(".step-title"),
          marks: top(".step-marks"),
          progress: top(".step-progress"),
          filled,
        };
      });
      const audit = await auditPage(page);
      assert.equal(measured.footer, false, `${path} keeps the site footer off the step`);
      assert.equal(measured.filled, 1, `${path} filled buttons: ${measured.filled}`);
      assert.equal(audit.overflow, 0, `${path} horizontal overflow`);
      assert.ok(measured.title !== null, `${path} has a title`);
      assert.ok(
        measured.progress === null || measured.title < measured.progress,
        `${path} title should come before the progress line`,
      );
      if (path !== "/start/finish") {
        assert.equal(measured.composer, "closed", `${path} composer`);
        assert.ok(measured.marks !== null && measured.title < measured.marks, `${path} mark follows the title`);
        assert.ok(measured.marks < measured.progress, `${path} mark comes before the progress line`);
        assert.ok(
          measured.scrollHeight <= measured.clientHeight,
          `${path} scrolls at 390x844 (${measured.scrollHeight} > ${measured.clientHeight})`,
        );
      }
      assert.deepEqual(errors, []);
      evidence.push({ path, ...measured });
    }
  } finally {
    await context.close();
  }

  const wide = await openPage(browser, { width: 1280, height: 800 });
  try {
    const response = await wide.page.goto(`${server.url}/start/github`, { waitUntil: "networkidle" });
    assert.equal(response?.status(), 200);
    const audit = await auditPage(wide.page);
    assert.equal(audit.overflow, 0, "github step horizontal overflow at 1280");
    const home = await wide.page.goto(`${server.url}/`, { waitUntil: "networkidle" });
    assert.equal(home?.status(), 200);
    const homeAudit = await auditPage(wide.page);
    assert.equal(homeAudit.overflow, 0, "home horizontal overflow at 1280");
    const buttons = await wide.page.locator(".primary-action").allInnerTexts();
    assert.deepEqual(buttons.map((text) => text.replace(/\s+/g, " ").trim()), ["Get Started"]);
    assert.deepEqual(wide.errors, []);
  } finally {
    await wide.context.close();
  }

  console.log(JSON.stringify({ fit: evidence }, null, 2));
  console.log("better-ui-pass-browser: every step fits 390x844 with the composer closed");
} finally {
  await browser.close();
  await server.close();
}
