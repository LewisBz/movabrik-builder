import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StoreSnapshot } from "@/contract";
import { ToastProvider } from "@/components/ui";
import { GatewayProvider } from "@/features/gateway/provider";
import { CurrentStoreProvider, useCurrentStore } from "@/features/shell/current-store";
import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";
import { BuilderWorkspace } from "./builder-screen";

// No screen can edit a store yet, so the editor is started from a working copy that differs from the saved one.
vi.mock("./editor-state", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./editor-state")>();
  return {
    ...actual,
    createEditorState(revisionId: string, snapshot: StoreSnapshot) {
      const state = actual.createEditorState(revisionId, snapshot);
      return { ...state, workingSnapshot: { ...snapshot, sections: snapshot.sections.slice(1) } };
    },
  };
});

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

async function renderDirtyEditor() {
  const gateway = createMockGateway({ storage: createMemoryStorage() });
  await gateway.startDemo();
  const generate = vi.spyOn(gateway, "generateStore");
  render(
    <GatewayProvider gateway={gateway}>
      <CurrentStoreProvider>
        <ToastProvider>
          <Signed />
        </ToastProvider>
      </CurrentStoreProvider>
    </GatewayProvider>,
  );
  await screen.findByText("Unsaved changes");
  await userEvent.type(screen.getByLabelText("Describe your store"), "a dark perfume shop");
  await userEvent.click(screen.getByRole("button", { name: "Build my store" }));
  return { generate, dialog: screen.getByRole("dialog", { name: "Replace your unsaved changes?" }) };
}

beforeEach(() => {
  window.sessionStorage.clear();
});

describe("building over unsaved changes", () => {
  it("asks first, and keeping them sends nothing", async () => {
    const { generate, dialog } = await renderDirtyEditor();
    expect(dialog).toHaveAccessibleDescription(/replaces the changes you have not saved/);
    expect(within(dialog).getByRole("button", { name: "Keep editing" })).toHaveFocus();

    await userEvent.click(within(dialog).getByRole("button", { name: "Keep editing" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(generate).not.toHaveBeenCalled();
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
    expect(screen.getByLabelText("Describe your store")).toHaveValue("a dark perfume shop");
  });

  it("builds once confirmed", async () => {
    const { generate, dialog } = await renderDirtyEditor();
    await userEvent.click(within(dialog).getByRole("button", { name: "Build and replace" }));
    expect(await screen.findByRole("heading", { level: 2, name: "Last change" })).toBeInTheDocument();
    expect(generate).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Draft saved")).toBeInTheDocument();
  });
});
