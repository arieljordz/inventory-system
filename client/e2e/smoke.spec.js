/* global process */
import { test, expect } from "@playwright/test";
import { mockApi } from "./mockApi";

const PAGES = [
  "/dashboard",
  "/products",
  "/items",
  "/price-adjustments",
  "/orders",
  "/walk-ins",
  "/freebies",
  "/sales",
  "/cost-profits",
  "/reports",
  "/auditlogs",
  "/users",
  "/settings",
  "/documentation",
];

const shotDir = process.env.SHOTS; // set SHOTS=<dir> to save screenshots

test.describe("pages render inside the app shell", () => {
  for (const path of PAGES) {
    test(path, async ({ page }, info) => {
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await mockApi(page);
      await page.goto(path);
      // On phones the sidebar is hidden (drawer), so check presence, not visibility
      await expect(page.locator('nav[aria-label="Main"]')).toBeAttached();
      await page.waitForLoadState("networkidle");
      // Nothing should push the page wider than the viewport
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (shotDir) {
        await page.screenshot({ path: `${shotDir}/${info.project.name}${path.replace(/\//g, "_")}.png`, fullPage: true });
      }
      expect(errors, "uncaught page errors").toEqual([]);
      expect(overflow, "horizontal page overflow (px)").toBeLessThanOrEqual(1);
    });
  }
});

test("signed-out visitors are sent to login", async ({ page }) => {
  await mockApi(page, { user: null });
  await page.goto("/products");
  await expect(page).toHaveURL(/\/$/);
});

test("unverified users are sent to login", async ({ page }) => {
  await mockApi(page, { user: { _id: "x", name: "New", role: "user", isVerified: false } });
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/$/);
});

test("non-admins cannot open /users or /settings", async ({ page }) => {
  await mockApi(page, { user: { _id: "y", name: "Staff", role: "user", isVerified: true } });
  for (const path of ["/users", "/settings"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/dashboard$/);
  }
});

test("login page and dark mode render", async ({ page }, info) => {
  await mockApi(page, { user: null });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  if (shotDir) await page.screenshot({ path: `${shotDir}/${info.project.name}_login.png` });

  await mockApi(page);
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.goto("/products");
  await expect(page.locator("html")).toHaveAttribute("data-bs-theme", "dark");
  if (shotDir) await page.screenshot({ path: `${shotDir}/${info.project.name}_dark_products.png` });
});

test("menu button opens the navigation drawer below desktop width", async ({ page }, info) => {
  test.skip(info.project.name === "desktop", "desktop shows the full sidebar");
  await mockApi(page);
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Open menu" }).click();
  const drawer = page.locator(".app-drawer");
  await expect(drawer.getByRole("link", { name: "Walk-ins" })).toBeVisible();
  await drawer.getByRole("link", { name: "Walk-ins" }).click();
  await expect(page).toHaveURL(/\/walk-ins$/);
  await expect(drawer).toBeHidden();
});
