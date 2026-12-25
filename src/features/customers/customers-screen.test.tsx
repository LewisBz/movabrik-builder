import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui";
import type { GatewayError, Order, Result, Store, StoreCustomer, StorefrontGateway } from "@/contract";
import { GatewayProvider } from "@/features/gateway/provider";
import { CurrentStoreProvider } from "@/features/shell/current-store";
import type { Language } from "@/i18n/language";
import { PageLanguage } from "@/i18n/language-context";
import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";
import { CustomersScreen } from "./customers-screen";

const address = { search: "" };
vi.mock("next/navigation", () => ({
  usePathname: () => "/orders/customers",
  useSearchParams: () => new URLSearchParams(address.search),
}));

beforeEach(() => {
  address.search = "";
  window.localStorage.clear();
  window.history.replaceState(null, "", "/orders/customers");
});
afterEach(() => {
  vi.restoreAllMocks();
  delete (window as { matchMedia?: unknown }).matchMedia;
});

// Customers are built from the real contract shape, with the dates relative to the real clock.
const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

function customer(overrides: Partial<StoreCustomer> & { readonly id: string }): StoreCustomer {
  return {
    name: "Customer",
    phone: "3001234567",
    address: "Calle 10 # 5-20",
    city: "Bogotá",
    orderCount: 1,
    totalOrdered: 100_000,
    lastOrderAt: hoursAgo(1),
    ...overrides,
  };
}

const ana = customer({ id: "cus-ana", name: "Ana Pérez", phone: "3001234567", city: "Bogotá", orderCount: 3, totalOrdered: 900_000, lastOrderAt: hoursAgo(1) });
const luis = customer({ id: "cus-luis", name: "Luis Gómez", phone: "3109876543", address: "Carrera 7 # 32-10", city: "Medellín", orderCount: 1, totalOrdered: 294_400, lastOrderAt: hoursAgo(2) });
const zoe = customer({ id: "cus-zoe", name: "Zoe Rojas", phone: "3205550000", city: "Cali", orderCount: 2, totalOrdered: 1_200_000, lastOrderAt: hoursAgo(3) });
const CUSTOMERS = [ana, luis, zoe];

function manyCustomers(count: number): StoreCustomer[] {
  return Array.from({ length: count }, (_, index) =>
    index === 0 ? ana : customer({ id: `cus-${index}`, name: `Cliente ${index}`, phone: `3${String(index).padStart(9, "0")}`, lastOrderAt: hoursAgo(10 + index) }),
  );
}

// The orders of the store. Ana has two of them, written with and without the country code.
function orderOf(id: string, number: string, phone: string, hoursBefore: number, total: number): Order {
  return {
    id,
    number,
    storeId: "store-1",
    items: [{ productId: "p1", title: "Amber oud 50 ml", quantity: 1, unitPrice: total, unitCost: 0 }],
    total,
    margin: 0,
    customer: { name: "Ana Pérez", phone, address: "Calle 10 # 5-20", city: "Bogotá", notes: "" },
    status: "NEW",
    createdAt: hoursAgo(hoursBefore),
  };
}

const ORDERS = [
  orderOf("ord-ana-1", "ORD-000011", "+57 300 123 4567", 1, 500_000),
  orderOf("ord-ana-2", "ORD-000012", "3001234567", 48, 400_000),
  orderOf("ord-luis-1", "ORD-000013", "3109876543", 2, 294_400),
];

interface SetupOptions {
  readonly orders?: Order[] | GatewayError;
  readonly published?: boolean;
  readonly language?: Language;
}

interface Setup {
  readonly store: Store;
  readonly gateway: StorefrontGateway;
  readonly listCustomers: ReturnType<typeof vi.fn<(storeId: string) => Promise<Result<StoreCustomer[]>>>>;
  readonly listOrders: ReturnType<typeof vi.fn<(storeId: string) => Promise<Result<Order[]>>>>;
}

async function demoGateway(): Promise<{ gateway: StorefrontGateway; store: Store }> {
  const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
  await gateway.startDemo();
  const mine = await gateway.getMyStore();
  if (!mine.ok || mine.data === null) throw new Error("store missing");
  return { gateway, store: mine.data };
}

