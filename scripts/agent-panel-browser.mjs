import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { auditPage, launchBrowser, openPage, serveFolder } from "@uppercut-labs/browser-qa-harness";

const server = await serveFolder("dist", {
  requireIndex: true,
  cleanUrls: true,
});
const { browser } = await launchBrowser();
const shots = "/tmp/agent-panel-layout";
await mkdir(shots, { recursive: true });

function installAskStub() {
  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof Request
          ? input.url
          : String(input);
    if (!url.includes("/api/chat")) return realFetch(input, init);
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            'event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"GitHub Mobile is the phone app."}}\n\n',
          ),
        );
      },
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

async function openGithub(width, height) {
  const opened = await openPage(browser, { width, height });
  await opened.page.addInitScript(installAskStub);
  const response = await opened.page.goto(`${server.url}/start/github`, {
    waitUntil: "networkidle",
  });
  assert.equal(response?.status(), 200);
  return opened;
}

async function focusInsideDialog(page) {
  return page.evaluate(() => {
    const dialog = document.querySelector("[role='dialog']");
    return Boolean(dialog && dialog.contains(document.activeElement));
  });
}

try {
  const evidence = {};

  {
    const { context, page, errors, failedRequests } = await openGithub(1280, 800);
    try {
      await page.locator(".step-ask[data-layout='panel']").waitFor();
      const before = await auditPage(page);
      assert.equal(before.overflow, 0, `overflow before open at 1280: ${before.overflowingElements.join(", ")}`);
      assert.equal(await page.locator("[role='dialog']").count(), 0);

      await openComposer(page);
      await page.locator("textarea[aria-label='Ask about this step']").fill("Where is GitHub Mobile?");
      await page.locator("button.step-ask-send").click();
      const panel = page.locator(".step-ask-panel");
      await panel.waitFor();
      await page.locator(".step-ask-answer", { hasText: "GitHub Mobile is the phone app." }).waitFor();

      const measured = await page.evaluate(() => {
        const node = document.querySelector(".step-ask-panel");
        const rect = node.getBoundingClientRect();
        const check = document.querySelector("fieldset.guided-checks input[type='checkbox']");
        const checkRect = check.getBoundingClientRect();
        return {
          panelWidth: rect.width,
          viewport: window.innerWidth,
          ratio: rect.width / window.innerWidth,
          panelLeft: rect.left,
          checkRight: checkRect.right,
          parentId: node.parentElement?.id ?? "",
          ariaModal: node.getAttribute("aria-modal"),
          role: node.getAttribute("role"),
        };
      });
      assert.ok(
        measured.ratio >= 0.25 && measured.ratio <= 0.35,
        `panel should be 25 to 35% of the width, got ${measured.ratio} (${JSON.stringify(measured)})`,
      );
      assert.equal(measured.parentId, "main");
      assert.ok(
        measured.panelLeft >= measured.checkRight - 1,
        `panel should sit to the right of the checkbox (${JSON.stringify(measured)})`,
      );
      assert.equal(measured.ariaModal, null);
      assert.notEqual(measured.role, "dialog");
      assert.equal(await page.locator("[role='dialog']").count(), 0);

      const checkbox = page.locator("fieldset.guided-checks input[type='checkbox']").first();
      assert.equal(await checkbox.isChecked(), false);
      await checkbox.check();
      assert.equal(await checkbox.isChecked(), true);
      assert.equal(await panel.count(), 1);
      await checkbox.uncheck();
      assert.equal(await checkbox.isChecked(), false);
      assert.equal(await panel.count(), 1);

      const after = await auditPage(page);
      assert.equal(after.overflow, 0, `overflow with panel at 1280: ${after.overflowingElements.join(", ")}`);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: `${shots}/desktop-1280.png` });

      await page.keyboard.press("Escape");
      await panel.waitFor({ state: "detached" });
      await page.waitForFunction(
        () => document.activeElement?.textContent?.trim() === "Show conversation",
      );
      assert.deepEqual(errors, []);
      assert.deepEqual(failedRequests, []);
      evidence.desktop = {
        viewport: measured.viewport,
        panelWidth: Math.round(measured.panelWidth),
        ratio: Number(measured.ratio.toFixed(4)),
        checkboxToggledWhileOpen: true,
        overflow: after.overflow,
        escapeReturnsToButton: true,
      };
      console.log(`desktop 1280: panel ${evidence.desktop.panelWidth}px (${evidence.desktop.ratio} of the viewport), checkbox toggled, no overflow`);
    } finally {
      await context.close();
    }
  }

  {
    const { context, page, errors, failedRequests } = await openGithub(390, 844);
    try {
      await page.locator(".step-ask[data-layout='dialog']").waitFor();
      const before = await auditPage(page);
      assert.equal(before.overflow, 0, `overflow before open at 390: ${before.overflowingElements.join(", ")}`);
      assert.equal(await page.locator("[role='dialog']").count(), 0);
      assert.equal(await page.locator(".step-ask-panel").count(), 0);

      await openComposer(page);
      const field = page.locator("textarea[aria-label='Ask about this step']");
      await field.fill("Where is GitHub Mobile?");
      await page.locator("button.step-ask-send").click();
      const dialog = page.getByRole("dialog", { name: /Starter Bot/ });
      await dialog.waitFor();
      await page.waitForFunction(() => {
        const node = document.querySelector("[role='dialog']");
        return Boolean(node && node.contains(document.activeElement));
      });
      const box = await page.locator(".step-ask-dialog").boundingBox();
      assert.ok(box, "dialog should have a box");
      assert.ok(box.width >= 370, `dialog width ${box.width} should cover a 390px screen`);
      assert.ok(box.height >= 800, `dialog height ${box.height} should cover an 844px screen`);
      assert.equal(
        await page.evaluate(() => {
          const node = document.querySelector("[role='dialog']");
          const composer = document.querySelector("textarea[aria-label='Ask about this step']");
          return Boolean(node && composer && node.contains(composer));
        }),
        true,
      );

      for (let i = 0; i < 8; i += 1) await page.keyboard.press("Tab");
      assert.equal(await focusInsideDialog(page), true, "Tab left the dialog");
      for (let i = 0; i < 8; i += 1) await page.keyboard.press("Shift+Tab");
      assert.equal(await focusInsideDialog(page), true, "Shift+Tab left the dialog");

      const openAudit = await auditPage(page);
      assert.equal(openAudit.overflow, 0, `overflow with dialog at 390: ${openAudit.overflowingElements.join(", ")}`);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: `${shots}/phone-390.png` });

      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      await page.waitForFunction(
        () => document.activeElement?.textContent?.trim() === "Show conversation",
      );

      await page.getByRole("button", { name: "Show conversation" }).click();
      await dialog.waitFor();
      await page.waitForFunction(() => {
        const node = document.querySelector("[role='dialog']");
        return Boolean(node && node.contains(document.activeElement));
      });
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      await page.waitForFunction(
        () => document.activeElement?.textContent?.trim() === "Show conversation",
      );

      const after = await auditPage(page);
      assert.equal(after.overflow, 0, `overflow after close at 390: ${after.overflowingElements.join(", ")}`);
      assert.deepEqual(errors, []);
      assert.deepEqual(failedRequests, []);
      evidence.phone = {
        name: "Starter Bot",
        width: Math.round(box.width),
        height: Math.round(box.height),
        focusTrapped: true,
        escapeReturnsToButton: true,
        overflow: openAudit.overflow,
      };
      console.log(
        `phone 390: dialog "${evidence.phone.name}" ${evidence.phone.width}x${evidence.phone.height}, focus trapped, Escape returns to the button, no overflow`,
      );
    } finally {
      await context.close();
    }
  }

  console.log(JSON.stringify(evidence, null, 2));
  console.log("agent-panel-browser passed at 1280x800 and 390x844");
} finally {
  await browser.close();
  await server.close();
}
