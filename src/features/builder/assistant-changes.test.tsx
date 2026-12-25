import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StorefrontGateway } from "@/contract";
import { ToastProvider } from "@/components/ui";
import { GatewayProvider } from "@/features/gateway/provider";
import { CurrentStoreProvider, useCurrentStore } from "@/features/shell/current-store";
import { createMemoryStorage, createMockGateway, type MockFailures } from "@/mocks/gateway-mock";
import { BuilderWorkspace } from "./builder-screen";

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

const FIRST_REQUEST = "I want to sell elegant perfumes, dark style";
const BIGGER = "Make the title bigger";

function Signed() {
  const { store } = useCurrentStore();
  return store === null ? null : <BuilderWorkspace store={store} />;
}

// The editor of a store that the assistant has already built.
async function openBuiltStore(latencyMs = 0) {
  const failures: MockFailures = {};
  const gateway: StorefrontGateway = createMockGateway({ storage: createMemoryStorage(), failures, latencyMs });
  await gateway.startDemo();
  const mine = await gateway.getMyStore();
  if (!mine.ok || mine.data === null) throw new Error("store missing");
  const storeId = mine.data.id;
  await gateway.generateStore({ storeId, prompt: FIRST_REQUEST, baseRevId: mine.data.draftRevId });
  const propose = vi.spyOn(gateway, "proposeEdits");
  const generate = vi.spyOn(gateway, "generateStore");
  const rendered = render(
    <GatewayProvider gateway={gateway}>
      <CurrentStoreProvider>
        <ToastProvider>
          <Signed />
        </ToastProvider>
      </CurrentStoreProvider>
    </GatewayProvider>,
  );
  await screen.findByRole("button", { name: "Apply change" });
  return { gateway, failures, storeId, propose, generate, ...rendered };
}

const box = () => screen.getByLabelText("Describe the change you want");
// The preview as it is drawn. React leaves an empty style behind when it takes one away.
const storeOnScreen = () => screen.getByRole("region", { name: /Store preview/ }).innerHTML.replaceAll(' style=""', "");

async function ask(text: string) {
  await userEvent.type(box(), text);
  await userEvent.click(screen.getByRole("button", { name: "Apply change" }));
}

const card = async (name: string) => (await screen.findByRole("heading", { level: 2, name })).closest("section") as HTMLElement;

beforeEach(() => {
  window.sessionStorage.clear();
});

