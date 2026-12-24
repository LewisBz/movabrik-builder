import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui";
import type { GatewayError, Order, Result, Store, StorefrontGateway } from "@/contract";
import { GatewayProvider } from "@/features/gateway/provider";
import { CurrentStoreProvider } from "@/features/shell/current-store";
import type { Language } from "@/i18n/language";
import { PageLanguage } from "@/i18n/language-context";
import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";
import { OrdersScreen } from "./orders-screen";

const address = { search: "" };
vi.mock("next/navigation", () => ({
  usePathname: () => "/orders",
  useSearchParams: () => new URLSearchParams(address.search),
}));

beforeEach(() => {
  address.search = "";
  window.localStorage.clear();
  window.history.replaceState(null, "", "/orders");
});
afterEach(() => vi.restoreAllMocks());

// Orders are built from the real contract shape. The newest one is one hour old.
// Relative to the real clock, so a period such as "30 days" holds them whenever the tests run.
const LATEST = Date.now() - 60 * 60_000;
function order(index: number, overrides: Partial<Order> = {}): Order {
  const createdAt = new Date(LATEST - index * 60_000).toISOString();
  return {
    id: `order-${index}`,
    number: `ORD-${String(index + 1).padStart(6, "0")}`,
    storeId: "store-1",
    items: [{ productId: "p1", title: "Amber oud 50 ml", quantity: 2, unitPrice: 147_200, unitCost: 92_000 }],
    total: 294_400,
    margin: 110_400,
    customer: { name: `Customer ${index}`, phone: "300 123 4567", address: "Calle 10 # 5-20", city: "Medellín", notes: "" },
    status: "NEW",
    createdAt,
    ...overrides,
  };
}

interface Setup {
  readonly store: Store;
  readonly gateway: StorefrontGateway;
  readonly listOrders: ReturnType<typeof vi.fn<(storeId: string) => Promise<Result<Order[]>>>>;
}

async function setup(orders: Order[] | GatewayError, prepare?: (gateway: StorefrontGateway) => Promise<void>, language: Language = "en"): Promise<Setup> {
  const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
  await gateway.startDemo();
  const mine = await gateway.getMyStore();
  if (!mine.ok || mine.data === null) throw new Error("store missing");
  const listOrders = vi.fn<(storeId: string) => Promise<Result<Order[]>>>(async () =>
    Array.isArray(orders) ? { ok: true, data: structuredClone(orders) } : { ok: false, error: orders },
  );
  vi.spyOn(gateway, "listOrders").mockImplementation(listOrders);
  await prepare?.(gateway);
  render(
    <GatewayProvider gateway={gateway}>
      <CurrentStoreProvider>
        <ToastProvider>
          <PageLanguage language={language}>
            <OrdersScreen />
          </PageLanguage>
        </ToastProvider>
      </CurrentStoreProvider>
    </GatewayProvider>,
  );
  await screen.findByRole("heading", { name: language === "es" ? "Pedidos" : "Orders" });
  await waitFor(() => expect(screen.queryByLabelText(/Loading orders|Cargando pedidos/)).not.toBeInTheDocument());
  return { store: mine.data, gateway, listOrders };
}

// The table on a wide screen, or the rows on a phone: both are named "Orders".
const list = () => screen.getByRole("table", { name: "Orders" });
const rowsOf = () => within(list()).getAllByRole("row").slice(1);

describe("orders summary", () => {
  it("shows the count, sales, profit and average margin from the stored orders", async () => {
    await setup([
      order(0, { total: 100_000, margin: 40_000 }),
      order(1, { total: 300_000, margin: 30_000 }),
    ]);
    const summary = screen.getByText("Avg. margin").closest("dl") as HTMLElement;
    expect(within(summary).getByText("Orders").nextElementSibling).toHaveTextContent("2");
    expect(within(summary).getByText("Sales, COP").nextElementSibling).toHaveTextContent("400,000");
    expect(within(summary).getByText("Profit, COP").nextElementSibling).toHaveTextContent("70,000");
    expect(within(summary).getByText("Avg. margin").nextElementSibling).toHaveTextContent("17.5%");
  });

  it("uses the margin of each order, not the price of its product today", async () => {
    await setup([order(0, { total: 100_000, margin: 10_000 })]);
    expect(within(rowsOf()[0]!).getByText("10.0%")).toBeInTheDocument();
  });
});

