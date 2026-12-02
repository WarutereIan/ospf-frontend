/**
 * End-to-end: the help opens where people look for it.
 *  - phone (360 × 740), farmer: More → How-to guides → search → the right step;
 *    and the "How do I…?" link on Payments opens its guide in a sheet;
 *  - desk (1366 × 768), staff: sidebar Help → help centre; "How do I…?" on Users;
 *  - signed out: /help, and an old guide anchor lands on the new guide.
 *
 *   BASE=http://localhost:5295 npm run test:help:e2e
 *
 * Needs a running app with the demo accounts (see scripts/help/shots.config.mjs;
 * override with HELP_SHOTS_USERS). Sessions are shared with the screenshot
 * script (sign-in is limited to 10 a minute).
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { loadPlaywright } from "../../../scripts/help/playwright.mjs";
import { STATE_DIR, stateFile } from "../../../scripts/help/shots-lib.mjs";

const BASE = (process.env.BASE ?? "").replace(/\/$/, "");
const USERS = {
  farmer: ["john.mutua@example.com", "User#Pass123"],
  staff: ["mary.wanjiku@example.com", "Staff#Pass123"],
  ...(process.env.HELP_SHOTS_USERS ? JSON.parse(process.env.HELP_SHOTS_USERS) : {}),
};
const PHONE = { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
const DESK = { viewport: { width: 1366, height: 768 } };

let browser;
async function contextFor(role, device) {
  const f = role ? stateFile(BASE, role) : null;
  const ctx = await browser.newContext({ ...device, locale: "en-GB", timezoneId: "Africa/Nairobi", ...(f && fs.existsSync(f) ? { storageState: f } : {}) });
  await ctx.addInitScript(() => {
    try {
      window.localStorage.setItem("ofsp.language", "en");
    } catch {
      /* ignore */
    }
  });
  const page = await ctx.newPage();
  if (role) {
    await page.goto(`${BASE}/dashboard`);
    await page.waitForLoadState("networkidle").catch(() => {});
    if (page.url().includes("/login")) {
      await page.locator("input[autocomplete=username]").fill(USERS[role][0]);
      await page.locator("input[autocomplete=current-password]").fill(USERS[role][1]);
      await page.locator("input[autocomplete=current-password]").press("Enter");
      await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 });
      fs.mkdirSync(STATE_DIR, { recursive: true });
      await ctx.storageState({ path: f });
    }
    const en = page.locator("button[lang=en]").first();
    if ((await en.count()) && (await en.getAttribute("aria-pressed")) !== "true") await en.click();
  }
  return { ctx, page };
}

async function noSideScroll(page) {
  const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  assert.ok(sw <= cw + 1, `page scrolls sideways (${sw} > ${cw})`);
}

describe("help end to end", { skip: !BASE && "set BASE to a running app" }, () => {
  before(async () => {
    browser = await loadPlaywright().chromium.launch();
  });
  after(async () => {
    await browser?.close();
  });

  test("phone, farmer: More → How-to guides → search lands on the right step", async () => {
    const { ctx, page } = await contextFor("farmer", PHONE);
    try {
      await page.goto(`${BASE}/dashboard/farmer/home`);
      // "More" is a sheet on some builds and a page on others: either way it lists How-to guides.
      await page.getByRole("navigation").getByRole("link", { name: /^More$/ }).or(page.getByRole("button", { name: /^More$/ })).first().click();
      await page.getByRole("link", { name: "How-to guides" }).first().click();
      await page.waitForURL(/\/dashboard\/help$/);
      await page.getByRole("heading", { level: 1, name: "How-to guides" }).waitFor();
      await noSideScroll(page);
      await page.getByRole("searchbox", { name: "Search the guides" }).fill("buyer says paid");
      const first = page.getByRole("list", { name: "Search results" }).getByRole("link").first();
      await assert.doesNotReject(first.waitFor());
      await first.click();
      await page.waitForURL(/\/dashboard\/help\/confirm-payment/);
      await page.getByRole("heading", { level: 1, name: "Check and confirm a payment" }).waitFor();
      await noSideScroll(page);
      const target = await page.evaluate(() => location.hash.slice(1));
      if (target) {
        await page.waitForFunction((id) => document.activeElement?.id === id, target, { timeout: 5000 });
      }
    } finally {
      await ctx.close();
    }
  });

  test("phone, farmer: How do I…? on Payments opens the guide in place, Escape closes it", async () => {
    const { ctx, page } = await contextFor("farmer", PHONE);
    try {
      await page.goto(`${BASE}/dashboard/farmer/payments`);
      const link = page.getByRole("button", { name: "How do I…?" });
      await link.waitFor();
      const box = await link.boundingBox();
      assert.ok(box && box.height >= 44, `How do I…? is ${box?.height} px tall`);
      await link.click();
      const sheet = page.getByRole("dialog", { name: "How do I…?" });
      await sheet.getByRole("heading", { name: "Check and confirm a payment" }).waitFor();
      assert.equal(await sheet.getByRole("searchbox").count(), 0, "the guide opens first, not the list");
      await sheet.getByRole("button", { name: "Back" }).click();
      await sheet.getByRole("searchbox").waitFor();
      await page.keyboard.press("Escape");
      await sheet.waitFor({ state: "detached" });
      assert.match(page.url(), /\/dashboard\/farmer\/payments$/);
    } finally {
      await ctx.close();
    }
  });

  test("desk, staff: sidebar Help → help centre, and How do I…? on Users", async () => {
    const { ctx, page } = await contextFor("staff", DESK);
    try {
      await page.goto(`${BASE}/dashboard/staff`);
      await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Help" }).click();
      await page.waitForURL(/\/dashboard\/help$/);
      await page.getByRole("heading", { level: 1, name: "How-to guides" }).waitFor();
      await page.getByLabel("Show guides for").waitFor();
      await page.getByRole("link", { name: "Open an account" }).first().waitFor();
      await page.goto(`${BASE}/dashboard/staff/users`);
      await page.getByRole("button", { name: "How do I…?" }).click();
      await page.getByRole("dialog", { name: "How do I…?" }).getByRole("heading", { name: "Open an account" }).waitFor();
    } finally {
      await ctx.close();
    }
  });

  test("signed out: public help, and an old guide anchor lands on the new guide", async () => {
    const { ctx, page } = await contextFor(null, PHONE);
    try {
      await page.goto(`${BASE}/login`);
      await page.getByRole("link", { name: "Help" }).click();
      await page.waitForURL(/\/help$/);
      await page.getByRole("heading", { level: 1, name: "Help" }).waitFor();
      await page.getByRole("link", { name: "How to join" }).first().waitFor();
      assert.equal(await page.getByRole("link", { name: "Check and confirm a payment" }).count(), 0, "signed-out people see public guides only");
      await noSideScroll(page);
      await page.goto(`${BASE}/help/${encodeURIComponent("USER_GUIDE_FARMER_USSD#1-start-your-pin")}`);
      await page.waitForURL(/\/help\/ussd-start$/);
      await page.getByRole("heading", { level: 1, name: "Start USSD and your PIN" }).waitFor();
    } finally {
      await ctx.close();
    }
  });
});
