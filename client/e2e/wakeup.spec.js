import { test, expect } from "@playwright/test";
import { ADMIN, mockApi } from "./mockApi";

const SLOW = "The server is waking up. After a quiet time this can take a minute.";
const RETRYING = "Cannot reach the server. Trying again…";
const OFFLINE = "You are offline. The app continues when you are connected.";
const FAILED = "The server could not be reached.";

const ME = "/api/auth/me";
const CHARTS = "/api/dashboard/charts";
const RETRY_DELAYS = [1000, 2000, 4000, 8000, 8000, 8000, 8000, 8000, 8000, 8000, 8000, 8000];

const fail = (route) => route.abort("connectionrefused");
const signedIn = (route) => route.fulfill({ json: ADMIN });

const notice = (page) => page.getByRole("status").first();
const dashboard = (page) => page.getByRole("heading", { name: "Welcome back, Test" });

// Opens the page with stopped fake timers. `answers` maps a path to a function
// that answers it; answers can be swapped later and calls are counted.
async function open(page, path, answers) {
  const calls = {};
  await page.clock.install({ time: new Date("2026-12-02T08:00:00Z") });
  await page.clock.pauseAt(new Date("2026-12-02T08:00:01Z"));
  // Keeps every text the notice ever had, so that a short flash is noticed too
  await page.addInitScript(() => {
    window.noticeTexts = [];
    new MutationObserver(() => {
      const text = document.querySelector("[role=status]")?.textContent;
      if (text && window.noticeTexts.at(-1) !== text) window.noticeTexts.push(text);
    }).observe(document, { childList: true, subtree: true, characterData: true });
    // Counts finished requests, so a test knows when the app has seen a failure
    window.finished = 0;
    const { send } = XMLHttpRequest.prototype;
    XMLHttpRequest.prototype.send = function (...args) {
      this.addEventListener("loadend", () => (window.finished += 1));
      return send.apply(this, args);
    };
  });
  await mockApi(page);
  await page.route(
    (url) => url.pathname in answers,
    (route) => {
      const { pathname } = new URL(route.request().url());
      calls[pathname] = (calls[pathname] ?? 0) + 1;
      return answers[pathname](route);
    }
  );
  await page.goto(path);
  return calls;
}

// Holds requests until answer() is called
function hold() {
  const routes = [];
  return { handler: (route) => void routes.push(route), routes };
}

const count = (calls, path, n) => expect.poll(() => calls[path] ?? 0).toBe(n);

test("a fast answer never shows a message", async ({ page }) => {
  await open(page, "/dashboard", { [ME]: signedIn });
  await expect(dashboard(page)).toBeVisible();
  await page.clock.runFor(20_000);
  expect(await page.evaluate(() => window.noticeTexts)).toEqual([]);
});

test("a slow answer shows the message after 4 seconds, then the data", async ({ page }) => {
  const me = hold();
  const calls = await open(page, "/dashboard", { [ME]: me.handler });
  await count(calls, ME, 1);
  await page.clock.runFor(3900);
  await expect(notice(page)).toBeEmpty();
  await page.clock.runFor(200);
  await expect(notice(page)).toHaveText(SLOW);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  await page.clock.runFor(60_000); // a long wake-up is not cut off or sent twice
  expect(calls[ME]).toBe(1);
  await signedIn(me.routes[0]);
  await expect(dashboard(page)).toBeVisible();
  await expect(notice(page)).toBeEmpty();
});

for (const [name, answer] of [
  ["a network failure", fail],
  ["a 503", (route) => route.fulfill({ status: 503, body: "" })],
  ["an HTML page from the hosting", (route) => route.fulfill({ contentType: "text/html", body: "<h1>Starting</h1>" })],
]) {
  test(`${name} is retried and recovers without a refresh`, async ({ page }) => {
    const answers = { [ME]: answer };
    const calls = await open(page, "/dashboard", answers);
    await page.evaluate(() => (window.notRefreshed = true));
    await expect(notice(page)).toHaveText(RETRYING);
    answers[ME] = signedIn;
    await page.clock.runFor(900);
    expect(calls[ME]).toBe(1);
    await page.clock.runFor(200);
    await expect(dashboard(page)).toBeVisible();
    await expect(notice(page)).toBeEmpty();
    expect(calls[ME]).toBe(2);
    expect(await page.evaluate(() => window.notRefreshed)).toBe(true);
  });
}

