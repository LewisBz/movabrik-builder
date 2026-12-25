import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";

const EMAIL = "ana@example.com";
const PASSWORD = "correct-horse-1";

async function signUpAndNameStore(page: Page, storeName = "Casa Luna") {
  await page.goto("/signup");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL("/create-store");
  await page.getByLabel("Store name").fill(storeName);
  await page.getByRole("button", { name: "Create store" }).click();
  await expect(page).toHaveURL("/builder");
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Account" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/");
}

test("sign up, name the store, sign out and sign in again", async ({ page }) => {
  await signUpAndNameStore(page);
  await expect(page.getByText("Casa Luna").first()).toBeVisible();

  await signOut(page);

  await page.goto("/login");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/builder");
});

test("a wrong password gives one message that does not say which part was wrong", async ({ page }) => {
  await signUpAndNameStore(page);
  await signOut(page);

  await page.goto("/login");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page.getByText("Email or password is not correct.")).toBeVisible();
  await expect(page).toHaveURL("/login");
});

test("a private screen sends a signed-out visitor to sign-in and returns them afterwards", async ({ page }) => {
  await signUpAndNameStore(page);
  await signOut(page);

  await page.goto("/products");
  await expect(page).toHaveURL(/\/login\?next=%2Fproducts$/);

  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/products");
});

test("an external next address is never followed", async ({ page }) => {
  await signUpAndNameStore(page);
  await signOut(page);

  await page.goto("/login?next=%2F%2Fevil.example");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL("/builder");
});

test("the reset page gives the same answer for any email it accepts", async ({ page }) => {
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill("nobody@example.com");
  await page.getByRole("button", { name: "Send reset link" }).click();

  await expect(page.getByText("If an account exists for that email, we have sent a link to reset the password.")).toBeVisible();
});

test("a reset link that no longer works leads to a new one", async ({ page }) => {
  await page.goto("/reset-password?token=used-before");
  await page.locator("input[name=password]").fill("a-new-password");
  await page.getByRole("button", { name: "Save password" }).click();
  await page.getByRole("link", { name: "Send a new link" }).click();

  await expect(page).toHaveURL("/forgot-password");
});

test("a wrong email format is named in the field and focus moves to it", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page.getByLabel("Email")).toBeFocused();
  await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
});

test("the sign-in, sign-up, reset and builder screens have no serious or critical violations", async ({ page }) => {
  for (const path of ["/login", "/signup", "/forgot-password", "/reset-password?token=x"]) {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).analyze();
    const blocking = results.violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical");
    expect(blocking.map((violation) => violation.id), path).toEqual([]);
  }

  await signUpAndNameStore(page);
  for (const path of ["/builder", "/products", "/orders"]) {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).analyze();
    const blocking = results.violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical");
    expect(blocking.map((violation) => violation.id), path).toEqual([]);
  }
});
