import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Store, StorefrontGateway, StoreSnapshot } from "@/contract";
import { ToastProvider } from "@/components/ui";
import { GatewayProvider } from "@/features/gateway/provider";
import { createMemoryStorage, createMockGateway, type MockFailures } from "@/mocks/gateway-mock";
import { CurrentStoreProvider, useCurrentStore } from "@/features/shell/current-store";
import { MOCK_STORAGE_KEY } from "@/mocks/fixtures";
import { BuilderWorkspace } from "./builder-screen";

// next/font/google only runs inside a Next build, so the loaders are replaced with a stub in unit tests.
vi.mock("next/font/google", () => {
  const loader = (options: { variable?: string }) => ({ className: "font-stub", variable: options.variable ?? "", style: {} });
  return {
    Bricolage_Grotesque: loader,
    Cormorant_Garamond: loader,
    Geist: loader,
    Inter: loader,
    Lato: loader,
    Montserrat: loader,
    Open_Sans: loader,
    Oswald: loader,
    Playfair_Display: loader,
    Poppins: loader,
    Roboto: loader,
  };
});

const PERFUME_REQUEST = "quiero vender perfumes elegantes, estilo oscuro";
// The first example of the English screen; the Spanish one is PERFUME_REQUEST.
const PERFUME_EXAMPLE = "I want to sell elegant perfumes, dark style";

interface Harness {
  readonly gateway: StorefrontGateway;
  readonly failures: MockFailures;
  readonly store: Store;
}

// A real mock gateway with a fresh demo store. `failures` is read on every call, so a test can inject an error.
async function demoHarness(latencyMs = 0, options: { generator?: (prompt: string) => unknown } = {}): Promise<Harness> {
  const failures: MockFailures = {};
  const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs, failures, ...options });
  const started = await gateway.startDemo();
  if (!started.ok) throw new Error("demo did not start");
  const mine = await gateway.getMyStore();
  if (!mine.ok || mine.data === null) throw new Error("store missing");
  return { gateway, failures, store: mine.data };
}

// The workspace over the store the provider holds, as the builder screen mounts it.
function Signed() {
  const { store } = useCurrentStore();
  return store === null ? null : <BuilderWorkspace store={store} />;
}

// Resolves once the draft has loaded and the request box is on screen.
async function renderWorkspace(harness: Harness) {
  const rendered = render(
    <GatewayProvider gateway={harness.gateway}>
      <CurrentStoreProvider>
        <ToastProvider>
          <Signed />
        </ToastProvider>
      </CurrentStoreProvider>
    </GatewayProvider>,
  );
  await screen.findByLabelText(/^Describe (your store|the change you want)$/);
  return rendered;
}

// A store that exists has two buttons: one for a change and one to build everything again.
const buildButton = (name: string | RegExp = /^(Build my|Rebuild) store$/) => screen.getByRole("button", { name });
const requestBox = () => screen.getByLabelText(/^Describe (your store|the change you want)$/);

async function buildWith(text: string) {
  await userEvent.type(requestBox(), text);
  await userEvent.click(buildButton());
}