describe("asking for one change", () => {
  it("makes it on the store at once, says what changed and leaves it unsaved", async () => {
    const { gateway, storeId, generate, propose } = await openBuiltStore();
    const before = storeOnScreen();
    await ask(BIGGER);

    const done = await card("Change made");
    expect(within(done).getByText("I made the title bigger.")).toBeInTheDocument();
    expect(within(done).getByText(`“${BIGGER}”`)).toBeInTheDocument();
    expect(storeOnScreen()).not.toBe(before);
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
    expect(box()).toHaveValue("");
    expect(generate).not.toHaveBeenCalled();
    expect(propose.mock.calls[0]?.[0]).toMatchObject({ storeId, prompt: BIGGER, language: "en" });
    const revisions = await gateway.listRevisions(storeId);
    expect(revisions.ok && revisions.data).toHaveLength(2);
  });

  it("is undone from the answer, like any other change", async () => {
    await openBuiltStore();
    const before = storeOnScreen();
    await ask(BIGGER);
    await userEvent.click(within(await card("Change made")).getByRole("button", { name: "Undo" }));
    expect(storeOnScreen()).toBe(before);
    expect(within(await card("Change made")).getByText("You undid this change.")).toBeInTheDocument();
    expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument();
  });

  it("keeps what the owner does while the assistant works", async () => {
    await openBuiltStore(300);
    await ask(BIGGER);
    expect(await screen.findByText("Working on your change")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Design" }));
    await userEvent.click(screen.getByRole("radio", { name: /Rose noir/ }));
    await userEvent.click(screen.getByRole("tab", { name: "Assistant" }));
    await card("Change made");
    await userEvent.click(screen.getByRole("tab", { name: "Design" }));
    expect(screen.getByRole("radio", { name: /Rose noir/ })).toBeChecked();
  });

  it("changes nothing when it does not understand, keeps the text and says what it can do", async () => {
    await openBuiltStore();
    await ask("Give it more soul");
    const answer = await card("Nothing changed");
    expect(within(answer).getByText(/make the title bigger/)).toBeInTheDocument();
    expect(within(answer).queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
    expect(box()).toHaveValue("Give it more soul");
    expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument();
  });

  it("gives the reason when a change does not fit the store by then", async () => {
    const { propose } = await openBuiltStore();
    propose.mockResolvedValue({ ok: true, data: { reply: "Done.", edits: [{ op: "removeSection", section: "ghost" }] } });
    await ask("Remove the ghost");
    expect(within(await card("Nothing changed")).getByText("This section is no longer in the store.")).toBeInTheDocument();
    propose.mockResolvedValue({ ok: true, data: { reply: null, edits: [] } });
    await userEvent.click(screen.getByRole("button", { name: "Apply change" }));
    expect(await screen.findByText(/I could not work out that change/)).toBeInTheDocument();
  });

  it("tries the same change again after a failure", async () => {
    const { failures, propose, generate } = await openBuiltStore();
    failures.proposeEdits = { code: "AI_UNAVAILABLE" };
    await ask(BIGGER);
    expect(await screen.findByRole("alert")).toHaveTextContent("The assistant is unavailable");
    failures.proposeEdits = undefined;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await card("Change made");
    expect(propose).toHaveBeenCalledTimes(2);
    expect(generate).not.toHaveBeenCalled();
  });

  it("tells the assistant what is chosen on the preview, and shows it next to the box", async () => {
    const { propose } = await openBuiltStore();
    await userEvent.click(screen.getByRole("tab", { name: "Sections" }));
    await userEvent.click(screen.getByRole("button", { name: /^Edit Main banner|^Main banner/ }));
    await userEvent.click(screen.getByRole("tab", { name: "Assistant" }));
    expect(screen.getByText(/Chosen: Main banner/)).toBeInTheDocument();
    await ask(BIGGER);
    await waitFor(() => expect(propose).toHaveBeenCalled());
    expect(propose.mock.calls[0]?.[0].focus).toEqual({ sectionId: "hero" });
    await card("Change made");
  });

  it("drops an answer that arrives after the page was left", async () => {
    const { unmount } = await openBuiltStore(100);
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    await ask(BIGGER);
    unmount();
    await act(() => new Promise((resolve) => setTimeout(resolve, 200)));
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});

describe("building the whole store again", () => {
  it("is another button, so that a change never replaces the store", async () => {
    const { generate, propose } = await openBuiltStore();
    await userEvent.type(box(), "tienda de tecnología oscura");
    await userEvent.click(screen.getByRole("button", { name: "Rebuild store" }));
    await waitFor(() => expect(generate).toHaveBeenCalledTimes(1));
    expect(propose).not.toHaveBeenCalled();
    await card("Last change");
  });
});

describe("a store as it starts", () => {
  it("offers to build it, and to change it once its owner has edited it", async () => {
    const gateway = createMockGateway({ storage: createMemoryStorage() });
    await gateway.startDemo();
    render(
      <GatewayProvider gateway={gateway}>
        <CurrentStoreProvider>
          <ToastProvider>
            <Signed />
          </ToastProvider>
        </CurrentStoreProvider>
      </GatewayProvider>,
    );
    expect(await screen.findByRole("button", { name: "Build my store" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Apply change" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Design" }));
    await userEvent.click(screen.getByRole("radio", { name: /Rose noir/ }));
    await userEvent.click(screen.getByRole("tab", { name: "Assistant" }));
    expect(screen.getByRole("button", { name: "Apply change" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Rebuild store" })).toBeInTheDocument();
  });
});
