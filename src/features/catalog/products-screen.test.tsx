import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui";
import type { Product } from "@/contract";
import { GatewayProvider } from "@/features/gateway/provider";
import { CurrentStoreProvider } from "@/features/shell/current-store";
import { leaveOr } from "@/features/shell/leave-guard";
import type { Language } from "@/i18n/language";
import { PageLanguage } from "@/i18n/language-context";
import { samplePhoto } from "@/mocks/sample-photo";
import { gatedDemo } from "@/test/price-gate";
import { ProductsScreen } from "./products-screen";

const address = { search: "" };
vi.mock("next/navigation", () => ({
  usePathname: () => "/products",
  useSearchParams: () => new URLSearchParams(address.search),
}));

// jsdom cannot draw a picture, so the file goes to the gateway as it is.
vi.mock("@/features/photos/prepare-photo", () => ({ preparePhoto: async (file: Blob) => (file.type === "image/webp" ? file : null) }));

beforeEach(() => {
  address.search = "";
  window.sessionStorage.clear();
});
afterEach(() => vi.restoreAllMocks());

const AMBER = "Amber oud 50 ml";
const LAMP = "Brass floor lamp";

async function open(edit?: (products: Product[]) => Product[]) {
  const demo = await gatedDemo(edit);
  render(
    <GatewayProvider gateway={demo.gateway}>
      <CurrentStoreProvider>
        <ToastProvider>
          <ProductsScreen />
        </ToastProvider>
      </CurrentStoreProvider>
    </GatewayProvider>,
  );
  await screen.findByRole("table", { name: "Products" });
  return demo;
}

const priceButton = (title: string) => screen.getByRole("button", { name: new RegExp(`Edit price of ${title}$`) });
const fields = () => screen.getAllByLabelText("Price in COP");
const field = () => screen.getByLabelText("Price in COP");
const rowOf = (title: string) => priceButton(title).closest("tr") as HTMLElement;
const notifications = () => screen.getByRole("region", { name: "Notifications" });

async function edit(title: string, text: string) {
  await userEvent.click(priceButton(title));
  const input = fields().at(-1)!;
  await userEvent.clear(input);
  if (text !== "") await userEvent.type(input, text);
  return input;
}

describe("the status of a row", () => {
  it("is silent for a product priced above its cost, and follows the value being typed", async () => {
    await open();
    expect(screen.queryByText("Healthy")).toBeNull();
    await edit(AMBER, "50.000");
    expect(within(rowOf(AMBER)).getByText("Sold at a loss")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByText("Sold at a loss")).toBeNull();
  });
});

describe("what the typed price is read as", () => {
  it("is written out next to the field and announced", async () => {
    await open();
    await edit(AMBER, "200.000");
    expect(screen.getByText(/Reads as 200,000 COP/).closest('[role="status"]')).not.toBeNull();
  });
});

describe("a failed save", () => {
  it("shows the saved price again, keeps the typed text, and saves it on a retry", async () => {
    const { writes } = await open();
    await edit(AMBER, "200.000");
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(writes).toHaveLength(1));
    await act(() => writes[0]!.fail());

    expect(await screen.findByRole("alert")).toHaveTextContent("Price not saved");
    expect(priceButton(AMBER)).toHaveTextContent("147,200");
    expect(field()).toHaveValue("200.000");

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(writes).toHaveLength(2));
    await act(() => writes[1]!.accept());
    await waitFor(() => expect(notifications()).toHaveTextContent("Price saved"));
    expect(priceButton(AMBER)).toHaveTextContent("200,000");
  });

  it("does not take the focus from a price being typed on another row", async () => {
    const { writes } = await open();
    await edit(AMBER, "200.000");
    await userEvent.keyboard("{Enter}");
    await userEvent.click(priceButton(LAMP));
    const lamp = fields().at(-1)!;
    await waitFor(() => expect(writes).toHaveLength(1));
    await act(() => writes[0]!.fail());
    await screen.findByRole("alert");
    expect(lamp).toHaveFocus();
  });
});

