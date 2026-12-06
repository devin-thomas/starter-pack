import assert from "node:assert/strict";
import {
  auditPage,
  launchBrowser,
  openPage,
  serveFolder,
} from "@uppercut-labs/browser-qa-harness";

const server = await serveFolder("dist", {
  requireIndex: true,
  cleanUrls: true,
});
const { browser } = await launchBrowser();

try {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1280, height: 800 },
  ]) {
    const { context, page, errors, failedRequests } = await openPage(browser, {
      width: viewport.width,
      height: viewport.height,
    });
    try {
      const response = await page.goto(`${server.url}/`, {
        waitUntil: "networkidle",
      });
      assert.equal(response?.status(), 200, "home page should return 200");

      const homeAudit = await auditPage(page);
      assert.equal(
        homeAudit.overflow,
        0,
        `expected no horizontal overflow on / at ${viewport.width}px, got ${homeAudit.overflow}`,
      );

      const homeSnapshot = await page.evaluate(() => {
        const primaryActions = Array.from(
          document.querySelectorAll(".primary-action"),
        ).map((el) => ({
          text: el.textContent?.trim() ?? "",
          href: el.getAttribute("href"),
        }));
        const hasCopyPrompt = Array.from(
          document.querySelectorAll("button"),
        ).some((el) => /copy prompt/i.test(el.textContent ?? ""));
        const hasOldStart = Boolean(
          document.querySelector("#step-start, #starting-prompt"),
        );
        return { primaryActions, hasCopyPrompt, hasOldStart };
      });

      assert.deepEqual(homeSnapshot.primaryActions, [
        { text: "Get Started", href: "/start/ai-app" },
      ]);
      assert.equal(homeSnapshot.hasCopyPrompt, false);
      assert.equal(homeSnapshot.hasOldStart, false);

      await Promise.all([
        page.waitForURL(`${server.url}/start/ai-app`),
        page.click('.primary-action[href="/start/ai-app"]'),
      ]);
      await page.waitForLoadState("networkidle");

      const h1 = await page.locator("h1").textContent();
      assert.equal(h1?.trim(), "Your AI app");

      const stepAudit = await auditPage(page);
      assert.equal(
        stepAudit.overflow,
        0,
        `expected no horizontal overflow on /start/ai-app at ${viewport.width}px`,
      );
      assert.deepEqual(
        errors,
        [],
        `page errors at ${viewport.width}px: ${errors.join("; ")}`,
      );
      assert.deepEqual(
        failedRequests,
        [],
        `failed requests at ${viewport.width}px: ${failedRequests.join("; ")}`,
      );
    } finally {
      await context.close();
    }
  }
  console.log("home-start-browser smoke passed at 390x844 and 1280x800");
} finally {
  await browser.close();
  await server.close();
}