describe("list", () => {
  it("shows the newest orders first and at most fifty, with a button for more", async () => {
    const orders = Array.from({ length: 120 }, (_, index) => order(index));
    await setup(orders);
    expect(rowsOf()).toHaveLength(50);
    expect(rowsOf()[0]).toHaveTextContent("ORD-000001");
    expect(screen.getByText("Showing 50 of 120")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show 50 more" }));
    expect(rowsOf()).toHaveLength(100);
    await userEvent.click(screen.getByRole("button", { name: "Show 20 more" }));
    expect(rowsOf()).toHaveLength(120);
  });

  it("writes the items in short with the number of further lines", async () => {
    const second = { productId: "p2", title: "Citrus veil", quantity: 1, unitPrice: 113_600, unitCost: 71_000 };
    await setup([order(0, { items: [order(0).items[0]!, second] })]);
    expect(within(rowsOf()[0]!).getByText("2 x Amber oud 50 ml + 1 more")).toBeInTheDocument();
  });
});

describe("search", () => {
  it("filters by number, customer and product, and keeps the text out of the address", async () => {
    await setup([order(0, { customer: { ...order(0).customer, name: "María Pérez" } }), order(1)]);
    await userEvent.type(screen.getByRole("searchbox", { name: "Search orders" }), "maria");
    expect(rowsOf()).toHaveLength(1);
    expect(window.location.search).toBe("");
    await userEvent.clear(screen.getByRole("searchbox", { name: "Search orders" }));
    await userEvent.type(screen.getByRole("searchbox", { name: "Search orders" }), "zebra");
    expect(screen.getByRole("heading", { name: "No orders match" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(rowsOf()).toHaveLength(2);
  });
});

describe("period", () => {
  it("keeps the chosen period in the address", async () => {
    await setup([order(0)]);
    await userEvent.click(screen.getByRole("button", { name: "30 days" }));
    expect(window.location.search).toBe("?period=30d");
    expect(screen.getByRole("button", { name: "30 days" })).toHaveAttribute("aria-pressed", "true");
  });

  it("reads the period from the address on a reload", async () => {
    window.history.replaceState(null, "", "/orders?period=30d");
    address.search = "period=30d";
    await setup([order(0, { createdAt: new Date(Date.UTC(2020, 0, 1)).toISOString() }), order(1)]);
    expect(screen.getByRole("button", { name: "30 days" })).toHaveAttribute("aria-pressed", "true");
    expect(rowsOf()).toHaveLength(1);
  });
});

describe("order detail", () => {
  it("opens from the list, puts the order in the address and closes with Escape", async () => {
    await setup([order(0)]);
    await userEvent.click(screen.getByRole("button", { name: "ORD-000001" }));
    expect(window.location.search).toBe("?order=order-0");
    const panel = screen.getByRole("complementary", { name: "ORD-000001" });
    expect(within(panel).getByText("Cash on delivery")).toBeInTheDocument();
    expect(within(panel).getByText("Calle 10 # 5-20")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("complementary", { name: "ORD-000001" })).not.toBeInTheDocument();
  });

  it("says so when the address names an order this store does not have", async () => {
    window.history.replaceState(null, "", "/orders?order=someone-else");
    address.search = "order=someone-else";
    await setup([order(0)]);
    expect(screen.getByRole("heading", { name: "Order not found" })).toBeInTheDocument();
  });

  // Publishes the store with a draft in the given language, or makes its public page fail to load.
  async function publishedIn(gateway: StorefrontGateway, language: "es" | "en" | null) {
    const mine = await gateway.getMyStore();
    if (!mine.ok || mine.data === null) throw new Error("store missing");
    const { id: storeId, draftRevId } = mine.data;
    const revisions = await gateway.listRevisions(storeId);
    const draft = revisions.ok ? revisions.data.find((revision) => revision.id === draftRevId) : undefined;
    if (draft === undefined) throw new Error("draft missing");
    const snapshot = { ...draft.snapshot, language: language ?? draft.snapshot.language };
    const saved = await gateway.saveRevision({ storeId, parentRevId: draftRevId, snapshot, message: "Store language" });
    if (!saved.ok) throw new Error("not saved");
    const published = await gateway.publishRevision({ storeId, revisionId: saved.data.id });
    if (!published.ok) throw new Error("not published");
    if (language === null) vi.spyOn(gateway, "getPublishedStore").mockResolvedValue({ ok: false, error: { code: "NETWORK" } });
  }
  const chat = () => {
    const url = new URL(screen.getByRole("link", { name: "Message on WhatsApp" }).getAttribute("href") ?? "");
    return { address: url.origin + url.pathname, text: url.searchParams.get("text") };
  };

  it("writes to the customer as the store, in the language of the store", async () => {
    await setup([order(0)], (gateway) => publishedIn(gateway, "es"));
    await userEvent.click(screen.getByRole("button", { name: "ORD-000001" }));
    await waitFor(() => expect(chat().text).toContain("Recibimos tu pedido ORD-000001"));
    expect(chat().address).toBe("https://wa.me/573001234567");
    expect(chat().text).not.toContain("quiero confirmar");
  });

  it("opens an empty chat, never a text in the wrong language, while the language is not known", async () => {
    await setup([order(0)], (gateway) => publishedIn(gateway, null));
    await userEvent.click(screen.getByRole("button", { name: "ORD-000001" }));
    expect(chat()).toEqual({ address: "https://wa.me/573001234567", text: null });
  });

  it("offers copying and no link when the phone cannot be read", async () => {
    await setup([order(0, { customer: { ...order(0).customer, phone: "call me" } })]);
    await userEvent.click(screen.getByRole("button", { name: "ORD-000001" }));
    expect(screen.queryByRole("link", { name: "Message on WhatsApp" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy phone" })).toBeInTheDocument();
  });
});

describe("states", () => {
  it("explains an empty store and links to publishing", async () => {
    await setup([]);
    expect(screen.getByRole("heading", { name: "No orders yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Publish your store" })).toBeInTheDocument();
  });

  it("shows an error with a retry, and keeps the orders already loaded", async () => {
    const { listOrders } = await setup([order(0)]);
    listOrders.mockResolvedValueOnce({ ok: false, error: { code: "NETWORK" } });
    await act(async () => {
      await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    });
    await screen.findByText("The orders could not be refreshed");
    expect(rowsOf()).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.queryByText("The orders could not be refreshed")).not.toBeInTheDocument());
  });

  it("asks to sign in again when the session has ended", async () => {
    await setup({ code: "UNAUTHENTICATED" });
    expect(await screen.findByRole("heading", { name: "You are signed out" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toBeInTheDocument();
  });
});

describe("new orders", () => {
  const first = order(0);
  const newer = order(1, {
    id: "order-new",
    number: "ORD-000099",
    createdAt: new Date(LATEST + 60_000).toISOString(),
    customer: { ...order(0).customer, name: "Zoe New" },
  });

  // The tab comes back to the front: the list is read again in the background.
  async function arrive(listOrders: Setup["listOrders"], data: Order[]) {
    listOrders.mockResolvedValue({ ok: true, data });
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
  }

  function scrollTo(y: number) {
    vi.spyOn(window, "scrollY", "get").mockReturnValue(y);
    act(() => void window.dispatchEvent(new Event("scroll")));
  }

  it("shows the first order of an empty store at once, marked as new and announced", async () => {
    const { listOrders } = await setup([]);
    await arrive(listOrders, [newer]);
    expect(rowsOf()).toHaveLength(1);
    expect(within(rowsOf()[0]!).getByText("New")).toBeInTheDocument();
    expect(screen.getByText("1 new order").closest("[aria-live]")).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Show it" })).not.toBeInTheDocument();
    expect(screen.queryByText("No orders match")).not.toBeInTheDocument();
  });

  it("shows a new order at once to a list nobody is reading", async () => {
    const { listOrders } = await setup([first]);
    await arrive(listOrders, [newer, first]);
    expect(rowsOf()[0]).toHaveTextContent("ORD-000099");
    expect(within(rowsOf()[0]!).getByText("New")).toBeInTheDocument();
  });

  it("waits while the merchant has scrolled, and shows it on return to the top", async () => {
    const { listOrders } = await setup([first]);
    scrollTo(300);
    await arrive(listOrders, [newer, first]);
    expect(rowsOf()).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Show it" })).toBeInTheDocument();
    scrollTo(0);
    expect(rowsOf()).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Show it" })).not.toBeInTheDocument();
  });

  it("waits while an order is open, until it is shown", async () => {
    const { listOrders } = await setup([first]);
    await userEvent.click(screen.getByRole("button", { name: "ORD-000001" }));
    await arrive(listOrders, [newer, first]);
    expect(rowsOf()).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Show it" }));
    expect(rowsOf()[0]).toHaveTextContent("ORD-000099");
  });

  it("holds the list also when the page was opened with an order already in the address", async () => {
    window.history.replaceState(null, "", "/orders?order=order-0");
    address.search = "order=order-0";
    const { listOrders } = await setup([first]);
    await arrive(listOrders, [newer, first]);
    expect(rowsOf()).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Show it" })).toBeInTheDocument();
  });

  it("waits during a search, and showing it clears a search that would hide it", async () => {
    const { listOrders } = await setup([first]);
    await userEvent.type(screen.getByRole("searchbox", { name: "Search orders" }), "Customer 0");
    await arrive(listOrders, [newer, first]);
    expect(rowsOf()).toHaveLength(1);
    expect(screen.getByText(/It does not match your search/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show it" }));
    expect(rowsOf()).toHaveLength(2);
    expect(screen.getByRole("searchbox", { name: "Search orders" })).toHaveValue("");
  });

  it("never says a search found nothing while holding back an order", async () => {
    const { listOrders } = await setup([first]);
    await userEvent.type(screen.getByRole("searchbox", { name: "Search orders" }), "Zoe");
    expect(screen.getByRole("heading", { name: "No orders match" })).toBeInTheDocument();
    await arrive(listOrders, [newer, first]);
    expect(screen.queryByRole("heading", { name: "No orders match" })).not.toBeInTheDocument();
    expect(rowsOf()[0]).toHaveTextContent("ORD-000099");
  });

  it("explains a new order that falls outside the chosen period", async () => {
    window.history.replaceState(null, "", "/orders?period=today");
    address.search = "period=today";
    const { listOrders } = await setup([]);
    const old = order(1, { id: "order-old", createdAt: new Date(Date.UTC(2020, 0, 1)).toISOString() });
    await arrive(listOrders, [old]);
    expect(screen.getByText(/It was not placed in the period you chose/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show it" }));
    expect(rowsOf()).toHaveLength(1);
    expect(screen.queryByText(/period you chose/)).not.toBeInTheDocument();
  });
});

describe("panel actions and figures", () => {
  it("offers the message before the items, and a close button with the usual icon", async () => {
    await setup([order(0)]);
    await userEvent.click(screen.getByRole("button", { name: "ORD-000001" }));
    const panel = screen.getByRole("complementary", { name: "ORD-000001" });
    const message = within(panel).getByRole("link", { name: "Message on WhatsApp" });
    const items = within(panel).getByRole("heading", { name: "Items" });
    expect(message.compareDocumentPosition(items) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(panel).getByRole("button", { name: "Close" }).querySelector("svg")).not.toBeNull();
  });

  it("says how the average margin is worked out", async () => {
    await setup([order(0)]);
    expect(screen.getByText("Average margin is total profit divided by total sales.")).toBeInTheDocument();
  });

  it("asks to sign in again and comes back to the orders", async () => {
    await setup({ code: "UNAUTHENTICATED" });
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login?next=%2Forders");
    expect(screen.queryByRole("button", { name: "Refresh" })).not.toBeInTheDocument();
  });
});

describe("views", () => {
  it("links to the customers of the store, and marks Orders as the current view", async () => {
    await setup([order(0)]);
    const views = screen.getByRole("navigation", { name: "Orders views" });
    expect(within(views).getByRole("link", { name: "Orders" })).toHaveAttribute("aria-current", "page");
    expect(within(views).getByRole("link", { name: "Customers" })).toHaveAttribute("href", "/orders/customers");
  });
});

describe("in Spanish", () => {
  it("writes the title, the refresh button and the counts with numbers in Spanish", async () => {
    await setup(
      Array.from({ length: 120 }, (_, index) => order(index)),
      undefined,
      "es",
    );
    expect(screen.getByRole("button", { name: "Actualizar" })).toBeInTheDocument();
    expect(screen.getByText("Mostrando 50 de 120")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mostrar 50 más" })).toBeInTheDocument();
  });
});