function mount(gateway: StorefrontGateway, language: Language) {
  render(
    <GatewayProvider gateway={gateway}>
      <CurrentStoreProvider>
        <ToastProvider>
          <PageLanguage language={language}>
            <CustomersScreen />
          </PageLanguage>
        </ToastProvider>
      </CurrentStoreProvider>
    </GatewayProvider>,
  );
}

async function setup(customers: StoreCustomer[] | GatewayError, options: SetupOptions = {}): Promise<Setup> {
  const { gateway, store } = await demoGateway();
  const listCustomers = vi.fn<(storeId: string) => Promise<Result<StoreCustomer[]>>>(async () =>
    Array.isArray(customers) ? { ok: true, data: structuredClone(customers) } : { ok: false, error: customers },
  );
  vi.spyOn(gateway, "listCustomers").mockImplementation(listCustomers);
  const orders = options.orders ?? ORDERS;
  const listOrders = vi.fn<(storeId: string) => Promise<Result<Order[]>>>(async () =>
    Array.isArray(orders) ? { ok: true, data: structuredClone(orders) } : { ok: false, error: orders },
  );
  vi.spyOn(gateway, "listOrders").mockImplementation(listOrders);
  if (options.published === true) {
    vi.spyOn(gateway, "getMyStore").mockResolvedValue({ ok: true, data: { ...store, publishedRevId: "rev-live" } });
  }
  const language = options.language ?? "en";
  mount(gateway, language);
  await screen.findByRole("heading", { name: language === "es" ? "Clientes" : "Customers" });
  await waitFor(() => expect(screen.queryByLabelText(/Loading customers|Cargando clientes/)).not.toBeInTheDocument());
  const shown = options.published === true ? { ...store, publishedRevId: "rev-live" } : store;
  return { store: shown, gateway, listCustomers, listOrders };
}

// The table on a wide screen, or the rows on a phone: both are named "Customers".
const list = () => screen.getByRole("table", { name: "Customers" });
const rowsOf = () => within(list()).getAllByRole("row").slice(1);
const nameButton = (name: string) => screen.getByRole("button", { name: new RegExp(name) });

describe("list", () => {
  it("shows the latest buyer first, with orders, total ordered, last order and the returning mark", async () => {
    await setup(CUSTOMERS);
    expect(rowsOf()).toHaveLength(3);
    const first = within(rowsOf()[0]!);
    expect(first.getByRole("button", { name: /Ana Pérez/ })).toBeInTheDocument();
    expect(first.getByText("Bogotá")).toBeInTheDocument();
    expect(first.getByText("Returning")).toBeInTheDocument();
    expect(within(rowsOf()[1]!).queryByText("Returning")).not.toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Total ordered" })).toBeInTheDocument();
    expect(within(rowsOf()[0]!).getAllByRole("cell")[3]).toHaveTextContent("900,000");
  });

  it("shows the count, the returning customers and the total ordered in the currency", async () => {
    await setup(CUSTOMERS);
    const summary = screen.getByText("Total ordered, COP").closest("dl") as HTMLElement;
    expect(within(summary).getByText("Customers").nextElementSibling).toHaveTextContent("3");
    expect(within(summary).getByText("Returning").nextElementSibling).toHaveTextContent("2");
    expect(within(summary).getByText("Total ordered, COP").nextElementSibling).toHaveTextContent("2,394,400");
  });

  it("opens a customer when the whole row is clicked, not only the name", async () => {
    await setup(CUSTOMERS);
    await userEvent.click(within(rowsOf()[1]!).getAllByRole("cell")[2]!);
    expect(window.location.search).toBe("?customer=cus-luis");
    expect(screen.getByRole("complementary", { name: "Luis Gómez" })).toBeInTheDocument();
  });

  it("shows the first fifty customers, with a button for more", async () => {
    await setup(manyCustomers(60));
    expect(rowsOf()).toHaveLength(50);
    expect(screen.getByText("Showing 50 of 60")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show 10 more" }));
    expect(rowsOf()).toHaveLength(60);
  });

  it("shows one compact row per customer on a phone", async () => {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: (query: string) => ({ matches: true, media: query, addEventListener: () => {}, removeEventListener: () => {} }),
    });
    await setup(CUSTOMERS);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    const rows = within(screen.getByRole("list", { name: "Customers" })).getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent("Ana Pérez");
    expect(rows[0]).toHaveTextContent("Returning");
    expect(rows[0]).toHaveTextContent("900,000");
  });
});