for (const status of [401, 404]) {
  test(`a ${status} shows no message and is not retried`, async ({ page }) => {
    const calls = await open(page, "/", { [ME]: (route) => route.fulfill({ status, json: { message: "No" } }) });
    await expect(page.getByText("Sign in with your Google account")).toBeVisible();
    await page.clock.runFor(20_000);
    expect(await page.evaluate(() => window.noticeTexts)).toEqual([]);
    expect(calls[ME]).toBe(1);
  });
}

test("the offline message takes priority, and reconnecting continues", async ({ page, context }) => {
  const me = hold();
  const answers = { [ME]: me.handler };
  const calls = await open(page, "/dashboard", answers);
  await count(calls, ME, 1);
  await page.clock.runFor(4100);
  await expect(notice(page)).toHaveText(SLOW);
  await context.setOffline(true);
  await expect(notice(page)).toHaveText(OFFLINE);
  await fail(me.routes[0]);
  await page.clock.runFor(120_000); // no retries are used up while offline
  await expect(notice(page)).toHaveText(OFFLINE);
  expect(calls[ME]).toBe(1);
  answers[ME] = signedIn;
  await context.setOffline(false);
  await expect(dashboard(page)).toBeVisible();
  await expect(notice(page)).toBeEmpty();
});

test("it stops after 12 retries, then Try again works", async ({ page }) => {
  const answers = { [ME]: fail };
  const calls = await open(page, "/dashboard", answers);
  for (const [i, delay] of RETRY_DELAYS.entries()) {
    await expect.poll(() => page.evaluate(() => window.finished)).toBe(i + 1);
    await expect(notice(page)).toHaveText(RETRYING);
    await page.clock.runFor(delay - 1);
    expect(calls[ME]).toBe(i + 1);
    await page.clock.runFor(1);
    await count(calls, ME, i + 2);
  }
  await expect(notice(page)).toHaveText(FAILED);
  await page.clock.runFor(60_000);
  expect(calls[ME]).toBe(13);

  answers[ME] = signedIn;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(dashboard(page)).toBeVisible();
  await expect(notice(page)).toBeEmpty();
});

test("one answered request does not hide the message of another", async ({ page }) => {
  const stats = hold();
  const charts = hold();
  const calls = await open(page, "/dashboard", { "/api/dashboard/stats": stats.handler, [CHARTS]: charts.handler });
  await count(calls, CHARTS, 1);
  await count(calls, "/api/dashboard/stats", 1);
  await page.clock.runFor(4100);
  await expect(page.getByText(SLOW)).toHaveCount(1);
  const answered = page.waitForResponse("**/api/dashboard/stats");
  await stats.routes[0].fulfill({ json: { productsNeedsRestock: 77 } });
  await answered;
  await expect(page.getByText("77", { exact: true })).toBeVisible();
  await expect(notice(page)).toHaveText(SLOW);
  await charts.routes[0].fulfill({ json: {} });
  await expect(notice(page)).toBeEmpty();
});

test("requests that change data are never retried", async ({ page }) => {
  const calls = await open(page, "/dashboard", { [ME]: signedIn, "/api/auth/logout": fail });
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.clock.runFor(1000); // dialog animation
  await page.getByRole("dialog", { name: "Sign out?" }).getByRole("button", { name: "Sign out" }).click();
  await count(calls, "/api/auth/logout", 1);
  await page.clock.runFor(20_000);
  expect(calls["/api/auth/logout"]).toBe(1);
  expect(await page.evaluate(() => window.noticeTexts)).toEqual([]);
});
