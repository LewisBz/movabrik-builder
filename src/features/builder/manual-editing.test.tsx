import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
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

function Signed() {
  const { store } = useCurrentStore();
  return store === null ? null : <BuilderWorkspace store={store} />;
}

// The editor over a real mock gateway. `failures` is read on every call, so a test can cut the connection.
async function openEditor() {
  const failures: MockFailures = {};
  const gateway = createMockGateway({ storage: createMemoryStorage(), failures });
  await gateway.startDemo();
  const publish = vi.spyOn(gateway, "publishRevision");
  render(
    <GatewayProvider gateway={gateway}>
      <CurrentStoreProvider>
        <ToastProvider>
          <Signed />
        </ToastProvider>
      </CurrentStoreProvider>
    </GatewayProvider>,
  );
  await userEvent.click(await screen.findByRole("tab", { name: "Sections" }));
  await userEvent.click(screen.getByRole("button", { name: /^2\. Hero banner/ }));
  return { gateway, failures, publish };
}

const headline = () => screen.getByLabelText("Headline");
const previewHeadline = () => document.querySelector("[data-store-canvas] [data-block=HeroBanner] :is(h1, h2)");

async function type(text: string) {
  await userEvent.clear(headline());
  await userEvent.type(headline(), text);
}

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
});

describe("manual editing when the connection fails", () => {
  it("keeps the edits when a version cannot be saved, and saves them on the next try", async () => {
    const { failures } = await openEditor();
    await type("Kept through the outage");
    failures.saveRevision = { code: "NETWORK" };

    await userEvent.click(screen.getByRole("button", { name: "Save version" }));
    const dialog = screen.getByRole("dialog", { name: "Save version" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Save version" }));
    expect(await within(dialog).findByText("The version was not saved")).toBeInTheDocument();
    expect(headline()).toHaveValue("Kept through the outage");
    expect(previewHeadline()).toHaveTextContent("Kept through the outage");

    delete failures.saveRevision;
    await userEvent.click(within(dialog).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByText("Draft saved")).toBeInTheDocument();
    expect(previewHeadline()).toHaveTextContent("Kept through the outage");
  });

  it("publishes nothing when the edits cannot be saved first", async () => {
    const { failures, publish } = await openEditor();
    await type("Not published yet");
    failures.saveRevision = { code: "NETWORK" };

    await userEvent.click(screen.getByRole("button", { name: "Publish" }));
    const dialog = screen.getByRole("dialog", { name: "Publish your store" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Publish store" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Your changes were not saved, so nothing was published.");
    expect(publish).not.toHaveBeenCalled();
    expect(headline()).toHaveValue("Not published yet");
  });

  it("asks before building over a field whose text is wrong, which the store does not hold", async () => {
    await openEditor();
    await userEvent.clear(headline());
    await userEvent.click(screen.getByRole("tab", { name: "Assistant" }));
    await userEvent.type(screen.getByLabelText("Describe your store"), "a dark perfume shop");
    await userEvent.click(screen.getByRole("button", { name: "Build my store" }));
    expect(screen.getByRole("dialog", { name: "Replace your unsaved changes?" })).toBeInTheDocument();
  });
});

describe("a store without products", () => {
  it("is edited and saved, and the form says where products come from", async () => {
    const gateway = createMockGateway({ storage: createMemoryStorage() });
    await gateway.signUp({ email: "new.owner@example.test", password: "mock-password-1" });
    await gateway.createStore({ name: "Empty Shelves" });
    render(
      <GatewayProvider gateway={gateway}>
        <CurrentStoreProvider>
          <ToastProvider>
            <Signed />
          </ToastProvider>
        </CurrentStoreProvider>
      </GatewayProvider>,
    );
    await userEvent.click(await screen.findByRole("tab", { name: "Sections" }));
    await userEvent.click(screen.getByRole("button", { name: /^\d+\. Product grid/ }));
    expect(screen.getByText("No products yet. Import the supplier catalogue first.")).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText("Title"));
    await userEvent.type(screen.getByLabelText("Title"), "Coming soon");
    expect(document.querySelector("[data-store-canvas] [data-block=ProductGrid]")).toHaveTextContent("Coming soon");

    await userEvent.click(screen.getByRole("button", { name: "Save version" }));
    await userEvent.click(within(screen.getByRole("dialog", { name: "Save version" })).getByRole("button", { name: "Save version" }));
    expect(await screen.findByText("Draft saved")).toBeInTheDocument();
  });
});
