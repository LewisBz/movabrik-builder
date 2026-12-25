import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";

// The public pages in Spanish: the same screens at their own addresses, with the language of the document.

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

const demoButton = (page: Page) => page.getByRole("main").getByRole("button", { name: "Probar la demo" });

test("/es shows the landing in Spanish, with no console or hydration error", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/es");

  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(
    page.getByRole("heading", { level: 1, name: "De una idea a una tienda que vende, sin que nada se rompa" }),
  ).toBeVisible();
  await expect(demoButton(page)).toBeEnabled();
  expect(errors).toEqual([]);
});

test("the language link switches to English and back", async ({ page }) => {
  await page.goto("/es");

  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  await page.getByRole("link", { name: "Español" }).click();
  await expect(page).toHaveURL("/es");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
});

test("the demo button opens the editor in Spanish", async ({ page }) => {
  await page.goto("/es");
  await demoButton(page).click();

  await expect(page).toHaveURL("/builder");
  await expect(
    page.getByText("Solo este navegador puede abrir esta demo. Una cuenta empieza con una tienda nueva."),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
});

test("signing out from the editor in Spanish lands on the Spanish start page", async ({ page }) => {
  await page.goto("/es");
  await demoButton(page).click();
  await expect(page).toHaveURL("/builder");

  await page.getByRole("button", { name: "Cuenta" }).click();
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL("/es");
});

test("a private page without a session goes to the Spanish sign-in page when Spanish was chosen", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("movabrik.language", "es"));
  await page.goto("/products");

  await expect(page).toHaveURL(/\/es\/login\?next=%2Fproducts$/);
  await expect(page.getByRole("heading", { level: 1, name: "Iniciar sesión" })).toBeVisible();
});

test("no Spanish page scrolls sideways at 320 pixels wide, and the header fits", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ["/es", "/es/login", "/es/signup", "/es/forgot-password", "/es/reset-password?token=x"]) {
    await page.goto(path);
    const widths = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(widths.scroll, path).toBeLessThanOrEqual(widths.client);
  }

  await page.goto("/es");
  const controls = await page.getByRole("navigation", { name: "Cuenta" }).boundingBox();
  expect(controls, "the header controls are drawn").not.toBeNull();
  expect((controls?.x ?? 0) + (controls?.width ?? 0)).toBeLessThanOrEqual(320);
});

test("the Spanish landing and sign-in page have no serious or critical accessibility violations", async ({ page }) => {
  for (const path of ["/es", "/es/login"]) {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).analyze();
    const blocking = results.violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical");
    expect(blocking.map((violation) => violation.id), path).toEqual([]);
  }
});

// The Spanish words are longer, and a finger gets larger targets than a mouse: together they are the tightest case.
for (const { width, height, touch } of [
  { width: 320, height: 640, touch: true },
  { width: 1024, height: 768, touch: true },
  { width: 1280, height: 720, touch: false },
  { width: 1366, height: 768, touch: false },
]) {
  test.describe(`${width} px in Spanish`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch });

    test("the menu and the tabs of the editor are whole, and the bar with unsaved changes keeps to one row", async ({ page, browserName }) => {
      test.skip(touch && browserName === "firefox", "Firefox has no mobile mode.");
      await page.goto("/es");
      await page.getByRole("main").getByRole("button", { name: "Probar la demo" }).first().click();
      await expect(page.getByLabel("Describe tu tienda")).toBeVisible();
      // A published store has more buttons in the bar.
      await page.getByRole("button", { name: "Publicar", exact: true }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("textbox").last().fill("300 123 4567");
      await dialog.getByRole("button", { name: "Publicar tienda" }).click();
      await expect(page.getByRole("heading", { name: "Tu tienda está en línea" })).toBeVisible();
      await page.keyboard.press("Escape");
      await (width < 1024 ? page.getByRole("button", { name: "Secciones", exact: true }) : page.getByRole("tab", { name: "Secciones" })).click();
      await page.getByRole("button", { name: "Bajar Banner principal" }).click();

      const publish = await page.getByRole("button", { name: "Publicar", exact: true }).boundingBox();
      const save = await page.getByRole("button", { name: /^Guardar/ }).first().boundingBox();
      expect(save?.y).toBe(publish?.y);
      const cut = await page.evaluate(() =>
        [...document.querySelectorAll("nav ul, [role=tablist]")]
          .filter((row) => row.closest("[data-store-canvas]") === null && row.scrollWidth > row.clientWidth)
          .map((row) => row.textContent),
      );
      expect(cut).toEqual([]);
    });

    test("the words of the profit table do not touch each other", async ({ page, browserName }) => {
      test.skip(touch && browserName === "firefox", "Firefox has no mobile mode.");
      await page.goto("/es");
      await page.getByRole("main").getByRole("button", { name: "Probar la demo" }).first().click();
      await page.getByLabel("Describe tu tienda").fill("perfumes elegantes, estilo oscuro");
      await page.getByRole("button", { name: "Crear mi tienda" }).click();
      await expect(page.getByText(/Tienda nueva lista/).first()).toBeAttached();
      if (width < 1024) await page.getByRole("button", { name: "Asistente", exact: true }).click();
      const table = page.getByRole("table", { name: /Ganancia a la vista/ });
      await expect(table.getByRole("columnheader", { name: "Margen" })).toBeVisible();
      const spaces = await table.locator("thead th").evaluateAll((cells) => {
        const words = cells.map((cell) => {
          const range = document.createRange();
          range.selectNodeContents(cell);
          return range.getBoundingClientRect();
        });
        return words.slice(1).map((word, index) => word.left - (words[index]?.right ?? 0));
      });
      expect(Math.min(...spaces)).toBeGreaterThanOrEqual(6);
      expect(await table.evaluate((element) => element.scrollWidth - (element.parentElement?.clientWidth ?? 0))).toBeLessThanOrEqual(0);
    });
  });
}

test("the request box stays where it is while a change is typed", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/es");
  await demoButton(page).click();
  await page.getByLabel("Describe tu tienda").fill("perfumes elegantes, estilo oscuro");
  await page.getByRole("button", { name: "Crear mi tienda" }).click();
  const box = page.getByLabel("Describe el cambio que quieres");
  await expect(box).toBeEnabled();
  const places: (number | undefined)[] = [];
  for (const letters of [0, 9, 10, 100, 480]) {
    await box.fill("a".repeat(letters));
    places.push((await box.boundingBox())?.y);
  }
  expect(new Set(places).size).toBe(1);
});
