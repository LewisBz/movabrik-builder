import { expect, test } from "@playwright/test";

for (const path of ["/", "/login", "/builder", "/s/casa-esencia", "/this-page-does-not-exist"]) {
  test(`${path} tells the browser how to protect the page`, async ({ request }) => {
    const headers = (await request.get(path)).headers();

    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"]).toContain("camera=()");
    expect(headers["x-powered-by"]).toBeUndefined();
  });
}

test("the content policy blocks nothing the app needs", async ({ page }) => {
  const blocked: string[] = [];
  page.on("console", (message) => {
    if (/Content Security Policy/i.test(message.text())) blocked.push(message.text());
  });

  await page.goto("/");
  await page.getByRole("main").getByRole("button", { name: "Try the demo" }).first().click();
  await expect(page).toHaveURL(/\/builder$/);
  await expect(page.locator("[data-block=HeroBanner]").first()).toBeVisible();
  await page.goto("/s/casa-esencia");
  await expect(page.getByRole("button", { name: /Add to cart/ }).first()).toBeVisible();

  expect(blocked).toEqual([]);
});

test("signing in never leads to another site", async ({ page }) => {
  await page.goto("/signup");
  await page.getByLabel(/^Email/).fill("redirect@example.test");
  await page.getByLabel(/^Password/).fill("a-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/create-store/);
  await page.getByLabel(/Store name/).fill("Redirect test");
  await page.getByRole("button", { name: "Create store" }).click();
  await expect(page).toHaveURL(/\/builder$/);
  await page.getByRole("button", { name: /Account/ }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/");

  const visited: string[] = [];
  page.on("request", (request) => visited.push(new URL(request.url()).host));
  await page.goto("/login?next=%2F.%2F%2Fevil.example");
  await page.getByLabel(/^Email/).fill("redirect@example.test");
  await page.getByLabel(/^Password/).fill("a-long-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect(page).toHaveURL(/\/builder$/);
  expect(visited.filter((host) => host.includes("evil"))).toEqual([]);
});

test("search engines find the landing page and skip the merchant's screens", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /builder");
  expect(robots).toContain("Disallow: /api/");
  expect((await request.get("/sitemap.xml")).status()).toBe(200);
  expect((await request.get("/icon.svg")).status()).toBe(200);

  const image = /property="og:image" content="([^"]+)"/.exec(await (await request.get("/")).text())?.[1];
  expect(image).toBeDefined();
  expect((await request.get(new URL(image!).pathname)).headers()["content-type"]).toBe("image/png");
});
