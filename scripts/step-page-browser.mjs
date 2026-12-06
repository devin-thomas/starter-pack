import assert from "node:assert/strict";
import {
  auditCss,
  auditPage,
  copiedText,
  drainMotion,
  installMotionRecorder,
  launchBrowser,
  openPage,
  runMotionSteps,
  serveFolder,
  settle,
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
      const response = await page.goto(`${server.url}/start/ai-app`, {
        waitUntil: "networkidle",
      });
      assert.equal(response?.status(), 200, "step page should return 200");

      const audit = await auditPage(page);
      assert.equal(
        audit.overflow,
        0,
        `expected no horizontal overflow at ${viewport.width}px, got ${audit.overflow} (${audit.overflowingElements.join(", ")})`,
      );
      assert.deepEqual(
        audit.brokenImages,
        [],
        `broken images at ${viewport.width}px: ${audit.brokenImages.join(", ")}`,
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

      const snapshot = await page.evaluate(() => {
        const h1 = document.querySelector("h1")?.textContent?.trim() ?? "";
        const what = document.querySelector(".step-what")?.textContent?.trim() ?? "";
        const why = document.querySelector(".step-why")?.textContent?.trim() ?? "";
        const legend =
          document.querySelector("fieldset.guided-checks legend")?.textContent?.trim() ?? "";
        const checkboxInFieldset = Boolean(
          document.querySelector('fieldset.guided-checks input[type="checkbox"]'),
        );
        const filledButtons = Array.from(
          document.querySelectorAll("button.primary-action"),
        ).map((el) => el.textContent?.trim() ?? "");
        const backLink = document.querySelector("a.step-back");
        const headerMark = document.querySelector("header a.brand-mark");
        const headerMarkImg = headerMark?.querySelector("img");
        const marksCount = document.querySelectorAll(".step-marks .step-mark-tile").length;
        const progressEl = document.querySelector("progress.step-progress-bar");
        const progressLabel =
          document.querySelector(".step-progress-label")?.textContent?.trim() ?? "";
        const choiceValues = Array.from(
          document.querySelectorAll('fieldset.step-choices input[type="checkbox"]'),
        ).map((el) => (el instanceof HTMLInputElement ? el.value : ""));
        return {
          h1,
          what,
          why,
          legend,
          checkboxInFieldset,
          filledButtons,
          backHref: backLink?.getAttribute("href"),
          backText: backLink?.textContent?.trim(),
          headerMarkHref: headerMark?.getAttribute("href"),
          headerMarkHasImg: Boolean(headerMarkImg),
          marksCount,
          progressAriaLabel: progressEl?.getAttribute("aria-label"),
          progressMax: progressEl instanceof HTMLProgressElement ? progressEl.max : null,
          progressValue: progressEl instanceof HTMLProgressElement ? progressEl.value : null,
          progressLabel,
          choiceValues,
        };
      });

      assert.equal(snapshot.h1, "Your AI subscriptions");
      assert.ok(snapshot.what.length > 0, "what should be rendered");
      assert.ok(snapshot.why.length > 0, "why should be rendered");
      assert.equal(snapshot.legend, "Your AI subscriptions");
      assert.equal(snapshot.checkboxInFieldset, true);
      assert.deepEqual(snapshot.filledButtons, ["Continue"]);
      assert.equal(snapshot.backHref, "/");
      assert.equal(snapshot.backText, "Back");
      assert.equal(snapshot.headerMarkHref, "/");
      assert.equal(snapshot.headerMarkHasImg, true);
      assert.equal(snapshot.marksCount, 4, "four app marks should render");
      assert.deepEqual(snapshot.choiceValues, ["anthropic", "xai", "google", "openai", "none"]);
      assert.equal(snapshot.progressAriaLabel, "Phase 1 progress");
      assert.ok(snapshot.progressMax !== null && snapshot.progressMax >= 2, "progress max reflects step count");
      assert.equal(snapshot.progressValue, 0);
      assert.equal(snapshot.progressLabel, `Step 1 of ${snapshot.progressMax}`);

      // The header links to the classic /guide: inline on wide screens, in the
      // site menu on a phone.
      const inlineGuide = page.locator('header nav.header-links a.header-guide[href="/guide"]');
      if (await inlineGuide.isVisible()) {
        assert.equal(await inlineGuide.getAttribute("href"), "/guide", "header links to classic /guide");
        await inlineGuide.click();
      } else {
        await page.click("header button.site-menu-trigger");
        const menuGuide = page.getByRole("menuitem", { name: "Guide", exact: true });
        assert.equal(await menuGuide.getAttribute("href"), "/guide", "site menu links to classic /guide");
        await menuGuide.click();
      }
      await page.waitForURL(`${server.url}/guide`);
      await page.locator("h1", { hasText: /^Guide$/ }).waitFor();
      const guideAudit = await auditPage(page);
      assert.equal(guideAudit.overflow, 0, `/guide has no horizontal overflow at ${viewport.width}px`);

      await page.goto(`${server.url}/`, { waitUntil: "networkidle" });
      const homeAudit = await auditPage(page);
      assert.equal(homeAudit.overflow, 0, `/ has no horizontal overflow at ${viewport.width}px`);
    } finally {
      await context.close();
    }
  }
  // Persistence, Continue without check, and browser Back/Forward
  {
    const { context, page, errors, failedRequests } = await openPage(browser, {
      width: 1280,
      height: 800,
    });
    try {
      await page.goto(`${server.url}/start/ai-app`, { waitUntil: "networkidle" });
      // Continue without a check moves on to step 2 (GitHub) and leaves step 1 unchecked
      await page.click('button.primary-action');
      await page.waitForURL(`${server.url}/start/github`);
      await page.locator("h1", { hasText: "GitHub" }).waitFor();

      // Browser Back returns to step 1, still unchecked
      await page.goBack();
      await page.waitForURL(`${server.url}/start/ai-app`);
      await page.locator("h1", { hasText: "Your AI subscriptions" }).waitFor();
      assert.equal(
        await page.locator('fieldset.guided-checks input[type="checkbox"]').first().isChecked(),
        false,
      );

      // Browser Forward returns to GitHub
      await page.goForward();
      await page.waitForURL(`${server.url}/start/github`);
      await page.goBack();
      await page.waitForURL(`${server.url}/start/ai-app`);

      // Pick Google with the keyboard, answer its follow-ups, check the box,
      // Continue; after a reload every answer is still there.
      const google = page.locator('fieldset.step-choices input[type="checkbox"][value="google"]');
      await google.focus();
      await page.keyboard.press("Space");
      assert.equal(await google.isChecked(), true);
      await page.locator("#subscription-setup-title", { hasText: "With your Google subscription" }).waitFor();
      await page.locator('input[type="radio"][name="google.start"][value="antigravity"]').check();
      await page.locator('input[type="radio"][name="google.remote"][value="installed"]').check();
      await page.locator(".subscription-answer", { hasText: "agy remote-control start" }).waitFor();
      assert.equal(await page.locator('.subscription-sources a[href="https://antigravity.google/docs/remote-control/"]').count(), 1);
      assert.equal(
        await page.locator("progress.step-progress-bar").evaluate((el) => el.value),
        0,
      );
      await page.locator('fieldset.guided-checks input[type="checkbox"]').first().check();
      assert.equal(
        await page.locator("progress.step-progress-bar").evaluate((el) => el.value),
        1,
      );
      await page.click('button.primary-action');
      await page.waitForURL(`${server.url}/start/github`);
      await page.locator("h1", { hasText: "GitHub" }).waitFor();
      await page.goto(`${server.url}/start/finish`, { waitUntil: "networkidle" });
      await page.locator("h1", { hasText: "What is left in Phase 1" }).waitFor();
      assert.equal(await page.locator('a[download="starter-progress.json"]').count(), 0);
      assert.equal(await page.locator(".primary-action").count(), 1);
      assert.equal(
        await page.locator('.finish-remaining a[href="/start/github"]').count(),
        1,
      );
      assert.equal(
        await page.locator("progress.step-progress-bar").getAttribute("aria-label"),
        "Phase 1 progress",
      );
      assert.equal(
        await page.locator("progress.step-progress-bar").evaluate((el) => el.value),
        1,
      );
      await page.goto(`${server.url}/start/ai-app`, { waitUntil: "networkidle" });
      assert.equal(
        await page.locator('fieldset.step-choices input[type="checkbox"][value="google"]').isChecked(),
        true,
      );
      assert.equal(
        await page.locator('input[type="radio"][name="google.remote"][value="installed"]').isChecked(),
        true,
      );
      assert.equal(
        await page.locator('fieldset.guided-checks input[type="checkbox"]').first().isChecked(),
        true,
      );
      assert.equal(
        await page.locator("progress.step-progress-bar").evaluate((el) => el.value),
        1,
      );

      // Instant builder step renders 4 choices, picking v0 survives reload, and fits without overflow
      await page.goto(`${server.url}/start/builder`, { waitUntil: "networkidle" });
      await page.locator("h1", { hasText: "Your instant builder" }).waitFor();
      const builderValues = await page
        .locator('fieldset.step-choices input[type="radio"]')
        .evaluateAll((els) => els.map((el) => el.getAttribute("value")));
      assert.deepEqual(builderValues, ["google-ai-studio", "lovable", "v0", "replit"]);
      await page.locator('fieldset.step-choices input[type="radio"][value="v0"]').check();
      await page.goto(`${server.url}/start/builder`, { waitUntil: "networkidle" });
      assert.equal(
        await page.locator('fieldset.step-choices input[type="radio"][value="v0"]').isChecked(),
        true,
      );
      const builderAudit = await auditPage(page);
      assert.equal(builderAudit.overflow, 0, "builder step has no horizontal overflow at 1280px");
      assert.deepEqual(builderAudit.brokenImages, [], "builder step has no broken images");
      await page.setViewportSize({ width: 390, height: 844 });
      const mobileBuilderAudit = await auditPage(page);
      assert.equal(mobileBuilderAudit.overflow, 0, "builder step has no horizontal overflow at 390px");

      // Make your first app: "What does it do?" and "Does it work?" stand in for the checkbox.
      await page.goto(`${server.url}/start/make`, { waitUntil: "networkidle" });
      await page.locator("h1", { hasText: "Make your first app" }).waitFor();
      assert.equal(await page.locator("fieldset.guided-checks").count(), 0);
      assert.equal(
        await page.locator(".step-guide-link a").getAttribute("href"),
        "/phases/1#make-one-app-that-does-something",
      );
      assert.equal(await page.locator('a.app-builder-link[href="https://v0.app"]').count(), 1);
      await page.getByLabel("What does your app do?").fill("Picks a dinner for tonight");
      await page.getByLabel("Not yet").check();
      await page.locator(".app-note", { hasText: "Ask for one small fix." }).waitFor();
      await page.getByLabel("Yes, it works").check();
      await page.locator(".app-done", { hasText: "Your app works." }).waitFor();
      const mobileMakeAudit = await auditPage(page);
      assert.equal(mobileMakeAudit.overflow, 0, "make step has no horizontal overflow at 390px");
      await settle(page);
      await page.reload({ waitUntil: "networkidle" });
      assert.equal(await page.getByLabel("What does your app do?").inputValue(), "Picks a dinner for tonight");
      assert.equal(await page.getByLabel("Yes, it works").isChecked(), true);
      // Widening the window shows header icons a phone hides, which then load.
      await page.setViewportSize({ width: 1280, height: 800 });
      await settle(page);
      const desktopMakeAudit = await auditPage(page);
      assert.equal(desktopMakeAudit.overflow, 0, "make step has no horizontal overflow at 1280px");
      await page.click("button.primary-action");
      await page.waitForURL(`${server.url}/start/extra-credit`);

      // Put it online: Yes shows the chosen builder's publish steps, then the link form.
      await page.locator("h1", { hasText: "Put it online (optional)" }).waitFor();
      assert.equal(await page.locator("fieldset.guided-checks").count(), 0);
      assert.equal(await page.locator(".eyebrow").count(), 0);
      assert.equal(
        await page.locator(".step-guide-link a").getAttribute("href"),
        "/phases/1#extra-credit-put-your-app-online",
      );
      await page.getByLabel("Yes, show me how").check();
      await page.locator("h2", { hasText: "Publish from v0" }).waitFor();
      assert.equal(await page.locator(".app-publish ol li").count(), 4);
      await page.getByLabel("What is your app’s link?").fill("not a link");
      await page.getByRole("button", { name: "Save link" }).click();
      await page.locator(".app-status", { hasText: "Enter the whole link" }).waitFor();
      await page.getByLabel("What is your app’s link?").fill("picks-dinner.vercel.app");
      assert.equal(await page.getByLabel(/Starter Pack may share my app/).isChecked(), false);
      await page.getByRole("button", { name: "Save link" }).click();
      await page.locator(".app-status", { hasText: "Saved. Your link is in your progress file." }).waitFor();
      assert.equal(
        await page.getByLabel("What is your app’s link?").inputValue(),
        "https://picks-dinner.vercel.app/",
      );
      await page.getByLabel("Not now").check();
      await page.locator(".app-done", { hasText: "Phase 1 is done without it." }).waitFor();
      await page.getByLabel("It’s already live").check();
      await page.getByLabel("What is your app’s link?").waitFor();
      const desktopExtraAudit = await auditPage(page);
      assert.equal(desktopExtraAudit.overflow, 0, "online step has no horizontal overflow at 1280px");
      await page.setViewportSize({ width: 390, height: 844 });
      await settle(page);
      const mobileExtraAudit = await auditPage(page);
      assert.equal(
        mobileExtraAudit.overflow,
        0,
        `online step has no horizontal overflow at 390px (${mobileExtraAudit.overflowingElements.join(", ")})`,
      );
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.click("button.primary-action");
      await page.waitForURL(`${server.url}/start/finish`);
      await page.locator("h1", { hasText: "What is left in Phase 1" }).waitFor();
      assert.equal(await page.locator('a[download="starter-progress.json"]').count(), 0);
      assert.equal(await page.locator(".finish-remaining a").count() > 0, true);
      assert.equal(await page.locator(".primary-action").count(), 1);
      await settle(page);
      const remainingDesktop = await auditPage(page);
      assert.equal(
        remainingDesktop.overflow,
        0,
        `remaining steps have no horizontal overflow at 1280px (${remainingDesktop.overflowingElements.join(", ")})`,
      );
      await page.setViewportSize({ width: 390, height: 844 });
      await settle(page);
      const remainingMobile = await auditPage(page);
      assert.equal(
        remainingMobile.overflow,
        0,
        `remaining steps have no horizontal overflow at 390px (${remainingMobile.overflowingElements.join(", ")})`,
      );

      assert.deepEqual(errors, []);
      assert.deepEqual(failedRequests, []);
    } finally {
      await context.close();
    }
  }

  {
    const completeFlow = {
      version: 2,
      at: "finish",
      checked: [
        "ai-app-ready",
        "github-account",
        "github-mobile-ready",
        "cloudflare-account",
        "neon-account",
        "builder-ready",
        "instant-build-ready",
      ],
      choices: { aiApp: "claude", builder: "v0" },
      history: [],
    };
    const { context, page, errors, failedRequests } = await openPage(browser, {
      width: 1280,
      height: 800,
      captureClipboard: true,
      reducedMotion: "no-preference",
      storage: { "starter-pack-flow": JSON.stringify(completeFlow) },
    });
    try {
      await page.goto(`${server.url}/start/finish`, { waitUntil: "networkidle" });
      await page.locator("h1", { hasText: "You finished Phase 1" }).waitFor();
      // Graduation confetti: drawn on the page's own canvas, which never takes a click.
      const confetti = page.locator("canvas.grad-confetti");
      assert.equal(await confetti.count(), 1);
      assert.equal(await confetti.getAttribute("aria-hidden"), "true");
      assert.equal(await confetti.evaluate((el) => getComputedStyle(el).pointerEvents), "none");
      await page.waitForFunction(() => {
        const canvas = document.querySelector("canvas.grad-confetti");
        // canvas-confetti sizes its canvas to the window once it starts drawing.
        return canvas instanceof HTMLCanvasElement && canvas.width === window.innerWidth;
      });
      const download = page.locator('a[download="starter-progress.json"]');
      await download.waitFor();
      const payload = await download.evaluate((el) => {
        const href = el.getAttribute("href") ?? "";
        const prefix = "data:application/json;charset=utf-8,";
        return {
          download: el.getAttribute("download"),
          text: decodeURIComponent(href.slice(prefix.length)),
        };
      });
      assert.equal(payload.download, "starter-progress.json");
      const parsed = JSON.parse(payload.text);
      assert.equal(parsed.schema_version, 1);
      assert.deepEqual(Object.keys(parsed).slice(0, 3), ["about", "summary", "for_agents"]);
      assert.match(parsed.about, /Help me start Phase 2/);
      assert.match(parsed.for_agents, /Help me begin Phase 2/);
      assert.equal(parsed.phase.current, "phase-1");
      assert.equal(parsed.phase.status, "completed");
      assert.equal(parsed.choices.ai_app, "claude");
      assert.equal(parsed.choices.builder, "v0");
      assert.equal(parsed.steps["primary-ai-phone-app"].status, "completed");
      assert.equal(parsed.steps["core-accounts"].status, "completed");
      assert.equal(parsed.steps["github-mobile"].status, "completed");
      assert.equal(parsed.steps["instant-build"].status, "completed");
      assert.equal(
        parsed.steps["phase-1-deployment-extra-credit"].status,
        "not_started",
      );
      assert.equal(await page.locator(".primary-action").count(), 1);
      const primary = page.locator(".primary-action");
      assert.match((await primary.textContent()) ?? "", /Start Phase 2/);
      assert.equal(
        await primary.getAttribute("href"),
        "/phases/2#complete-computer-setup",
      );
      assert.equal(await page.locator(".finish-prompt").count(), 0);
      // A different agent than the AI app's goes into the file.
      assert.equal(await page.getByLabel("Claude Code").isChecked(), true);
      await page.getByLabel("Codex").check();
      await page.locator(".grad-steps", { hasText: "open Codex and give it the file" }).waitFor();
      const rewritten = await download.evaluate((el) => {
        const href = el.getAttribute("href") ?? "";
        return JSON.parse(decodeURIComponent(href.slice("data:application/json;charset=utf-8,".length)));
      });
      assert.equal(rewritten.choices.phase_2_agent, "codex");
      assert.match(rewritten.about, /open Codex on your computer/);
      assert.match(await page.locator(".grad-list").innerText(), /Claude/);
      await page.locator(".grad-file summary").click();
      assert.match(await page.locator(".grad-file pre").innerText(), /"for_agents"/);
      await page.locator("button.secondary-action").click();
      await page
        .locator("button.secondary-action", { hasText: "Progress copied" })
        .waitFor();
      // The copy carries the agent picked on the page, as the download does.
      const copied = await copiedText(page);
      assert.equal(copied.length, 1);
      assert.equal(JSON.parse(copied[0]).choices.phase_2_agent, "codex");
      await settle(page);
      const desktopAudit = await auditPage(page);
      assert.equal(
        desktopAudit.overflow,
        0,
        `finish handoff has no horizontal overflow at 1280px (${desktopAudit.overflowingElements.join(", ")})`,
      );
      await page.setViewportSize({ width: 390, height: 844 });
      await settle(page);
      const mobileAudit = await auditPage(page);
      assert.equal(
        mobileAudit.overflow,
        0,
        `finish handoff has no horizontal overflow at 390px (${mobileAudit.overflowingElements.join(", ")})`,
      );
      assert.deepEqual(errors, []);
      assert.deepEqual(failedRequests, []);
    } finally {
      await context.close();
    }
  }

  // Motion audit (forward & back) + focus on heading + reduced-motion check
  {
    const { context, page, errors, failedRequests } = await openPage(browser, {
      width: 1280,
      height: 800,
      reducedMotion: "no-preference",
    });
    try {
      await installMotionRecorder(page);
      await page.goto(`${server.url}/start/ai-app`, { waitUntil: "networkidle" });
      const cssAudit = await auditCss(page);
      assert.deepEqual(
        cssAudit.violations,
        [],
        `CSS motion violations: ${cssAudit.violations.join("; ")}`,
      );

      const report = await runMotionSteps(page, [
        {
          label: "continue-to-github",
          run: async (p) => {
            await p.click("button.primary-action");
            await p.waitForURL(`${server.url}/start/github`);
            await p.locator("h1", { hasText: "GitHub" }).waitFor();
            await p.waitForTimeout(260);
          },
        },
        {
          label: "back-to-ai-app",
          run: async (p) => {
            await p.click("a.step-back");
            await p.waitForURL(`${server.url}/start/ai-app`);
            await p.locator("h1", { hasText: "Your AI subscriptions" }).waitFor();
            await p.waitForTimeout(260);
          },
        },
      ]);
      assert.deepEqual(
        report.violations,
        [],
        `Runtime motion violations: ${report.violations.join("; ")}`,
      );

      await page.click("button.primary-action");
      await page.waitForURL(`${server.url}/start/github`);
      await page.locator("h1", { hasText: "GitHub" }).waitFor();
      const activeTag = await page.evaluate(() => ({
        tag: document.activeElement?.tagName,
        text: document.activeElement?.textContent?.trim(),
      }));
      assert.equal(activeTag.tag, "H1");
      assert.equal(activeTag.text, "GitHub");

      assert.deepEqual(errors, []);
      assert.deepEqual(failedRequests, []);
    } finally {
      await context.close();
    }
  }

  {
    const { context, page, errors, failedRequests } = await openPage(browser, {
      width: 1280,
      height: 800,
      reducedMotion: "reduce",
    });
    try {
      await installMotionRecorder(page);
      await page.goto(`${server.url}/start/ai-app`, { waitUntil: "networkidle" });
      await drainMotion(page);
      await page.click("button.primary-action");
      await page.waitForURL(`${server.url}/start/github`);
      await page.locator("h1", { hasText: "GitHub" }).waitFor();
      await page.waitForTimeout(100);
      const records = await drainMotion(page);
      const transformAnimations = records.filter((r) =>
        r.properties.includes("transform"),
      );
      assert.deepEqual(
        transformAnimations,
        [],
        `Expected no transform animations under reduced motion, got: ${JSON.stringify(transformAnimations)}`,
      );
      assert.deepEqual(errors, []);
      assert.deepEqual(failedRequests, []);
    } finally {
      await context.close();
    }
  }
  // Reduced motion: graduation draws no confetti, and the confetti code is never loaded.
  {
    const done = {
      version: 2,
      at: "finish",
      checked: [
        "ai-app-ready",
        "github-account",
        "github-mobile-ready",
        "cloudflare-account",
        "neon-account",
        "builder-ready",
        "instant-build-ready",
      ],
      choices: { aiApp: "claude" },
      history: [],
    };
    const { context, page, errors, failedRequests } = await openPage(browser, {
      width: 1280,
      height: 800,
      reducedMotion: "reduce",
      storage: { "starter-pack-flow": JSON.stringify(done) },
    });
    try {
      const scripts = [];
      page.on("request", (request) => {
        if (request.resourceType() === "script") scripts.push(request.url());
      });
      await page.goto(`${server.url}/start/finish`, { waitUntil: "networkidle" });
      await page.locator("h1", { hasText: "You finished Phase 1" }).waitFor();
      await page.waitForTimeout(600);
      const size = await page.locator("canvas.grad-confetti").evaluate((el) => el.width);
      assert.notEqual(size, 1280, "no confetti drawn under reduced motion");
      assert.equal(scripts.some((url) => /confetti/i.test(url)), false, scripts.join(", "));
      assert.deepEqual(errors, []);
      assert.deepEqual(failedRequests, []);
    } finally {
      await context.close();
    }
  }
  console.log("step-page-browser smoke passed at 390x844 and 1280x800");
} finally {
  await browser.close();
  await server.close();
}
