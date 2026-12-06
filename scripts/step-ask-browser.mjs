import assert from "node:assert/strict";
import { auditPage, launchBrowser, openPage, serveFolder } from "@uppercut-labs/browser-qa-harness";

const server = await serveFolder("dist", {
  requireIndex: true,
  cleanUrls: true,
});
const { browser } = await launchBrowser();

function installAskStub() {
  const realFetch = window.fetch.bind(window);
  window.__askRequests = [];
  window.__askMode = "stream";
  window.__askAborted = false;
  window.fetch = async (input, init) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof Request
          ? input.url
          : String(input);
    if (!url.includes("/api/chat")) return realFetch(input, init);
    const raw = init && typeof init.body === "string" ? init.body : "";
    window.__askRequests.push(raw ? JSON.parse(raw) : null);
    if (window.__askMode === "fail") {
      return new Response(
        JSON.stringify({
          ok: false,
          error: "The guide is temporarily unavailable.",
        }),
        { status: 503, headers: { "content-type": "application/json" } },
      );
    }
    const encoder = new TextEncoder();
    let controller;
    const stream = new ReadableStream({
      start(next) {
        controller = next;
      },
    });
    window.__askEnqueue = (text) => controller.enqueue(encoder.encode(text));
    init?.signal?.addEventListener("abort", () => {
      window.__askAborted = true;
      try {
        controller.error(new DOMException("Aborted", "AbortError"));
      } catch {
        // The stream may already be closed.
      }
    });
    return new Response(stream, {
      status: 200,
      headers: { "content-type": "text/event-stream" },
    });
  };
}

async function openComposer(page) {
  const opener = page.locator("button.step-ask-open");
  if (await opener.isVisible()) await opener.click();
  await page.locator("textarea[aria-label='Ask about this step']").waitFor();
}

async function openStep(width, height, path) {
  const opened = await openPage(browser, { width, height });
  await opened.page.addInitScript(installAskStub);
  const response = await opened.page.goto(`${server.url}${path}`, {
    waitUntil: "networkidle",
  });
  assert.equal(response?.status(), 200);
  return opened;
}

