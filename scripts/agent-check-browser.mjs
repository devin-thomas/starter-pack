import assert from "node:assert/strict";
import { auditPage, launchBrowser, openPage, serveFolder } from "@uppercut-labs/browser-qa-harness";

const server = await serveFolder("dist", {
  requireIndex: true,
  cleanUrls: true,
});
const { browser } = await launchBrowser();
const checkName = "GitHub Mobile is installed and opens my profile";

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
    const body = [
      "event: progress",
      'data: {"type":"progress","check":"github-mobile-ready","done":true}',
      "",
      "event: content_block_delta",
      'data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"GitHub Mobile is installed and opens my profile marked done."}}',
      "",
      "event: message_stop",
      'data: {"type":"message_stop"}',
      "",
    ].join("\n");
    return new Response(body, {
      status: 200,
      headers: { "content-type": "text/event-stream" },
    });
  };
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

async function openComposer(page) {
  const opener = page.locator("button.step-ask-open");
  if (await opener.isVisible()) await opener.click();
  await page.locator("textarea[aria-label='Ask about this step']").waitFor();
}

async function exercise(width, height) {
  const { context, page, errors, failedRequests } = await openGithub(width, height);
  try {
    const box = page.locator("input[name='github-mobile-ready']");
    await box.waitFor();
    assert.equal(await box.isChecked(), false);
    await openComposer(page);
    await page.locator("textarea[aria-label='Ask about this step']").fill("I already have GitHub Mobile");
    await page.locator("button.step-ask-send").click();
    await page.waitForFunction(
      () => document.querySelector("input[name='github-mobile-ready']")?.checked === true,
    );
    await page.getByRole("button", { name: "Close conversation" }).click();
    const line = page.locator(".step-agent-change");
    await line.waitFor();
    const text = (await line.innerText()).replace(/\s+/g, " ");
    assert.match(text, new RegExp(checkName));
    assert.match(text, /marked done/);
    assert.match(text, /Undo/);
    const audit = await auditPage(page);
    assert.equal(
      audit.overflow,
      0,
      `overflow at ${width}: ${audit.overflowingElements.join(", ")}`,
    );
    await page.reload({ waitUntil: "networkidle" });
    await page.locator(".step-agent-change").waitFor();
    assert.equal(await page.locator("input[name='github-mobile-ready']").isChecked(), true);
    await page.getByRole("button", { name: "Undo" }).click();
    await page.waitForFunction(
      () => document.querySelector("input[name='github-mobile-ready']")?.checked === false,
    );
    assert.equal(await page.locator(".step-agent-change").count(), 0);
    assert.equal(await page.locator("input[name='github-account']").isChecked(), false);
    await page.reload({ waitUntil: "networkidle" });
    await page.locator("input[name='github-mobile-ready']").waitFor();
    assert.equal(await page.locator("input[name='github-mobile-ready']").isChecked(), false);
    assert.equal(await page.locator(".step-agent-change").count(), 0);
    assert.deepEqual(errors, []);
    assert.deepEqual(failedRequests, []);
    console.log(
      JSON.stringify(
        {
          width,
          height,
          line: text,
          overflow: audit.overflow,
          undone: true,
          persisted: true,
        },
        null,
        2,
      ),
    );
  } finally {
    await context.close();
  }
}

try {
  await exercise(1280, 800);
  await exercise(390, 844);
  console.log("agent-check-browser passed at 1280x800 and 390x844");
} finally {
  await browser.close();
  await server.close();
}
