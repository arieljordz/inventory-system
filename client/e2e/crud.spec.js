import { test, expect } from "@playwright/test";
import { mockApi } from "./mockApi";

const DELETE_CODE = "1245"; // VerificationCodeEnum in src/enums/enums.js
const visible = (locator) => locator.filter({ visible: true });
const isCall = (method, path) => (r) => r.method() === method && new URL(r.url()).pathname === path;

// The value of one field in a multipart request body
const field = (request, name) =>
  request.postData().match(new RegExp(`name="${name}"\\r\\n\\r\\n([^\\r]*)`))?.[1];

test.describe("products", () => {
  test("create sends the form and confirms", async ({ page }) => {
    await mockApi(page);
    await page.goto("/products");
    await page.getByRole("button", { name: "Add product" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Product name").fill("Enamel Pin");
    await dialog.getByLabel("Shop").selectOption("T-SHOP");
    await dialog.getByLabel("Price (₱)").fill("75");
    await dialog.getByLabel("Starting quantity").fill("30");
    const req = page.waitForRequest(isCall("POST", "/api/products"));
    await dialog.getByRole("button", { name: "Save product" }).click();
    const sent = await req;
    expect(field(sent, "name")).toBe("Enamel Pin");
    expect(field(sent, "shopName")).toBe("T-SHOP");
    expect(field(sent, "price")).toBe("75");
    expect(field(sent, "quantity")).toBe("30");
    await expect(page.getByText("Product created")).toBeVisible();
    await expect(dialog).toBeHidden();
  });

  test("a product cannot be saved until a shop is picked", async ({ page }) => {
    await mockApi(page);
    const posts = [];
    page.on("request", (r) => isCall("POST", "/api/products")(r) && posts.push(r));
    await page.goto("/products");
    await page.getByRole("button", { name: "Add product" }).click();
    const dialog = page.getByRole("dialog");
    const shop = dialog.getByLabel("Shop");
    await expect(shop).toHaveValue("");
    await dialog.getByLabel("Product name").fill("Enamel Pin");
    await dialog.getByLabel("Price (₱)").fill("75");
    await dialog.getByRole("button", { name: "Save product" }).click();
    await expect(shop).toBeFocused(); // the browser points at the missing field

    await shop.selectOption("S-LHANZSHOP");
    await dialog.getByRole("button", { name: "Save product" }).click();
    await expect(page.getByText("Product created")).toBeVisible();
    expect(posts).toHaveLength(1);
    expect(field(posts[0], "shopName")).toBe("S-LHANZSHOP");
  });

  test("a failed save shows the error and keeps the form", async ({ page }) => {
    await mockApi(page, { overrides: [["POST", "/api/products", { status: 400, json: { message: "Product already exists" } }]] });
    await page.goto("/products");
    await page.getByRole("button", { name: "Add product" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Product name").fill("Enamel Pin");
    await dialog.getByLabel("Shop").selectOption("T-SHOP");
    await dialog.getByLabel("Price (₱)").fill("75");
    await dialog.getByRole("button", { name: "Save product" }).click();
    await expect(page.getByText("Product already exists")).toBeVisible();
    await expect(dialog.getByLabel("Product name")).toHaveValue("Enamel Pin");
  });

  test("search and paging ask the server for the right rows", async ({ page }) => {
    await mockApi(page);
    await page.goto("/products");
    await expect(page.getByText("Showing 1–10 of 48")).toBeVisible();
    const listed = (key, value) =>
      page.waitForRequest((r) => isCall("GET", "/api/products")(r) && new URL(r.url()).searchParams.get(key) === value);

    const second = listed("page", "2");
    await page.getByRole("button", { name: "Next page" }).click();
    await second;
    await expect(page.getByText("Showing 11–20 of 48")).toBeVisible();

    const searched = listed("search", "tote");
    await page.getByRole("searchbox", { name: "Search by name or SKU" }).fill("tote");
    await searched;
    await expect(page.getByText("Showing 1–10 of 48")).toBeVisible(); // back to page 1
  });
});

test.describe("items", () => {
  test("create sends the form and confirms", async ({ page }) => {
    await mockApi(page);
    await page.goto("/items");
    await page.getByRole("button", { name: "Add item" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Item name").fill("Pin blank");
    await dialog.getByLabel("Cost price (₱)").fill("20");
    await dialog.getByLabel("Retail price (₱)").fill("35");
    await dialog.getByLabel("Starting quantity").fill("100");
    const req = page.waitForRequest(isCall("POST", "/api/items"));
    await dialog.getByRole("button", { name: "Save item" }).click();
    const sent = await req;
    expect(field(sent, "name")).toBe("Pin blank");
    expect(field(sent, "price")).toBe("20");
    expect(field(sent, "retailPrice")).toBe("35");
    expect(field(sent, "quantity")).toBe("100");
    await expect(page.getByText("Item created")).toBeVisible();
    await expect(dialog).toBeHidden();
  });

  test("delete with the right code calls the API", async ({ page }) => {
    await mockApi(page);
    await page.goto("/items");
    await visible(page.getByRole("button", { name: "More actions for Desk Planner 2027 (A5)" })).click();
    await visible(page.getByRole("button", { name: "Delete" })).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Verification code").fill(DELETE_CODE);
    const req = page.waitForRequest(isCall("DELETE", "/api/items/000000000000000000000004"));
    await dialog.getByRole("button", { name: "Delete" }).click();
    await req;
    await expect(page.getByText("Item deleted")).toBeVisible();
  });
});

test("users: editing a role saves it", async ({ page }) => {
  await mockApi(page);
  await page.goto("/users");
  await visible(page.getByRole("button", { name: "Edit Maria Santos" })).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Full name")).toHaveValue("Maria Santos");
  await dialog.getByLabel("Role").selectOption("admin");
  const req = page.waitForRequest(isCall("PUT", "/api/users/u2"));
  await dialog.getByRole("button", { name: "Save changes" }).click();
  expect((await req).postDataJSON()).toMatchObject({ role: "admin" });
  await expect(page.getByText("User updated.")).toBeVisible();
});