try {
  {
    const { context, page, errors, failedRequests } = await openStep(390, 844, "/start/ai-app");
    try {
      const audit = await auditPage(page);
      assert.equal(audit.overflow, 0, `overflow at 390: ${audit.overflowingElements.join(", ")}`);
      assert.equal(await page.locator(".step-ask").getAttribute("data-composer"), "closed");
      await openComposer(page);
      assert.equal(await page.locator(".step-ask-pill").innerText(), "Your AI subscriptions");
      const field = page.locator("textarea[aria-label='Ask about this step']");
      assert.equal(await field.isEnabled(), true);
      await field.fill("Which app should I pick?");
      assert.equal(await field.inputValue(), "Which app should I pick?");
      // On a phone the conversation, composer included, is one full-screen dialog.
      const dialog = page.getByRole("dialog", { name: /Starter Bot/ });
      assert.equal(await dialog.count(), 1);
      assert.equal(
        await page.evaluate(() =>
          document.querySelector("[role='dialog']")?.contains(
            document.querySelector("textarea[aria-label='Ask about this step']"),
          ),
        ),
        true,
      );
      assert.equal(await page.getByRole("button", { name: "Sign in" }).count(), 0);
      const after = await auditPage(page);
      assert.equal(after.overflow, 0, `overflow after typing at 390: ${after.overflowingElements.join(", ")}`);
      assert.deepEqual(errors, []);
      assert.deepEqual(failedRequests, []);
      console.log("step-ask 390: the dialog holds the composer, the pill names the step, no overflow");
    } finally {
      await context.close();
    }
  }

  {
    const { context, page, errors, failedRequests } = await openStep(1280, 800, "/start/github");
    try {
      const audit = await auditPage(page);
      assert.equal(audit.overflow, 0, `overflow at 1280: ${audit.overflowingElements.join(", ")}`);
      await openComposer(page);
      assert.equal(await page.locator(".step-ask-pill").innerText(), "GitHub");
      assert.deepEqual(
        await page.locator("button.primary-action").allInnerTexts(),
        ["Continue"],
      );
      const field = page.locator("textarea[aria-label='Ask about this step']");
      assert.equal(await field.isEnabled(), true);
      await field.fill("Where do I install GitHub Mobile?");

      const timing = await page.evaluate(async () => {
        const button = document.querySelector("button.step-ask-send");
        const start = performance.now();
        button.click();
        let stopMs = null;
        let workingMs = null;
        while (performance.now() - start < 1000) {
          const now = performance.now() - start;
          if (stopMs === null && (button.textContent ?? "").includes("Stop")) stopMs = now;
          const line = document.querySelector(".step-ask-working")?.textContent ?? "";
          if (workingMs === null && line.includes("Reading this step and your progress…")) workingMs = now;
          if (stopMs !== null && workingMs !== null) break;
          await new Promise((resolve) => requestAnimationFrame(resolve));
        }
        return {
          stopMs,
          workingMs,
          label: button.textContent,
          line: document.querySelector(".step-ask-working")?.textContent ?? "",
        };
      });
      assert.equal(timing.label?.includes("Stop"), true, JSON.stringify(timing));
      assert.ok(timing.stopMs !== null && timing.stopMs < 100, `Stop took ${timing.stopMs}ms`);
      assert.ok(
        timing.workingMs !== null && timing.workingMs < 1000,
        `working line took ${timing.workingMs}ms`,
      );
      assert.equal(timing.line, "Reading this step and your progress…");

      await page.evaluate(() => {
        window.__askEnqueue(
          'event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"Install GitHub Mobile."}}\n\n',
        );
      });
      await page.locator(".step-ask-answer").filter({ hasText: "Install GitHub Mobile." }).waitFor();
      await page.locator("button.step-ask-send").click();
      await page.locator("button.step-ask-send", { hasText: "Send" }).waitFor();
      await page.evaluate(() => {
        try {
          window.__askEnqueue(
            'event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":" SHOULD NOT APPEAR"}}\n\n',
          );
        } catch {
          // Stop aborted the stub stream.
        }
      });
      await page.waitForTimeout(150);
      const answer = await page.locator(".step-ask-answer").innerText();
      assert.equal(answer, "Install GitHub Mobile.");
      assert.equal(answer.includes("SHOULD NOT APPEAR"), false);

      const sent = await page.evaluate(() => window.__askRequests);
      assert.equal(sent.length, 1);
      assert.equal(sent[0].step, "github");
      assert.equal(sent[0].messages[0].content, "Where do I install GitHub Mobile?");
      assert.equal(typeof sent[0].progress, "string");

      // "Wait, what?" sits under the latest answer and asks for it again, simpler.
      const waitWhat = page.getByRole("button", { name: "Wait, what?" });
      assert.equal(await waitWhat.count(), 1);
      await waitWhat.click();
      await page.waitForFunction(() => window.__askRequests.length === 2);
      const rephrased = await page.evaluate(() => window.__askRequests[1]);
      assert.equal(
        rephrased.messages.at(-1).content,
        "Wait, what? I don't understand that. Explain it again more simply.",
      );
      assert.equal(
        rephrased.messages[0].content,
        "Where do I install GitHub Mobile?",
      );
      await page.locator("button.step-ask-send", { hasText: "Stop" }).click();

      await page.reload({ waitUntil: "networkidle" });
      await page.evaluate(() => {
        window.__askMode = "fail";
      });
      await openComposer(page);
      await page.locator("textarea[aria-label='Ask about this step']").fill("What if the install fails?");
      await page.locator("button.step-ask-send").click();
      const error = page.locator(".step-ask-error");
      await error.waitFor();
      const errorText = await error.innerText();
      assert.match(errorText, /The guide is temporarily unavailable/);
      assert.match(errorText, /Try again/);
      assert.equal(await page.locator(".toast, [data-toast], [role='alert']").count(), 0);
      await page.getByRole("button", { name: "Try again" }).click();
      await page.waitForFunction(() => window.__askRequests.length >= 2);
      const failed = await page.evaluate(() => window.__askRequests);
      assert.equal(failed[0].step, "github");
      assert.equal(failed[1].step, "github");
      assert.equal(await page.locator(".toast, [data-toast], [role='alert']").count(), 0);
      assert.deepEqual(errors, []);
      assert.deepEqual(failedRequests, []);
      console.log(
        JSON.stringify(
          {
            stopMs: timing.stopMs,
            workingMs: timing.workingMs,
            workingLine: timing.line,
            partialKept: answer,
            failure: errorText.replace(/\s+/g, " "),
            toasts: 0,
            step: sent[0].step,
          },
          null,
          2,
        ),
      );
      console.log("step-ask-browser passed at 390x844 and 1280x800");
    } finally {
      await context.close();
    }
  }

  {
    const { context, page, errors, failedRequests } = await openStep(
      390,
      844,
      "/start/neon",
    );
    try {
      await openComposer(page);
      const field = page.locator("textarea[aria-label='Ask about this step']");
      const suggestions = page.locator("button.step-ask-suggestion");
      await suggestions.first().waitFor();
      const before = await auditPage(page);
      assert.equal(
        before.overflow,
        0,
        `overflow with suggestions at 390: ${before.overflowingElements.join(", ")}`,
      );
      const offered = await suggestions.count();
      assert.ok(offered >= 1 && offered <= 3, `neon suggestions: ${offered}`);
      const draft = "I already have a Neon account";
      await field.fill(draft);
      assert.equal(await suggestions.count(), 0);
      await page.waitForFunction((text) => {
        const raw = localStorage.getItem("starter-pack-ask-drafts");
        return Boolean(raw && raw.includes(text));
      }, draft);
      await page.reload({ waitUntil: "networkidle" });
      await page.locator(".step-ask-draft-mark", { hasText: "Draft saved" }).waitFor();
      await openComposer(page);
      await page.waitForFunction((text) => {
        const node = document.querySelector(
          "textarea[aria-label='Ask about this step']",
        );
        return node instanceof HTMLTextAreaElement && node.value === text;
      }, draft);
      assert.equal(await field.inputValue(), draft);
      assert.equal(await page.locator("button.step-ask-suggestion").count(), 0);
      await page.keyboard.press("Escape");
      await page.locator("[role='dialog']").waitFor({ state: "hidden" });

      await page.getByRole("link", { name: "Back", exact: true }).click();
      await page.locator(".step-ask[data-step='cloudflare']").waitFor();
      await openComposer(page);
      assert.equal(
        await page.locator("textarea[aria-label='Ask about this step']").inputValue(),
        "",
      );
      assert.ok((await page.locator("button.step-ask-suggestion").count()) >= 1);
      await page.keyboard.press("Escape");
      await page.locator("[role='dialog']").waitFor({ state: "hidden" });
      await page.getByRole("button", { name: "Continue", exact: true }).click();
      await page.locator(".step-ask[data-step='neon']").waitFor();
      await openComposer(page);
      await page.waitForFunction((text) => {
        const node = document.querySelector(
          "textarea[aria-label='Ask about this step']",
        );
        return node instanceof HTMLTextAreaElement && node.value === text;
      }, draft);
      assert.equal(await field.inputValue(), draft);

      await page.locator("button.step-ask-send").click();
      await page.waitForFunction(
        (text) =>
          window.__askRequests.some(
            (body) => body && body.messages && body.messages[0].content === text,
          ),
        draft,
      );
      await page
        .locator(".step-ask-question")
        .filter({ hasText: draft })
        .waitFor();
      assert.equal(await field.inputValue(), "");
      const sentDraft = await page.evaluate(() => window.__askRequests);
      assert.equal(sentDraft[0].step, "neon");
      assert.equal(sentDraft[0].messages[0].content, draft);

      await page.reload({ waitUntil: "networkidle" });
      await openComposer(page);
      await page.locator("button.step-ask-suggestion").first().waitFor();
      assert.equal(await field.inputValue(), "");
      const question = (
        await page.locator("button.step-ask-suggestion").first().innerText()
      ).trim();
      await page.locator("button.step-ask-suggestion").first().click();
      await page.waitForFunction(
        (text) =>
          window.__askRequests.some(
            (body) => body && body.messages && body.messages[0].content === text,
          ),
        question,
      );
      await page.locator(".step-ask-question").filter({ hasText: question }).waitFor();
      const tapped = await page.evaluate(() => window.__askRequests);
      assert.equal(tapped.length, 1);
      assert.equal(tapped[0].step, "neon");
      assert.equal(tapped[0].messages[0].content, question);
      assert.equal(await field.inputValue(), "");

      await page.setViewportSize({ width: 1280, height: 800 });
      // The open conversation moves from the dialog into the panel beside the step.
      await page.locator(".step-ask-panel").waitFor();
      const wide = await auditPage(page);
      assert.equal(
        wide.overflow,
        0,
        `overflow after a suggestion at 1280: ${wide.overflowingElements.join(", ")}`,
      );
      assert.deepEqual(errors, []);
      assert.deepEqual(failedRequests, []);
      console.log(
        JSON.stringify(
          {
            draftRestoredAfterReload: draft,
            draftRestoredAfterReturn: draft,
            clearedOnSend: true,
            suggestionSent: question,
            suggestionCount: offered,
            overflow390: before.overflow,
            overflow1280: wide.overflow,
          },
          null,
          2,
        ),
      );
      console.log("draft and suggestions passed at 390x844 and 1280x800");
    } finally {
      await context.close();
    }
  }

  {
    const { context, page, errors, failedRequests } = await openStep(
      1280,
      800,
      "/start/github",
    );
    try {
      await openComposer(page);
      const question = "What about /phases/1#prepare-your-apps-and-accounts?";
      await page.locator("textarea[aria-label='Ask about this step']").fill(question);
      await page.locator("button.step-ask-send").click();
      await page.waitForFunction(() => typeof window.__askEnqueue === "function");
      const partial =
        "Details are in [the Prepare your apps and accounts section](/phases/1";
      await page.evaluate((text) => {
        window.__askEnqueue(
          `event: content_block_delta\ndata: ${JSON.stringify({
            type: "content_block_delta",
            index: 0,
            delta: { type: "text_delta", text },
          })}\n\n`,
        );
      }, partial);
      const answer = page.locator(".step-ask-panel .step-ask-answer");
      await answer.filter({ hasText: partial }).waitFor();
      assert.equal(await answer.locator("a").count(), 0);
      const asked = page.locator(".step-ask-question");
      assert.equal(await asked.locator("a").count(), 0);
      assert.match(await asked.innerText(), /\/phases\/1#prepare-your-apps-and-accounts/);

      const rest =
        "#prepare-your-apps-and-accounts). Guide section: /phases/1#prepare-your-apps-and-accounts. Also [docs](https://starter.uppercut-labs.com/phases/1) and [no](javascript:alert(1)).";
      await page.evaluate((text) => {
        window.__askEnqueue(
          `event: content_block_delta\ndata: ${JSON.stringify({
            type: "content_block_delta",
            index: 0,
            delta: { type: "text_delta", text },
          })}\n\n`,
        );
      }, rest);
      const guideLink = answer.locator(
        "a[href='/phases/1#prepare-your-apps-and-accounts']",
      );
      await guideLink.first().waitFor();
      assert.equal(await guideLink.count(), 2);
      const named = guideLink.first();
      assert.equal(
        await named.innerText(),
        "the Prepare your apps and accounts section",
      );
      assert.equal(await named.getAttribute("target"), null);
      assert.equal(await named.getAttribute("rel"), null);
      assert.equal(
        await guideLink.nth(1).innerText(),
        "/phases/1#prepare-your-apps-and-accounts",
      );
      const external = answer.locator(
        "a[href='https://starter.uppercut-labs.com/phases/1']",
      );
      assert.equal(await external.getAttribute("target"), "_blank");
      assert.equal(await external.getAttribute("rel"), "noopener noreferrer");
      const markup = await answer.innerHTML();
      assert.equal(markup.includes('href="javascript:'), false);
      assert.match(markup, /\[no\]\(javascript:alert\(1\)\)/);
      const wide = await auditPage(page);
      assert.equal(
        wide.overflow,
        0,
        `overflow with links at 1280: ${wide.overflowingElements.join(", ")}`,
      );

      await page.setViewportSize({ width: 390, height: 844 });
      await page.locator(".step-ask-dialog .step-ask-answer a").first().waitFor();
      const dialogAnswer = page.locator(".step-ask-dialog .step-ask-answer");
      assert.equal(
        await dialogAnswer
          .locator("a[href='/phases/1#prepare-your-apps-and-accounts']")
          .count(),
        2,
      );
      const narrow = await auditPage(page);
      assert.equal(
        narrow.overflow,
        0,
        `overflow with links at 390: ${narrow.overflowingElements.join(", ")}`,
      );

      await page.setViewportSize({ width: 1280, height: 800 });
      await page.locator(".step-ask-panel .step-ask-answer a").first().waitFor();
      await answer
        .locator("a[href='/phases/1#prepare-your-apps-and-accounts']")
        .first()
        .click();
      await page.waitForURL(/\/phases\/1/);
      const landed = new URL(page.url());
      assert.equal(landed.pathname, "/phases/1");
      assert.equal(landed.hash, "#prepare-your-apps-and-accounts");
      assert.deepEqual(errors, []);
      assert.deepEqual(failedRequests, []);
      console.log(
        JSON.stringify(
          {
            partialStayedText: true,
            sameSiteLinks: 2,
            externalRel: "noopener noreferrer",
            rejectedSchemeStayedText: true,
            questionStayedText: true,
            overflow1280: wide.overflow,
            overflow390: narrow.overflow,
            navigatedTo: `${landed.pathname}${landed.hash}`,
          },
          null,
          2,
        ),
      );
      console.log("reply links passed at 1280x800 and 390x844");
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