describe("hostile use", () => {
  it("keeps the typed text when the price is pressed again while editing", async () => {
    await open();
    await edit(AMBER, "200.000");
    await userEvent.click(priceButton(AMBER));
    expect(field()).toHaveValue("200.000");
  });

  it("does not write an untouched price over one changed elsewhere", async () => {
    const { gateway, store, products, writes } = await open();
    await userEvent.click(priceButton(AMBER));
    const amber = products.find((product) => product.title === AMBER)!;
    const elsewhere = gateway.updateProductPrice({ storeId: store.id, productId: amber.id, price: 300_000 });
    await act(async () => {
      await writes[0]!.accept();
      await elsewhere;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await waitFor(() => expect(priceButton(AMBER)).toHaveTextContent("300,000"));
    await userEvent.click(screen.getByRole("button", { name: "Save price" }));
    expect(writes).toHaveLength(1);
  });

  it("says that a price of 0 takes the product off sale", async () => {
    const { writes } = await open();
    await edit(AMBER, "0");
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(writes).toHaveLength(1));
    await act(() => writes[0]!.accept());
    await waitFor(() => expect(notifications()).toHaveTextContent("off sale"));
  });

  it("caps a margin that no screen could hold", async () => {
    await open();
    await edit(AMBER, "1");
    expect(screen.getAllByText("below -999%").length).toBeGreaterThan(0);
  });

  it("ignores a category in the address that no product has", async () => {
    address.search = "category=Nothing";
    await open();
    expect(screen.getByText("Showing 12 of 12 products")).toBeInTheDocument();
  });

  it("asks before signing out while a price is still saving", async () => {
    await open();
    await edit(AMBER, "200.000");
    await userEvent.keyboard("{Enter}");
    const proceed = vi.fn();
    act(() => leaveOr(proceed));
    expect(proceed).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "A price is still saving" })).toBeInTheDocument();
  });

  it("lists 200 products with long titles and the largest price, and still searches them", async () => {
    const long = "Extraordinarily".repeat(5).slice(0, 80);
    await open((products) =>
      Array.from({ length: 200 }, (_, index) => ({
        ...products[0]!,
        id: `bulk-${index}`,
        title: index === 0 ? long : `Bulk product ${index}`,
        price: index === 0 ? 1_000_000_000 : 147_200,
      })),
    );
    expect(screen.getByText("Showing 200 of 200 products")).toBeInTheDocument();
    expect(priceButton(long)).toHaveTextContent("1,000,000,000");
    await userEvent.type(screen.getByRole("searchbox", { name: "Search" }), "product 199");
    expect(screen.getByText("Showing 1 of 200 products")).toBeInTheDocument();
  });
});