beforeEach(() => {
  window.sessionStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("loading", () => {
  it("reads the store, its versions and its products once each", async () => {
    const harness = await demoHarness();
    const reads = {
      store: vi.spyOn(harness.gateway, "getMyStore"),
      versions: vi.spyOn(harness.gateway, "listRevisions"),
      products: vi.spyOn(harness.gateway, "listProducts"),
    };
    await renderWorkspace(harness);
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(Object.entries(reads).map(([name, spy]) => [name, spy.mock.calls.length])).toEqual([
      ["store", 1],
      ["versions", 1],
      ["products", 1],
    ]);
  });
});

describe("coming back to a store that was built before", () => {
  it("still shows the last change with its profit, and asks for changes instead of a first request", async () => {
    const harness = await demoHarness();
    const first = await renderWorkspace(harness);
    await buildWith(PERFUME_REQUEST);
    await screen.findByRole("heading", { level: 2, name: "Last change" });
    first.unmount();

    await renderWorkspace(harness);
    const card = (await screen.findByRole("heading", { level: 2, name: "Last change" })).closest("section") as HTMLElement;
    expect(within(card).getByText(`“${PERFUME_REQUEST}”`)).toBeInTheDocument();
    expect(within(card).getAllByText("37.5%").length).toBeGreaterThan(0);
    expect(buildButton("Apply change")).toBeEnabled();
    expect(screen.queryByRole("heading", { name: "Try an example" })).not.toBeInTheDocument();
  });
});

describe("leaving while a store is being built", () => {
  // The dashboard keeps the store provider while the pages under it change.
  const at = (harness: Harness, page: "builder" | "orders") => (
    <GatewayProvider gateway={harness.gateway}>
      <CurrentStoreProvider>
        <ToastProvider>{page === "builder" ? <Signed /> : <p>Orders page</p>}</ToastProvider>
      </CurrentStoreProvider>
    </GatewayProvider>
  );

  // Builds wait until the test lets them go on, so it can leave the page in between.
  function holdBuilds(harness: Harness) {
    const build = harness.gateway.generateStore.bind(harness.gateway);
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const spy = vi.spyOn(harness.gateway, "generateStore").mockImplementation(async (input) => {
      await held;
      return build(input);
    });
    return { release: () => act(async () => release()), spy };
  }

  it("still shows the build on coming back, does not start another, and ends with its result", async () => {
    const harness = await demoHarness();
    const { release, spy } = holdBuilds(harness);
    const { rerender } = render(at(harness, "builder"));
    await screen.findByLabelText("Describe your store");
    await buildWith(PERFUME_REQUEST);
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(1));
    expect((await screen.findAllByText("Building your store")).length).toBeGreaterThan(0);

    rerender(at(harness, "orders"));
    expect(screen.getByText("Orders page")).toBeInTheDocument();
    rerender(at(harness, "builder"));
    expect((await screen.findAllByText("Building your store")).length).toBeGreaterThan(0);

    await release();
    const heading = await screen.findByRole("heading", { level: 2, name: "Last change" }, { timeout: 5000 });
    expect(within(heading.closest("section") as HTMLElement).getByText(`“${PERFUME_REQUEST}”`)).toBeInTheDocument();
    expect(screen.queryByText("Updated to the latest version of your store")).not.toBeInTheDocument();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("says how the build ended when the user is on another page", async () => {
    const harness = await demoHarness();
    const { release } = holdBuilds(harness);
    const { rerender } = render(at(harness, "builder"));
    await screen.findByLabelText("Describe your store");
    await buildWith(PERFUME_REQUEST);
    rerender(at(harness, "orders"));
    await release();
    expect(await screen.findByText("Your new store is ready")).toBeInTheDocument();

    rerender(at(harness, "builder"));
    expect(await screen.findByLabelText("Describe the change you want")).toHaveValue("");
    expect(screen.queryByText("Building your store")).not.toBeInTheDocument();
  });

  it("keeps the request and says so when the build fails on another page", async () => {
    const harness = await demoHarness();
    harness.failures.generateStore = { code: "AI_UNAVAILABLE" };
    const { release } = holdBuilds(harness);
    const { rerender } = render(at(harness, "builder"));
    await screen.findByLabelText("Describe your store");
    await buildWith(PERFUME_REQUEST);
    rerender(at(harness, "orders"));
    await release();
    expect(await screen.findByText("Your store could not be built")).toBeInTheDocument();

    rerender(at(harness, "builder"));
    expect(await screen.findByLabelText("Describe your store")).toHaveValue(PERFUME_REQUEST);
  });
});

describe("first use and sending", () => {
  it("shows the draft as saved, with the first-use button and what the assistant chooses from", async () => {
    await renderWorkspace(await demoHarness());
    expect(screen.getByRole("heading", { level: 1, name: "Builder" })).toBeInTheDocument();
    expect(screen.getByText("Draft saved")).toBeInTheDocument();
    expect(screen.getByText(/chooses among tested sections, approved images and your store's own products/)).toBeInTheDocument();
    expect(buildButton()).toBeEnabled();
  });

  it("builds from a Spanish request and shows the change with the profit in view", async () => {
    await renderWorkspace(await demoHarness());
    await buildWith(PERFUME_REQUEST);

    const heading = await screen.findByRole("heading", { level: 2, name: "Last change" }, { timeout: 5000 });
    const card = heading.closest("section") as HTMLElement;
    expect(within(card).getByText(`“${PERFUME_REQUEST}”`)).toBeInTheDocument();

    const table = within(card).getByRole("table", { name: /Profit in view/ });
    expect(within(table).getAllByRole("row")).toHaveLength(1 + 3 + 1);
    expect(within(table).getByRole("columnheader", { name: "Margin" })).toBeInTheDocument();
    expect(within(table).getByRole("rowheader", { name: "Average margin" })).toBeInTheDocument();
    expect(within(card).getByText("Average margin is total profit divided by total price.")).toBeInTheDocument();
    expect(within(table).getAllByText("37.5%").length).toBeGreaterThan(0);

    expect(screen.getByRole("button", { name: "Apply change" })).toBeInTheDocument();
    expect(requestBox()).toHaveValue("");
    expect(screen.getAllByText(/New store ready in the preview/).length).toBeGreaterThan(0);
  });

  it("lists the requests before the last one, which is already shown with its result", async () => {
    await renderWorkspace(await demoHarness());
    await buildWith(PERFUME_REQUEST);
    await screen.findByRole("heading", { level: 2, name: "Last change" });
    expect(screen.queryByRole("heading", { name: "Earlier requests" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Try an example" })).not.toBeInTheDocument();

    await userEvent.type(requestBox(), "tienda de tecnología oscura");
    await userEvent.click(buildButton("Rebuild store"));
    const heading = await screen.findByRole("heading", { level: 2, name: "Earlier requests" });
    expect(within(heading.closest("section") as HTMLElement).getAllByRole("button").map((item) => item.textContent)).toEqual([PERFUME_REQUEST]);
  });

  it("sends with Ctrl + Enter", async () => {
    const harness = await demoHarness();
    const spy = vi.spyOn(harness.gateway, "generateStore");
    await renderWorkspace(harness);
    await userEvent.type(requestBox(), "tienda de tecnología oscura");
    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    await screen.findByRole("heading", { level: 2, name: "Last change" });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("does not send a request that is too short and says what to do", async () => {
    const harness = await demoHarness();
    const spy = vi.spyOn(harness.gateway, "generateStore");
    await renderWorkspace(harness);
    await userEvent.type(requestBox(), "ab");
    await userEvent.click(buildButton());
    expect(spy).not.toHaveBeenCalled();
    expect(screen.getByText("Write at least 3 characters so the assistant has something to build from.")).toBeInTheDocument();
  });

  it("fills the field from an example written in the language of the screen", async () => {
    await renderWorkspace(await demoHarness());
    await userEvent.click(screen.getByRole("button", { name: PERFUME_EXAMPLE }));
    expect(requestBox()).toHaveValue(PERFUME_EXAMPLE);
  });

  it("keeps a typed request when the page is opened again in this session", async () => {
    const harness = await demoHarness();
    const { unmount } = await renderWorkspace(harness);
    await userEvent.type(requestBox(), "relojes de lujo");
    unmount();
    await renderWorkspace(harness);
    expect(requestBox()).toHaveValue("relojes de lujo");
  });
});

describe("states of a build", () => {
  it("blocks the controls and keeps the previous store visible while a build runs", async () => {
    await renderWorkspace(await demoHarness(300));
    await buildWith(PERFUME_REQUEST);

    expect(await screen.findByText("Building your store")).toBeInTheDocument();
    expect(screen.getByText("Your text is kept while we build.")).toBeInTheDocument();
    expect(requestBox()).toBeDisabled();
    // While loading, the button also carries the spinner's "Loading" label. It refuses clicks without being
    // disabled, which would drop the keyboard focus.
    expect(screen.getByRole("button", { name: /Build my store/ })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("button", { name: PERFUME_EXAMPLE })).toBeDisabled();
    expect(screen.getByRole("region", { name: /Store preview/ })).toBeInTheDocument();
    await screen.findByRole("heading", { level: 2, name: "Last change" }, { timeout: 3000 });
  });

  it("says plainly when the safe template was used, and offers a retry with the same request", async () => {
    const harness = await demoHarness(0, { generator: () => ({ not: "a store" }) });
    const spy = vi.spyOn(harness.gateway, "generateStore");
    await renderWorkspace(harness);
    await buildWith(PERFUME_REQUEST);

    expect(await screen.findByText("The request could not be turned into a store")).toBeInTheDocument();
    expect(screen.getByText(/A safe template was used instead/)).toBeInTheDocument();
    expect(requestBox()).toHaveValue(PERFUME_REQUEST);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(2));
    expect(spy.mock.calls[1]?.[0].prompt).toBe(PERFUME_REQUEST);
  });

  it("keeps the previous store and the typed text when the assistant is unavailable", async () => {
    const harness = await demoHarness();
    harness.failures.generateStore = { code: "AI_UNAVAILABLE" };
    await renderWorkspace(harness);
    await buildWith(PERFUME_REQUEST);

    expect(await screen.findByRole("alert")).toHaveTextContent("The assistant is unavailable");
    expect(requestBox()).toHaveValue(PERFUME_REQUEST);
    expect(screen.getByRole("region", { name: /Store preview/ })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2, name: "Last change" })).toBeNull();
  });

  it("reports being offline in plain words", async () => {
    const harness = await demoHarness();
    harness.failures.generateStore = { code: "NETWORK" };
    await renderWorkspace(harness);
    await buildWith(PERFUME_REQUEST);
    expect(await screen.findByRole("alert")).toHaveTextContent("You appear to be offline");
  });

  it("sends the visitor to sign in and keeps the request for the return", async () => {
    const harness = await demoHarness();
    harness.failures.generateStore = { code: "UNAUTHENTICATED" };
    await renderWorkspace(harness);
    await buildWith(PERFUME_REQUEST);
    expect(await screen.findByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login?next=%2Fbuilder");
    expect(requestBox()).toHaveValue(PERFUME_REQUEST);
  });

  it("shows a live countdown after a rate limit and enables the button when it ends", async () => {
    const harness = await demoHarness();
    harness.failures.generateStore = { code: "RATE_LIMITED", retryAfter: 2 };
    await renderWorkspace(harness);
    await buildWith(PERFUME_REQUEST);

    expect(await screen.findByRole("alert")).toHaveTextContent("You have reached the request limit");
    expect(buildButton()).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent(/0:0[12]/);

    harness.failures.generateStore = undefined;
    await waitFor(() => expect(buildButton()).toBeEnabled(), { timeout: 4000 });
    expect(screen.getByRole("alert")).toHaveTextContent("You can send another request now");
  });

  it("offers the latest version after a conflict and keeps the typed text", async () => {
    const harness = await demoHarness();
    harness.failures.generateStore = { code: "CONFLICT" };
    await renderWorkspace(harness);
    await buildWith(PERFUME_REQUEST);

    expect(await screen.findByRole("alert")).toHaveTextContent("The store changed in another tab");
    harness.failures.generateStore = undefined;
    await userEvent.click(screen.getByRole("button", { name: "Load the latest version" }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(requestBox()).toHaveValue(PERFUME_REQUEST);
    expect(screen.getByText("Draft saved")).toBeInTheDocument();
  });

  it("refuses a store whose products are not in the catalogue, and keeps the one on screen", async () => {
    const harness = await demoHarness();
    const real = harness.gateway;
    const gateway: StorefrontGateway = {
      ...real,
      async generateStore(input) {
        const result = await real.generateStore(input);
        if (!result.ok) return result;
        const broken: StoreSnapshot = {
          ...result.data.revision.snapshot,
          sections: result.data.revision.snapshot.sections.map((section) =>
            section.type === "ProductGrid"
              ? { ...section, props: { ...section.props, filter: "featured" as const, featuredProductIds: ["not-in-catalogue"] } }
              : section,
          ),
        };
        return { ok: true, data: { ...result.data, revision: { ...result.data.revision, snapshot: broken } } };
      },
    };
    await renderWorkspace({ ...harness, gateway });
    await buildWith(PERFUME_REQUEST);
    expect(await screen.findByText("The new store did not pass our checks")).toBeInTheDocument();
    expect(requestBox()).toHaveValue(PERFUME_REQUEST);
    // The gateway kept that version, and the editor reads it a moment later. It is still not shown as a result.
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(screen.queryByRole("heading", { level: 2, name: "Last change" })).toBeNull();
  });

  it("drops an answer that arrives after the page was left, without warnings", async () => {
    const harness = await demoHarness(120);
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const { unmount } = await renderWorkspace(harness);
    await buildWith(PERFUME_REQUEST);
    unmount();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 250));
    });
    expect(errors).not.toHaveBeenCalled();
  });
});

describe("views", () => {
  it("switches the preview between phone and desktop", async () => {
    await renderWorkspace(await demoHarness());
    expect(screen.getByRole("button", { name: "Desktop" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "Phone" }));
    expect(screen.getByRole("button", { name: "Phone" })).toHaveAttribute("aria-pressed", "true");
    expect(document.querySelector('[data-store-canvas][data-device="phone"]')).not.toBeNull();
  });

  it("offers to import the supplier catalogue when the store has no products", async () => {
    const harness = await demoHarness();
    await harness.gateway.signOut();
    await harness.gateway.signUp({ email: "new.seller@example.com", password: "a-new-password" });
    const created = await harness.gateway.createStore({ name: "Nueva tienda" });
    if (!created.ok) throw new Error("store not created");
    await renderWorkspace({ ...harness, store: created.data });

    expect(await screen.findByText("Your store has no products yet")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Import supplier catalogue" }));
    expect(await screen.findByText("Supplier catalogue imported")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Your store has no products yet")).toBeNull());
  });
});

describe("a draft that features products no longer for sale", () => {
  // A saved draft features two products, then one is removed and the other loses its price.
  async function brokenDraftHarness(): Promise<Harness> {
    const storage = createMemoryStorage();
    const gateway = createMockGateway({ storage, latencyMs: 0 });
    await gateway.startDemo();
    const mine = await gateway.getMyStore();
    if (!mine.ok || mine.data === null) throw new Error("store missing");
    const store = mine.data;
    const imported = await gateway.importCatalog(store.id);
    const revisions = await gateway.listRevisions(store.id);
    if (!imported.ok || !revisions.ok) throw new Error("demo data missing");
    const [gone, unpriced] = imported.data;
    const draft = revisions.data.find((revision) => revision.id === store.draftRevId);
    if (!draft || !gone || !unpriced) throw new Error("demo data missing");
    const sections = draft.snapshot.sections.map((section) =>
      section.type === "ProductGrid"
        ? { ...section, props: { ...section.props, filter: "featured" as const, featuredProductIds: [gone.id, unpriced.id] } }
        : section,
    );
    const saved = await gateway.saveRevision({
      storeId: store.id,
      parentRevId: store.draftRevId,
      snapshot: { ...draft.snapshot, sections },
      message: "Feature two",
    });
    if (!saved.ok) throw new Error("save failed");
    const state = JSON.parse(storage.getItem(MOCK_STORAGE_KEY) ?? "null") as { products: { id: string; price: number }[] };
    state.products = state.products.filter((product) => product.id !== gone.id);
    for (const product of state.products) if (product.id === unpriced.id) product.price = 0;
    storage.setItem(MOCK_STORAGE_KEY, JSON.stringify(state));
    const after = await gateway.getMyStore();
    if (!after.ok || after.data === null) throw new Error("store missing");
    return { gateway, failures: {}, store: after.data };
  }

  it("opens, says what is wrong in plain words, and building again fixes it", async () => {
    const harness = await brokenDraftHarness();
    const products = await harness.gateway.listProducts(harness.store.id);
    const unpriced = products.ok ? products.data.find((product) => product.price === 0) : undefined;
    await renderWorkspace(harness);
    // The preview shows what a visitor sees, so the product without a price is not in it.
    expect(screen.queryByRole("heading", { level: 3, name: unpriced?.title, hidden: true })).toBeNull();
    expect(screen.getAllByRole("heading", { level: 3, hidden: true }).length).toBeGreaterThan(0);
    expect(screen.getByText("Some featured products are not for sale")).toBeInTheDocument();
    expect(screen.getByText(/1 is no longer in your catalogue/)).toBeInTheDocument();
    expect(screen.getByText(/1 has no price yet/)).toBeInTheDocument();
    await buildWith(PERFUME_REQUEST);
    expect(await screen.findByRole("heading", { level: 2, name: "Last change" })).toBeInTheDocument();
    expect(screen.queryByText("Some featured products are not for sale")).toBeNull();
  });
});
