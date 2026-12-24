import { test as base, expect, type Browser, type BrowserContext, type Page } from "@playwright/test";

// Waits until React has attached to every input and button on the page. A click before that does nothing, so a test
// that acts right after navigation would act on a picture of the page. A page that never gets there fails the test
// here. Tests about that early moment turn the wait off (hydration.spec.ts). Pages without controls resolve at once.
export async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(
    () =>
      Array.from(document.querySelectorAll("input, button")).every((element) =>
        Object.keys(element).some((key) => key.startsWith("__reactFiber")),
      ),
    undefined,
    { timeout: 15_000 },
  );
}

// Same API as @playwright/test, with navigation that waits for hydration. Tests with JavaScript turned off set
// hydrationWait to false, because nothing would ever hydrate.
export const test = base.extend<{ page: Page; hydrationWait: boolean; closeContexts: void }>({
  // A context that a test opens on its own stays open until the browser closes. After some twenty of them each page is
  // so slow that a later test fails for a reason of its own making, first of all on WebKit.
  closeContexts: [
    async ({ browser }, runTest) => {
      await runTest();
      await Promise.all(browser.contexts().map((context) => context.close()));
    },
    { auto: true },
  ],
  hydrationWait: [true, { option: true }],
  page: async ({ page, hydrationWait }, runTest) => {
    if (hydrationWait) {
      const goto = page.goto.bind(page);
      page.goto = async (url, options) => {
        const response = await goto(url, options);
        await waitForHydration(page);
        return response;
      };
    }
    await runTest(page);
  },
});

export { expect };
export type { Browser, BrowserContext, Page };