describe("products of the merchant's own", () => {
  const photoFile = () => new File([samplePhoto()], "vela.webp", { type: "image/webp" });
  const choose = async (dialog: HTMLElement, file: File) => {
    await act(async () => void fireEvent.change(dialog.querySelector("input[type=file]")!, { target: { files: [file] } }));
  };

  it("adds one with its photo, and says what is missing first", async () => {
    const { gateway, store } = await open();
    await userEvent.click(screen.getByRole("button", { name: "Add product" }));
    const dialog = screen.getByRole("dialog", { name: "Add a product of your own" });
    const submit = within(dialog).getByRole("button", { name: "Add product" });
    await userEvent.click(submit);
    expect(within(dialog).getByText("Upload or choose a photo of the product.")).toBeInTheDocument();
    expect(within(dialog).getAllByText("Write this to add the product.")).toHaveLength(2);
    expect(within(dialog).getByLabelText(/^Name/)).toHaveFocus();

    await userEvent.type(within(dialog).getByLabelText(/^Name/), "Vela de soya");
    await userEvent.type(within(dialog).getByLabelText(/^Category/), "Hogar");
    await userEvent.type(within(dialog).getByLabelText(/^Cost in COP/), "12.000");
    await userEvent.type(within(dialog).getByLabelText(/^Price in COP/), "30.000");
    await choose(dialog, new File(["x"], "notes.txt", { type: "text/plain" }));
    expect(await within(dialog).findByText(/could not be read as a picture/)).toBeInTheDocument();
    await choose(dialog, photoFile());
    expect(await within(dialog).findByRole("radio", { name: /Photo 1/ })).toBeChecked();
    await userEvent.click(submit);

    await waitFor(() => expect(notifications()).toHaveTextContent("Product added"));
    expect(await screen.findByRole("button", { name: /Edit price of Vela de soya$/ })).toHaveTextContent("30,000");
    expect(screen.queryByRole("dialog")).toBeNull();
    const listed = await gateway.listProducts(store.id);
    expect(listed.ok && listed.data.at(-1)).toMatchObject({ title: "Vela de soya", cost: 12_000, assetId: expect.stringMatching(/^photo-/) });
  });

  it("changes the photo of a product and gives the focus back", async () => {
    const { gateway, store } = await open();
    const opener = screen.getByRole("button", { name: `Change photo of ${AMBER}` });
    await userEvent.click(opener);
    const dialog = screen.getByRole("dialog", { name: `Photo of ${AMBER}` });
    expect(within(dialog).getByRole("button", { name: "Save photo" })).toBeDisabled();
    await choose(dialog, photoFile());
    await within(dialog).findByRole("radio", { name: /Photo 1/ });
    await userEvent.click(within(dialog).getByRole("button", { name: "Save photo" }));
    await waitFor(() => expect(notifications()).toHaveTextContent("Photo saved"));
    expect(opener).toHaveFocus();
    const listed = await gateway.listProducts(store.id);
    expect(listed.ok && listed.data.find(({ title }) => title === AMBER)?.assetId).toMatch(/^photo-/);
  });
});

// Over the network a read can fail when the tab comes back. What the merchant was working on stays.
describe("a background read that fails", () => {
  it("keeps the list, says so, and recovers on retry", async () => {
    const { gateway } = await open();
    const read = vi.spyOn(gateway, "listProducts").mockResolvedValue({ ok: false, error: { code: "NETWORK" } });
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await screen.findByText("The products could not be refreshed");
    expect(screen.getByRole("table", { name: "Products" })).toBeInTheDocument();

    read.mockRestore();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.queryByText("The products could not be refreshed")).not.toBeInTheDocument());
  });
});

// The language of the screen can change while a price is typed: the text the merchant typed keeps its value.
describe("in Spanish", () => {
  it("writes the screen in Spanish, and keeps a typed price when the language changes", async () => {
    const demo = await gatedDemo();
    const withLanguage = (language: Language) => (
      <GatewayProvider gateway={demo.gateway}>
        <CurrentStoreProvider>
          <ToastProvider>
            <PageLanguage language={language}>
              <ProductsScreen />
            </PageLanguage>
          </ToastProvider>
        </CurrentStoreProvider>
      </GatewayProvider>
    );
    const { rerender } = render(withLanguage("es"));
    await screen.findByRole("table", { name: "Productos" });
    expect(screen.getByRole("heading", { name: "Productos" })).toBeInTheDocument();
    expect(screen.getByText(/^Mostrando \d+ de \d+ productos$/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: new RegExp(`Editar precio de ${AMBER}$`) }));
    const input = screen.getAllByLabelText("Precio en COP").at(-1)!;
    await userEvent.clear(input);
    await userEvent.type(input, "200.000");
    expect(screen.getByText("Se lee como 200.000 COP.")).toBeInTheDocument();

    rerender(withLanguage("en"));
    expect(screen.getByLabelText("Price in COP")).toHaveValue("200.000");
    expect(screen.getByText("Reads as 200,000 COP.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Save price" }));
    await waitFor(() => expect(demo.writes).toHaveLength(1));
    expect(demo.writes[0]!.price).toBe(200_000);
  });
});
