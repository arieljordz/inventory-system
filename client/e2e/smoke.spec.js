/* global process, Buffer */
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

test.describe("inventory flows", () => {
  test("restock a product from its row", async ({ page }) => {
    await mockApi(page);
    await page.goto("/products");
    await page.getByRole("button", { name: "Add stock to Ceramic Mug 12oz (White)" }).filter({ visible: true }).click();
    await page.getByLabel("Quantity to add").fill("5");
    const req = page.waitForRequest((r) => r.url().includes("/api/products/") && r.method() !== "GET");
    await page.getByRole("button", { name: "Add stock", exact: true }).click();
    expect((await req).postDataJSON()).toMatchObject({ quantity: 5 });
    await expect(page.getByLabel("Quantity to add")).toBeHidden();
  });

  test("delete asks for the verification code in one dialog", async ({ page }) => {
    await mockApi(page);
    await page.goto("/items");
    await page.getByRole("button", { name: "More actions for Desk Planner 2027 (A5)" }).filter({ visible: true }).click();
    await page.getByRole("button", { name: "Delete" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Delete");
    await dialog.getByLabel("Verification code").fill("0000");
    await dialog.getByRole("button", { name: "Delete" }).click();
    await expect(dialog.getByText("That code is not correct.")).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
  });

  test("global search jumps to a filtered list", async ({ page }, info) => {
    await mockApi(page);
    await page.goto("/dashboard");
    if (info.project.name === "phone") await page.getByRole("button", { name: "Search products and items" }).click();
    await page.getByRole("combobox", { name: "Search products and items" }).fill("mug");
    await page.getByRole("option").filter({ hasText: "Desk Planner 2027" }).first().click();
    await expect(page).toHaveURL(/\/products\?search=Desk/);
    await expect(page.getByRole("searchbox", { name: "Search by name or SKU" })).toHaveValue("Desk Planner 2027");
  });

  test("product form opens full screen on phones", async ({ page }, info) => {
    await mockApi(page);
    await page.goto("/products");
    await page.getByRole("button", { name: "Add product" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Pricing & stock")).toBeVisible();
    if (info.project.name === "phone") {
      const box = await dialog.locator(".modal-content").boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(page.viewportSize().width - 1);
    }
    await expect(dialog.getByRole("button", { name: "Save product" })).toBeInViewport();
  });
});

test.describe("walk-in / freebie checkout", () => {
  const openCart = async (page, info) => {
    if (info.project.name === "phone") await page.getByRole("button", { name: /View cart/ }).click();
    return info.project.name === "phone" ? page.locator(".pos-sheet") : page.locator(".pos-cart-card");
  };

  test("sale sends the cart with the payment method", async ({ page }, info) => {
    await mockApi(page);
    await page.goto("/walk-ins");
    await page.getByRole("button", { name: "Add Ceramic Mug 12oz (White) to cart" }).click();
    await page.getByRole("button", { name: "Increase quantity of Ceramic Mug 12oz (White)" }).first().click();
    await page.getByRole("button", { name: "Add Desk Planner 2027 (A5) to cart" }).isDisabled();
    const cart = await openCart(page, info);
    await expect(cart).toContainText("Cart · 2 items");
    await cart.getByText("GCash", { exact: true }).click();
    await cart.getByRole("button", { name: /Complete sale/ }).click();
    const req = page.waitForRequest((r) => r.url().endsWith("/api/walk-ins") && r.method() === "POST");
    await page.getByRole("dialog", { name: "Complete this sale?" }).getByRole("button", { name: "Complete sale" }).click();
    expect((await req).postDataJSON()).toMatchObject({
      paymentMethod: "GCash",
      items: [{ itemId: "000000000000000000000001", quantity: 2 }],
    });
  });

  test("switching to Freebie keeps the cart and drops payment", async ({ page }, info) => {
    await mockApi(page);
    await page.goto("/walk-ins");
    await page.getByRole("button", { name: "Add Canvas Tote Bag with a very long product name that needs to wrap onto two lines (Natural) to cart" }).click();
    await page.getByRole("button", { name: "Freebie" }).click();
    await expect(page).toHaveURL(/\/freebies$/);
    const cart = await openCart(page, info);
    await expect(cart).toContainText("Cart · 1 item");
    await expect(cart.getByText("Payment method")).toHaveCount(0);
    await cart.getByRole("button", { name: "Record freebie" }).click();
    const req = page.waitForRequest((r) => r.url().endsWith("/api/freebies") && r.method() === "POST");
    await page.getByRole("dialog", { name: "Record this freebie?" }).getByRole("button", { name: "Record freebie" }).click();
    const body = (await req).postDataJSON();
    expect(body.paymentMethod).toBeUndefined();
    expect(body.items).toHaveLength(1);
  });
});

test.describe("orders, sales and price adjustments", () => {
  test("import orders sends the platform and file", async ({ page }) => {
    await mockApi(page);
    await page.goto("/orders");
    await page.getByRole("button", { name: "Import orders" }).click();
    const dialog = page.getByRole("dialog", { name: "Import orders" });
    await dialog.getByText("Lazada", { exact: true }).click();
    await dialog.getByLabel("Spreadsheet file").setInputFiles({ name: "orders.csv", mimeType: "text/csv", buffer: Buffer.from("a,b\n1,2") });
    await expect(dialog).toContainText("orders.csv");
    const req = page.waitForRequest((r) => r.url().includes("/api/orders/import-orders"));
    await dialog.getByRole("button", { name: "Import" }).click();
    expect((await req).postData()).toContain("LAZADA");
    await expect(dialog).toBeHidden();
    // What happened to each order, problems first and filterable
    const results = page.getByRole("dialog", { name: "Lazada order import" });
    await expect(results).toContainText("LZ1003");
    await results.getByRole("button", { name: /Product not found/ }).click();
    await expect(results.locator("tbody tr")).toHaveCount(1);
    await results.getByRole("button", { name: "Done" }).click();
    await expect(results).toBeHidden();
  });

  test("adjust price previews and applies the change", async ({ page }) => {
    await mockApi(page);
    await page.goto("/price-adjustments");
    await page.getByRole("button", { name: "Adjust price of Ceramic Mug 12oz (White)" }).filter({ visible: true }).click();
    const dialog = page.getByRole("dialog", { name: "Adjust price" });
    await expect(dialog).toContainText("Supplier price up");
    await dialog.getByText("Discount", { exact: true }).click();
    await dialog.getByLabel("Value (%)").fill("20");
    await expect(dialog.locator(".adj-preview")).toContainText("199.20");
    const req = page.waitForRequest((r) => r.url().includes("/api/price-adjustments/apply"));
    await dialog.getByRole("button", { name: "Apply new price" }).click();
    expect((await req).postDataJSON()).toMatchObject({ targetType: "Product", adjustmentType: "discount", valueType: "percentage", value: 20 });
    await expect(dialog).toBeHidden();
  });
});

test.describe("insights", () => {
  test("cost & profits opens an order's breakdown", async ({ page }) => {
    await mockApi(page);
    await page.goto("/cost-profits");
    await page.getByRole("button", { name: "View details of SPX990000" }).click();
    const dialog = page.getByRole("dialog", { name: "Platform order details" });
    await expect(dialog).toContainText("Mug blank");
    await expect(dialog.locator(".profit-summary")).toContainText("₱99.00");
  });

  test("reports generate a table and enable exports", async ({ page }) => {
    await mockApi(page);
    await page.goto("/reports");
    await expect(page.getByText("No report yet")).toBeVisible();
    const req = page.waitForRequest((r) => r.url().includes("/api/reports/generate"));
    await page.getByRole("button", { name: "Generate report" }).click();
    expect((await req).postDataJSON()).toMatchObject({ reportType: "Orders Report" });
    await expect(page.getByText("4 records")).toBeVisible();
    await expect(page.getByRole("button", { name: "Excel" })).toBeVisible();
  });

  test("wide tables scroll inside their card, not the page", async ({ page }) => {
    await mockApi(page);
    await page.goto("/auditlogs");
    await expect(page.getByText("Restock product")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

test.describe("admin", () => {
  test("add a user sends the chosen role", async ({ page }) => {
    await mockApi(page);
    await page.goto("/users");
    await expect(page.getByText("Maria Santos").filter({ visible: true }).first()).toBeVisible();
    await page.getByRole("button", { name: "Add user" }).click();
    const dialog = page.getByRole("dialog", { name: "Add user" });
    await dialog.getByLabel("Full name").fill("Ana Cruz");
    await dialog.getByLabel("Email").fill("ana@example.test");
    await dialog.getByLabel("Password").fill("test-only-pass");
    await dialog.getByLabel("Role").selectOption("user");
    const req = page.waitForRequest((r) => r.method() === "POST" && r.url().includes("/api/users"));
    await dialog.getByRole("button", { name: "Add user" }).click();
    expect((await req).postDataJSON()).toMatchObject({ name: "Ana Cruz", role: "user", isVerified: true });
    await expect(dialog).toBeHidden();
  });

  test("settings tabs are linkable and save changes", async ({ page }) => {
    await mockApi(page);
    await page.goto("/settings");
    await expect(page.getByText("Daily").filter({ visible: true }).first()).toBeVisible();

    await page.getByRole("button", { name: "Feature flags" }).click();
    await expect(page).toHaveURL(/tab=feature-flag/);
    const flag = page.waitForRequest((r) => r.method() === "PUT" && r.url().includes("/feature-flags/lowStockAlerts"));
    await page.getByRole("switch", { name: "Low-stock alerts" }).click({ force: true });
    expect((await flag).postDataJSON()).toEqual({ enabled: true });

    await page.goto("/settings?tab=commission");
    const input = page.getByLabel("Commission");
    await expect(input).toHaveValue("12");
    await input.fill("15");
    const save = page.waitForRequest((r) => r.method() === "PUT" && r.url().includes("/api/settings/commission"));
    await page.getByRole("button", { name: "Save changes" }).click();
    expect((await save).postDataJSON()).toEqual({ value: 0.15 });
  });

  test("order support finds an order to edit", async ({ page }) => {
    await mockApi(page);
    await page.goto("/settings?tab=support");
    await page.getByLabel("Order number").fill("2612480000");
    await page.getByRole("button", { name: "Find" }).click();
    await page.getByRole("button", { name: "Edit order 2612480000" }).filter({ visible: true }).click();
    await expect(page.getByLabel("Quantity")).toBeVisible();
  });
});

test.describe("installable app", () => {
  test("manifest icons load at their stated sizes", async ({ page, request }) => {
    const manifest = await (await request.get("/manifest.webmanifest")).json();
    expect(manifest.start_url).toBe("/dashboard");
    await mockApi(page);
    await page.goto("/");
    for (const icon of manifest.icons.filter((i) => i.sizes !== "any")) {
      const size = await page.evaluate(
        (src) => new Promise((ok, fail) => {
          const img = new Image();
          img.onload = () => ok(`${img.naturalWidth}x${img.naturalHeight}`);
          img.onerror = fail;
          img.src = src;
        }),
        icon.src
      );
      expect(size, icon.src).toBe(icon.sizes);
    }
  });

  test("the browser sees no installability errors", async ({ page, browserName }, info) => {
    test.skip(browserName !== "chromium" || info.project.name !== "desktop", "Chromium DevTools check, desktop only");
    await mockApi(page);
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const cdp = await page.context().newCDPSession(page);
    const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
    // Playwright runs a private window, where installs are never offered; any
    // manifest or icon problem would show up as another error id
    expect(installabilityErrors.filter((e) => e.errorId !== "in-incognito")).toEqual([]);
  });

  test("Install app appears in the user menu when the browser offers it", async ({ page }) => {
    await mockApi(page);
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Account menu" }).click();
    await expect(page.getByRole("button", { name: "Install app" })).toHaveCount(0);
    await page.keyboard.press("Escape");
    // Simulate the browser's install offer
    await page.evaluate(() => {
      const e = new Event("beforeinstallprompt", { cancelable: true });
      e.prompt = () => { window.__prompted = true; };
      e.userChoice = Promise.resolve({ outcome: "accepted" });
      window.dispatchEvent(e);
    });
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.locator(".dropdown-menu").getByRole("button", { name: "Install app" }).click();
    expect(await page.evaluate(() => window.__prompted)).toBe(true);
    await page.getByRole("button", { name: "Account menu" }).click();
    await expect(page.getByRole("button", { name: "Install app" })).toHaveCount(0);
  });

  test("Install app button shows in the top bar, except on phones", async ({ page }, info) => {
    await mockApi(page);
    await page.goto("/dashboard");
    await expect(page.getByRole("button", { name: "Account menu" })).toBeVisible();
    await page.evaluate(() => {
      const e = new Event("beforeinstallprompt", { cancelable: true });
      e.prompt = () => { window.__prompted = true; };
      window.dispatchEvent(e);
    });
    const button = page.locator(".app-topbar").getByRole("button", { name: "Install app" });
    if (info.project.name === "phone") {
      await expect(button).toBeHidden();
      return;
    }
    await expect(button).toBeVisible();
    if (shotDir) await page.screenshot({ path: `${shotDir}/${info.project.name}_install.png` });
    await button.click();
    expect(await page.evaluate(() => window.__prompted)).toBe(true);
    await expect(button).toHaveCount(0);
  });

  test.describe("on an iPhone", () => {
    test.use({
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    });

    test("the login page button explains how to install", async ({ page }, info) => {
      await mockApi(page, { user: null });
      await page.goto("/");
      const button = page.getByRole("button", { name: "Install app" });
      await expect(button).toBeVisible();
      if (shotDir) await page.screenshot({ path: `${shotDir}/${info.project.name}_login_install.png` });
      await button.click();
      const dialog = page.getByRole("dialog", { name: "Install the app" });
      await expect(dialog.getByText("Add to Home Screen")).toBeVisible();
      await dialog.getByText("Close", { exact: true }).click();
      await expect(dialog).toBeHidden();
    });

    test("the button is hidden once the app is installed", async ({ page }) => {
      await page.addInitScript(() => {
        Object.defineProperty(window.navigator, "standalone", { value: true });
      });
      await mockApi(page, { user: null });
      await page.goto("/");
      await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Install app" })).toHaveCount(0);
    });
  });
});
