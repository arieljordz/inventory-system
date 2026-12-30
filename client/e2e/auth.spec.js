import { test, expect } from "@playwright/test";
import { ADMIN, mockApi } from "./mockApi";

// Stands in for Google's sign-in script: its button returns a fake credential
const GOOGLE_STUB = `
  let onCredential;
  window.google = { accounts: { id: {
    initialize: (options) => { onCredential = options.callback; },
    renderButton: (parent) => {
      const button = document.createElement("button");
      button.textContent = "Sign in with Google";
      button.onclick = () => onCredential({ credential: "fake-google-token" });
      parent.replaceChildren(button);
    },
    prompt() {}, cancel() {},
  } } };
`;

async function openLogin(page, loginResponse) {
  await mockApi(page, { user: null, overrides: [["POST", "/api/auth/google-login", loginResponse]] });
  await page.route("https://accounts.google.com/gsi/client*", (route) =>
    route.fulfill({ contentType: "text/javascript", body: GOOGLE_STUB })
  );
  await page.goto("/");
}

test("a verified user signs in and lands on the dashboard", async ({ page }) => {
  await openLogin(page, { json: ADMIN });
  const req = page.waitForRequest("**/api/auth/google-login");
  await page.getByRole("button", { name: "Sign in with Google" }).click();
  expect((await req).postDataJSON()).toEqual({ token: "fake-google-token" });
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("button", { name: "Account menu" })).toBeVisible();
});

test("an unverified user is told to wait for approval", async ({ page }) => {
  await openLogin(page, { json: { ...ADMIN, isVerified: false } });
  await page.getByRole("button", { name: "Sign in with Google" }).click();
  await expect(page.getByText("Your account is not verified.")).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test("a rejected sign-in shows the server's message", async ({ page }) => {
  await openLogin(page, { status: 401, json: { message: "Invalid Google token" } });
  await page.getByRole("button", { name: "Sign in with Google" }).click();
  await expect(page.getByText("Invalid Google token")).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test("signing out asks first, then returns to login", async ({ page }) => {
  await mockApi(page);
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  const dialog = page.getByRole("dialog", { name: "Sign out?" });
  await expect(dialog).toBeVisible();
  await mockApi(page, { user: null }); // the session is gone after logout
  const req = page.waitForRequest("**/api/auth/logout");
  await dialog.getByRole("button", { name: "Sign out" }).click();
  await req;
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
});

test("a session that expires while working prompts to sign in again", async ({ page }) => {
  await mockApi(page);
  await page.goto("/products");
  await expect(page.getByText("Showing 1–10 of 48")).toBeVisible();
  await mockApi(page, { overrides: [["GET", "/api/products", { status: 401, json: { message: "Token expired" } }]] });
  await page.getByRole("button", { name: "Next page" }).click();
  const dialog = page.getByRole("dialog", { name: "Session expired" });
  await expect(dialog).toBeVisible();
  await mockApi(page, { user: null });
  await dialog.getByRole("button", { name: "Sign in again" }).click();
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
});