describe("search and sort", () => {
  it("filters by name, city and phone, and keeps the text out of the address", async () => {
    await setup(CUSTOMERS);
    await userEvent.type(screen.getByRole("searchbox", { name: "Search customers" }), "medellin");
    expect(rowsOf()).toHaveLength(1);
    expect(rowsOf()[0]).toHaveTextContent("Luis Gómez");
    expect(window.location.search).toBe("");
    await userEvent.clear(screen.getByRole("searchbox", { name: "Search customers" }));
    await userEvent.type(screen.getByRole("searchbox", { name: "Search customers" }), "320 555");
    expect(rowsOf()).toHaveLength(1);
    expect(rowsOf()[0]).toHaveTextContent("Zoe Rojas");
  });

  it("says so when no customer matches, and clears the search from there", async () => {
    await setup(CUSTOMERS);
    await userEvent.type(screen.getByRole("searchbox", { name: "Search customers" }), "zebra");
    expect(screen.getByRole("heading", { name: "No customers match" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(rowsOf()).toHaveLength(3);
  });

  it("sorts by the most ordered and by the most orders", async () => {
    await setup(CUSTOMERS);
    const sort = screen.getByRole("combobox", { name: "Sort customers" });
    await userEvent.selectOptions(sort, "Most ordered");
    expect(rowsOf().map((row) => row.textContent?.match(/Ana Pérez|Luis Gómez|Zoe Rojas/)?.[0])).toEqual(["Zoe Rojas", "Ana Pérez", "Luis Gómez"]);
    await userEvent.selectOptions(sort, "Most orders");
    expect(rowsOf().map((row) => row.textContent?.match(/Ana Pérez|Luis Gómez|Zoe Rojas/)?.[0])).toEqual(["Ana Pérez", "Zoe Rojas", "Luis Gómez"]);
    await userEvent.selectOptions(sort, "Latest order");
    expect(rowsOf()[0]).toHaveTextContent("Ana Pérez");
  });
});

describe("states", () => {
  it("shows a loading outline until the customers arrive", async () => {
    const { gateway } = await demoGateway();
    let answer: (value: Result<StoreCustomer[]>) => void = () => {};
    vi.spyOn(gateway, "listCustomers").mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    mount(gateway, "en");
    expect(await screen.findByRole("status", { name: "Loading customers" })).toBeInTheDocument();
    await act(async () => answer({ ok: true, data: CUSTOMERS }));
    await screen.findByRole("table", { name: "Customers" });
    expect(screen.queryByRole("status", { name: "Loading customers" })).not.toBeInTheDocument();
  });

  it("explains an empty store and links to publishing", async () => {
    await setup([]);
    expect(screen.getByRole("heading", { name: "No customers yet" })).toBeInTheDocument();
    expect(screen.getByText("Everyone who orders in your store appears here with their orders and how to reach them.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Publish your store" })).toHaveAttribute("href", "/builder");
  });

  it("opens the public store of an empty store that is published", async () => {
    const { store } = await setup([], { published: true });
    expect(screen.getByRole("link", { name: "Open your public store" })).toHaveAttribute("href", `/s/${store.slug}`);
    expect(screen.queryByRole("link", { name: "Publish your store" })).not.toBeInTheDocument();
  });

  it("shows an error with a retry, and loads the customers when it is tried again", async () => {
    const { listCustomers } = await setup({ code: "NETWORK" });
    expect(await screen.findByRole("heading", { name: "The customers could not be loaded" })).toBeInTheDocument();
    expect(screen.getByText("Check your connection and try again.")).toBeInTheDocument();
    listCustomers.mockResolvedValue({ ok: true, data: structuredClone(CUSTOMERS) });
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("table", { name: "Customers" })).toBeInTheDocument();
    expect(rowsOf()).toHaveLength(3);
  });

  it("asks to sign in again when the session has ended, and shows no switch", async () => {
    await setup({ code: "UNAUTHENTICATED" });
    expect(await screen.findByRole("heading", { name: "You are signed out" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login?next=%2Forders%2Fcustomers");
    expect(screen.queryByRole("navigation", { name: "Orders views" })).not.toBeInTheDocument();
  });

  it("shows the switch with Customers as the current view", async () => {
    await setup(CUSTOMERS);
    const views = screen.getByRole("navigation", { name: "Orders views" });
    expect(within(views).getByRole("link", { name: "Customers" })).toHaveAttribute("aria-current", "page");
    expect(within(views).getByRole("link", { name: "Orders" })).toHaveAttribute("href", "/orders");
  });
});

describe("panel", () => {
  it("opens a customer in a panel with the address, and closes it with its button", async () => {
    await setup(CUSTOMERS);
    await userEvent.click(nameButton("Ana Pérez"));
    expect(window.location.search).toBe("?customer=cus-ana");
    expect(screen.getByRole("complementary", { name: "Ana Pérez" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("complementary", { name: "Ana Pérez" })).not.toBeInTheDocument());
    expect(window.location.search).toBe("");
  });

  it("closes with Escape and gives the focus back to the row", async () => {
    await setup(CUSTOMERS);
    await userEvent.click(nameButton("Ana Pérez"));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("complementary", { name: "Ana Pérez" })).not.toBeInTheDocument());
    expect(document.getElementById("customer-row-cus-ana")).toHaveFocus();
  });

  it("closes with Back, as the history entry of the panel", async () => {
    await setup(CUSTOMERS);
    await userEvent.click(nameButton("Luis Gómez"));
    expect(screen.getByRole("complementary", { name: "Luis Gómez" })).toBeInTheDocument();
    await act(async () => window.history.back());
    await waitFor(() => expect(screen.queryByRole("complementary", { name: "Luis Gómez" })).not.toBeInTheDocument());
  });

  it("says so when the address names a customer this store does not have, and goes back to the list", async () => {
    window.history.replaceState(null, "", "/orders/customers?customer=someone-else");
    address.search = "customer=someone-else";
    await setup(CUSTOMERS);
    expect(screen.getByRole("heading", { name: "Customer not found" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Back to customers" }));
    expect(screen.queryByRole("heading", { name: "Customer not found" })).not.toBeInTheDocument();
    expect(window.location.search).toBe("");
  });

  it("shows the figures of the customer, and the details of the latest order", async () => {
    await setup(CUSTOMERS);
    await userEvent.click(nameButton("Ana Pérez"));
    const panel = screen.getByRole("complementary", { name: "Ana Pérez" });
    expect(within(panel).getByText("Last order", { exact: false })).toBeInTheDocument();
    expect(within(panel).getByText("Average per order").nextElementSibling).toHaveTextContent("300,000");
    expect(within(panel).getByText("Total ordered").nextElementSibling).toHaveTextContent("900,000");
    expect(within(panel).getByText("These are the details of the latest order.")).toBeInTheDocument();
    expect(within(panel).getByText("Calle 10 # 5-20")).toBeInTheDocument();
  });

  it("lists the orders of this customer, newest first, each linked to its order", async () => {
    await setup(CUSTOMERS);
    await userEvent.click(nameButton("Ana Pérez"));
    const panel = screen.getByRole("complementary", { name: "Ana Pérez" });
    const first = await within(panel).findByRole("link", { name: "ORD-000011" });
    expect(first).toHaveAttribute("href", "/orders?order=ord-ana-1");
    expect(within(panel).getByRole("link", { name: "ORD-000012" })).toHaveAttribute("href", "/orders?order=ord-ana-2");
    expect(within(panel).queryByRole("link", { name: "ORD-000013" })).not.toBeInTheDocument();
  });

  it("says when the orders of the customer fail, and the rest of the panel stays usable", async () => {
    await setup(CUSTOMERS, { orders: { code: "NETWORK" } });
    await userEvent.click(nameButton("Ana Pérez"));
    const panel = screen.getByRole("complementary", { name: "Ana Pérez" });
    expect(await within(panel).findByText("The orders of this customer could not be loaded.")).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "Message on WhatsApp" })).toBeInTheDocument();
    expect(within(panel).getByText("Total ordered")).toBeInTheDocument();
  });

  it("retries the orders of the customer from the panel", async () => {
    const { listOrders } = await setup(CUSTOMERS, { orders: { code: "NETWORK" } });
    await userEvent.click(nameButton("Ana Pérez"));
    const panel = screen.getByRole("complementary", { name: "Ana Pérez" });
    await within(panel).findByText("The orders of this customer could not be loaded.");
    listOrders.mockResolvedValue({ ok: true, data: structuredClone(ORDERS) });
    await userEvent.click(within(panel).getByRole("button", { name: "Try again" }));
    expect(await within(panel).findByRole("link", { name: "ORD-000011" })).toBeInTheDocument();
  });

  it("opens an empty chat on WhatsApp, and calls the customer", async () => {
    await setup(CUSTOMERS);
    await userEvent.click(nameButton("Ana Pérez"));
    const panel = screen.getByRole("complementary", { name: "Ana Pérez" });
    expect(within(panel).getByRole("link", { name: "Message on WhatsApp" })).toHaveAttribute("href", "https://wa.me/573001234567");
    expect(within(panel).getByRole("link", { name: "Call" })).toHaveAttribute("href", "tel:+573001234567");
  });

  it("offers copying and no chat when the phone cannot be read", async () => {
    await setup([customer({ id: "cus-odd", name: "Odd Phone", phone: "call me", orderCount: 1 })]);
    await userEvent.click(nameButton("Odd Phone"));
    const panel = screen.getByRole("complementary", { name: "Odd Phone" });
    expect(within(panel).queryByRole("link", { name: "Message on WhatsApp" })).not.toBeInTheDocument();
    expect(within(panel).getByText("Copy the phone and message the customer yourself.", { exact: false })).toBeInTheDocument();
    expect(within(panel).getByRole("button", { name: "Copy phone" })).toBeInTheDocument();
  });
});

describe("in Spanish", () => {
  it("writes the title, the switch, the figures and the list with numbers in Spanish", async () => {
    await setup(manyCustomers(60), { language: "es" });
    expect(screen.getByRole("heading", { name: "Clientes" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Vistas de pedidos" })).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Buscar clientes" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Ordenar clientes" })).toBeInTheDocument();
    const summary = screen.getByText("Total comprado, COP").closest("dl") as HTMLElement;
    expect(within(summary).getByText("Recurrentes").nextElementSibling).toHaveTextContent("1");
    expect(screen.getByText("Mostrando 50 de 60")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mostrar 10 más" })).toBeInTheDocument();
    expect(screen.getAllByText("Recurrente")).toHaveLength(1);
  });

  it("writes the empty state of a store without customers", async () => {
    await setup([], { language: "es" });
    expect(screen.getByRole("heading", { name: "Aún no hay clientes" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Publicar tu tienda" })).toBeInTheDocument();
  });

  it("writes the panel of a customer in Spanish", async () => {
    await setup(CUSTOMERS, { language: "es" });
    await userEvent.click(nameButton("Ana Pérez"));
    const panel = screen.getByRole("complementary", { name: "Ana Pérez" });
    expect(within(panel).getByRole("link", { name: "Escribir por WhatsApp" })).toBeInTheDocument();
    expect(within(panel).getByText("Promedio por pedido")).toBeInTheDocument();
    expect(within(panel).getByRole("heading", { name: "Pedidos de este cliente" })).toBeInTheDocument();
    expect(await within(panel).findByRole("link", { name: "ORD-000011" })).toBeInTheDocument();
  });
});
