import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui";
import type { CompositionProps, Layer } from "@/contract";
import { GatewayProvider } from "@/features/gateway/provider";
import { CurrentStoreProvider, useCurrentStore } from "@/features/shell/current-store";
import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";
import { BuilderWorkspace } from "../builder-screen";
import { layerEditor } from "./late-layer-editor";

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

function Signed() {
  const { store } = useCurrentStore();
  return store === null ? null : <BuilderWorkspace store={store} />;
}

// The editor of the layers is downloaded late. The first test should not pay for it with its own time.
beforeAll(async () => {
  layerEditor.ask();
  await vi.waitFor(() => expect(layerEditor.read().code).not.toBeNull(), { timeout: 20_000 });
}, 30_000);

// The demo store with its banner turned into layers. `saved` reads the layers of the last saved version.
async function openLayers() {
  const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
  await gateway.startDemo();
  const user = userEvent.setup();
  render(
    <GatewayProvider gateway={gateway}>
      <CurrentStoreProvider>
        <ToastProvider>
          <Signed />
        </ToastProvider>
      </CurrentStoreProvider>
    </GatewayProvider>,
  );
  await user.click(await screen.findByRole("tab", { name: "Sections" }));
  await user.click(screen.getByRole("button", { name: /^Main banner/ }));
  await user.click(screen.getByRole("button", { name: "Customize this section" }));
  await screen.findByRole("group", { name: "Layers of this section" });

  async function saved(): Promise<CompositionProps> {
    await user.click(screen.getByRole("button", { name: "Save version" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: /^Save/ }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const store = await gateway.getMyStore();
    if (!store.ok || store.data === null) throw new Error("store missing");
    const { id, draftRevId } = store.data;
    const revisions = await gateway.listRevisions(id);
    const section = revisions.ok ? revisions.data.find((item) => item.id === draftRevId)?.snapshot.sections.find((item) => item.type === "Composition") : undefined;
    if (section?.type !== "Composition") throw new Error("No layers were saved");
    return section.props;
  }
  return { user, saved };
}

const canvas = () => screen.getByRole("group", { name: "Layers of this section" });
const frame = (name: RegExp) => within(canvas()).getByRole("button", { name });
const title = () => frame(/^Title: /);
// The bar of a narrow screen has some of the same buttons, and only the styles hide it.
const settings = () => within(document.querySelector("[data-layer-settings]") as HTMLElement);
const layerOf = ({ layers }: CompositionProps, id: string) => layers.find((layer) => layer.id === id) as Layer;
const press = async (user: ReturnType<typeof userEvent.setup>, name: string | RegExp) => user.click(screen.getByRole("button", { name }));

describe("editing the layers of a section", () => {
  it("turns the banner into layers, each with its own frame on the preview and its row in the panel", async () => {
    await openLayers();
    expect(within(canvas()).getAllByRole("button").map((button) => button.getAttribute("aria-label")?.split(":")[0])).toEqual(["Title", "Text", "Button", "Picture"]);
    const list = screen.getByRole("list", { name: "Layers" });
    // The first row is the layer in front.
    expect(within(list).getAllByRole("listitem").map((item) => item.textContent?.split(":")[0]?.slice(0, 6))).toEqual(["Button", "Text", "Title", "Pictur"].map((word) => expect.stringContaining(word.slice(0, 4)) as string));
  });

  it("moves and resizes a layer with the keyboard, and says where it is", async () => {
    const { user, saved } = await openLayers();
    act(() => title().focus());
    await user.keyboard("{ArrowRight}{ArrowDown}");
    expect(title()).toHaveAttribute("aria-pressed", "true");
    expect(await screen.findByText(/^Title: .* is now at column 2 and row \d+\.$/)).toBeInTheDocument();
    await user.keyboard("{Shift>}{ArrowLeft}{/Shift}");
    expect(await screen.findByText(/^Title: .* now takes 4 columns and \d+ rows\.$/)).toBeInTheDocument();
    expect(layerOf(await saved(), "title").at).toMatchObject({ col: 2, w: 4 });
  });

  it("undoes and redoes, with the buttons and with the keyboard", async () => {
    const { user } = await openLayers();
    act(() => title().focus());
    await user.keyboard("{Delete}");
    await waitFor(() => expect(within(canvas()).queryByRole("button", { name: /^Title: / })).toBeNull());
    await press(user, "Undo");
    await waitFor(() => expect(title()).toBeInTheDocument());
    await press(user, "Redo");
    await waitFor(() => expect(within(canvas()).queryByRole("button", { name: /^Title: / })).toBeNull());
    await user.keyboard("{Control>}z{/Control}");
    await waitFor(() => expect(title()).toBeInTheDocument());
    // One step more, and the banner is a banner again.
    await user.keyboard("{Control>}z{/Control}");
    await waitFor(() => expect(screen.queryByRole("group", { name: "Layers of this section" })).toBeNull());
    expect(screen.getByRole("button", { name: "Undo" })).toHaveAttribute("aria-disabled", "true");
  });

  it("opens the settings of the layer chosen on the preview, and writes in it", async () => {
    const { user, saved } = await openLayers();
    await user.click(title());
    const words = screen.getByLabelText("Text");
    await user.clear(words);
    await user.type(words, "Hola a todos");
    await waitFor(() => expect(frame(/^Title: Hola a todos$/)).toBeInTheDocument());
    await press(user, "Larger");
    await user.click(screen.getByRole("radio", { name: "Accent" }));
    await user.click(screen.getByRole("radio", { name: "Right" }));
    expect(layerOf(await saved(), "title")).toMatchObject({ text: "Hola a todos", size: 8, color: "accent", align: "end" });
  });

  it("moves a layer without dragging, for a person who cannot drag", async () => {
    const { user, saved } = await openLayers();
    await user.click(title());
    await press(user, "Move right");
    await press(user, "Move right");
    await press(user, "Narrower");
    const layers = await saved();
    expect(layerOf(layers, "title").at).toMatchObject({ col: 3, w: 4 });
  });

  it("adds, duplicates, hides, restacks and removes", async () => {
    const { user, saved } = await openLayers();
    await press(user, "Shape");
    expect(await within(canvas()).findByRole("button", { name: /^Shape/ })).toHaveAttribute("aria-pressed", "true");
    await user.click(settings().getByRole("button", { name: "Duplicate" }));
    await press(user, "All layers");
    expect(within(screen.getByRole("list", { name: "Layers" })).getAllByRole("listitem")).toHaveLength(6);
    await press(user, /^Hide Text: /);
    await user.click(within(screen.getByRole("list", { name: "Layers" })).getByRole("button", { name: /^Button: / }));
    await press(user, "Send backward");
    await press(user, "All layers");
    await user.click(within(screen.getByRole("list", { name: "Layers" })).getByRole("button", { name: /^Picture: / }));
    await user.click(settings().getByRole("button", { name: "Remove" }));
    const { layers } = await saved();
    expect(layers.map(({ id }) => id)).toEqual(["shape", "shape-2", "title", "button", "lead"]);
    expect(layerOf({ layers } as CompositionProps, "lead").hidden).toBe(true);
  });

  it("keeps the last text or picture, and says why", async () => {
    const { user } = await openLayers();
    for (const name of [/^Title: /, /^Text: /, /^Button: /]) {
      act(() => frame(name).focus());
      await user.keyboard("{Delete}");
      await waitFor(() => expect(within(canvas()).queryByRole("button", { name })).toBeNull());
    }
    act(() => frame(/^Picture: /).focus());
    await user.keyboard("{Delete}");
    expect(await screen.findByText(/The section would show nothing/)).toBeInTheDocument();
    expect(frame(/^Picture: /)).toBeInTheDocument();
  });

  describe("on the phone design", () => {
    const names = () => within(canvas()).getAllByRole("button").map((button) => button.getAttribute("aria-label")?.split(":")[0]);
    async function openPhone() {
      const opened = await openLayers();
      await press(opened.user, "Phone");
      await waitFor(() => expect(document.querySelector('[data-store-canvas][data-device="phone"]')).not.toBeNull());
      await waitFor(() => expect(title()).toBeInTheDocument());
      return opened;
    }

    it("changes the order with the arrow keys, there and nowhere else", async () => {
      const { user, saved } = await openPhone();
      const place = title().getAttribute("aria-label");
      act(() => title().focus());
      await user.keyboard("{ArrowDown}");
      expect(await screen.findByText(`${place} is now number 2 of 4 on phones.`)).toBeInTheDocument();
      await waitFor(() => expect(names()).toEqual(["Text", "Title", "Button", "Picture"]));
      // The frame moved in the page and kept the focus.
      expect(title()).toHaveFocus();
      await user.keyboard("{ArrowRight}{ArrowDown}");
      await waitFor(() => expect(names()).toEqual(["Text", "Button", "Title", "Picture"]));
      const layers = await saved();
      expect(layerOf(layers, "title").at).toMatchObject({ col: 1, row: 3 });
    });

    it("changes the size of a text and the height of a picture with Shift", async () => {
      const { user, saved } = await openPhone();
      act(() => title().focus());
      await user.keyboard("{Shift>}{ArrowUp}{/Shift}");
      expect(await screen.findByText(/^Title: .* on phones: 7 of 11\.$/)).toBeInTheDocument();
      act(() => frame(/^Picture: /).focus());
      await user.keyboard("{Shift>}{ArrowDown}{ArrowDown}{/Shift}");
      expect(await screen.findByText(/^Picture: .* on phones: \d+% of the width\.$/)).toBeInTheDocument();
      const layers = await saved();
      expect(layerOf(layers, "title")).toMatchObject({ size: 7, phone: { size: 6 } });
      expect(layerOf(layers, "image").phone).toHaveProperty("height");
    });

    it("hides a layer on phones with Delete, and the panel brings it back", async () => {
      const { user, saved } = await openPhone();
      act(() => frame(/^Picture: /).focus());
      await user.keyboard("{Delete}");
      expect(await screen.findByText(/is hidden on phones\. Other screens still show it\./)).toBeInTheDocument();
      await waitFor(() => expect(names()).toEqual(["Title", "Text", "Button"]));
      expect(settings().getByText("Hidden on phones")).toBeInTheDocument();
      await user.click(settings().getByRole("button", { name: "Show on phones" }));
      await waitFor(() => expect(names()).toEqual(["Title", "Text", "Button", "Picture"]));
      await user.click(settings().getByRole("button", { name: "Hide on phones" }));
      await press(user, "Desktop");
      await waitFor(() => expect(names()).toContain("Picture"));
      const picture = layerOf(await saved(), "image");
      expect(picture.hidden).toBeUndefined();
      expect(picture.phone?.hidden).toBe(true);
    });

    it("changes the order and the size with the buttons, and goes back to automatic", async () => {
      const { user, saved } = await openPhone();
      await user.click(title());
      const own = within(settings().getByRole("group", { name: "Only on phones" }));
      expect(own.getByRole("button", { name: "Move up" })).toBeDisabled();
      await user.click(own.getByRole("button", { name: "Move down" }));
      expect(own.getByText("2 of 4")).toBeInTheDocument();
      await user.click(own.getByRole("button", { name: "Smaller" }));
      await user.click(own.getByRole("button", { name: "Smaller" }));
      await waitFor(() => expect(names()?.[0]).toBe("Text"));
      await press(user, "Undo");
      await user.click(own.getByRole("button", { name: "Back to automatic" }));
      expect(own.queryByRole("button", { name: "Back to automatic" })).toBeNull();
      expect(layerOf(await saved(), "title").phone).toBeUndefined();
    });

    it("lists the layers from top to bottom, with the hidden ones at the end", async () => {
      const { user } = await openPhone();
      const rows = () => within(screen.getByRole("list", { name: "Layers" })).getAllByRole("listitem").map((item) => item.textContent?.split(":")[0]);
      expect(rows()).toEqual(["Title", "Text", "Button", "Picture"]);
      await press(user, /^Hide Text: .* on phones$/);
      expect(rows()).toEqual(["Title", "Button", "Picture", "Text"]);
      expect(screen.getByText("Hidden on phones")).toBeInTheDocument();
      await press(user, /^Show Text: .* on phones$/);
      expect(rows()).toEqual(["Title", "Text", "Button", "Picture"]);
    });

    it("says on the wide design that a layer has its own changes on phones", async () => {
      const { user } = await openPhone();
      await user.click(title());
      await user.click(settings().getByRole("button", { name: "Back to automatic" }));
      await press(user, "Desktop");
      expect(settings().queryByText(/has its own changes on phones/)).toBeNull();
      await press(user, "Phone");
      await user.click(settings().getByRole("button", { name: "Smaller" }));
      await press(user, "Desktop");
      expect(settings().getByText(/has its own changes on phones/)).toBeInTheDocument();
    });
  });
});
