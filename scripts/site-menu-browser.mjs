// Interaction checks for the header menu and the theme pick: keys, focus,
// dismissal, persistence and fit, at desktop and phone width.
import assert from "node:assert/strict";
import { auditPage, launchBrowser, openPage, serveFolder, settle } from "@uppercut-labs/browser-qa-harness";

const server = await serveFolder("dist", { requireIndex: true, cleanUrls: true });
const { browser } = await launchBrowser();
const evidence = [];

// Radix moves focus on the next frame; read it after two frames.
async function press(page, key) {
  await page.keyboard.press(key);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
}

async function activeName(page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    return el ? `${el.tagName.toLowerCase()}:${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40)}` : "none";
  });
}

try {
  // ---- Menu at desktop width -------------------------------------------------
  {
    const { context, page, errors } = await openPage(browser, { width: 1280, height: 800 });
    await page.goto(`${server.url}/`, { waitUntil: "networkidle" });
    const trigger = page.locator("button.site-menu-trigger");
    assert.equal(await trigger.getAttribute("aria-expanded"), "false", "menu starts closed");
    await trigger.click();
    const menu = page.getByRole("menu");
    await menu.waitFor();
    await settle(page);
    assert.equal(await trigger.getAttribute("aria-expanded"), "true", "trigger reports open");
    const items = await page.getByRole("menuitem").allTextContents();
    assert.deepEqual(
      items.map((text) => text.trim()),
      ["Guide", "Skills", "Style guides", "Recommendations", "Agent resources", "About", "Share feedback", "Download prompt (.txt)"],
      "menu lists every site destination",
    );
    // Arrow keys move through items; Home and End jump.
    await press(page, "ArrowDown");
    const first = await activeName(page);
    await press(page, "ArrowDown");
    const second = await activeName(page);
    assert.notEqual(first, second, "ArrowDown moves the active item");
    await press(page, "End");
    assert.match(await activeName(page), /Download prompt/, "End reaches the last item");
    await press(page, "Home");
    assert.match(await activeName(page), /Guide/, "Home reaches the first item");
    // Escape closes and returns focus to the trigger.
    await press(page, "Escape");
    await menu.waitFor({ state: "detached" });
    assert.match(await activeName(page), /Menu/, "focus returns to the trigger after Escape");
    // Outside click closes.
    await trigger.click();
    await menu.waitFor();
    await page.mouse.click(400, 500);
    await menu.waitFor({ state: "detached" });
    // The menu does not open on hover.
    await trigger.hover();
    await page.waitForTimeout(300);
    assert.equal(await page.getByRole("menu").count(), 0, "hover does not open the menu");
    // Enter on an item navigates.
    await trigger.focus();
    await press(page, "Enter");
    await menu.waitFor();
    await press(page, "ArrowDown");
    await Promise.all([page.waitForURL(/\/skills$/), page.keyboard.press("Enter")]);
    assert.deepEqual(errors, [], "no page errors around the menu");
    evidence.push("menu: opens on click, arrows/Home/End move, Escape and outside click close, focus returns, Enter navigates, hover does not open");
    await context.close();
  }

  // ---- Menu at phone width: fits the screen ----------------------------------
  {
    const { context, page, errors } = await openPage(browser, { width: 390, height: 844 });
    await page.goto(`${server.url}/start/github`, { waitUntil: "networkidle" });
    assert.equal(await page.locator("a.header-guide").first().isVisible(), false, "inline header links hide on a phone");
    await page.locator("button.site-menu-trigger").click();
    const menu = page.getByRole("menu");
    await menu.waitFor();
    await settle(page);
    const box = await menu.boundingBox();
    assert.ok(box && box.x >= 0 && box.x + box.width <= 390, `menu stays inside the screen: ${JSON.stringify(box)}`);
    const audit = await auditPage(page);
    assert.equal(audit.overflow, 0, "no sideways scroll with the menu open");
    assert.deepEqual(errors, []);
    evidence.push(`phone menu: inside the screen (${Math.round(box.x)}..${Math.round(box.x + box.width)} of 390), no overflow`);
    await context.close();
  }

  // ---- Theme: dark by default, a pick survives reload and paints first ------
  {
    const { context, page, errors } = await openPage(browser, { width: 1280, height: 800, colorScheme: "light" });
    await page.goto(`${server.url}/phases/1`, { waitUntil: "networkidle" });
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "dark", "dark is the default, whatever the system says");
    const toggle = page.locator("button.theme-toggle");
    assert.equal(await toggle.getAttribute("aria-label"), "Use the light theme");
    await toggle.click();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "light");
    assert.equal(await page.evaluate(() => localStorage.getItem("starter-pack.theme")), "light");
    assert.equal(await toggle.getAttribute("aria-label"), "Use the dark theme");
    // The saved pick applies before the page's own script runs.
    await page.addInitScript(() => {
      document.addEventListener("readystatechange", () => {
        if (document.readyState === "interactive") window.__themeAtParse = document.documentElement.dataset.theme;
      }, { once: true });
    });
    await page.reload({ waitUntil: "networkidle" });
    assert.equal(await page.evaluate(() => window.__themeAtParse), "light", "saved light applies before first paint");
    assert.equal(await page.evaluate(() => document.querySelector('meta[name="color-scheme"]').content), "light");
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.locator("button.theme-toggle").click();
    assert.equal(await page.evaluate(() => localStorage.getItem("starter-pack.theme")), null, "picking dark clears the saved pick");
    const bgDark = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    assert.notEqual(bg, bgDark, "the background changes with the theme");
    // A portaled menu follows the theme.
    await page.locator("button.theme-toggle").click();
    await page.locator("button.site-menu-trigger").click();
    const menuBg = await page.getByRole("menu").evaluate((el) => getComputedStyle(el).backgroundColor);
    assert.equal(menuBg, "oklch(1 0 0)", `menu surface is light in the light theme (${menuBg})`);
    assert.deepEqual(errors, []);
    evidence.push("theme: dark by default on a light system, light pick saved, applied before first paint, cleared by dark, menu follows");
    await context.close();
  }

  // The phone question dialog's focus trap, Escape and focus return are covered by
  // scripts/agent-panel-browser.mjs.
} finally {
  await browser.close();
  await server.close();
}

for (const line of evidence) console.log(`ok  ${line}`);
