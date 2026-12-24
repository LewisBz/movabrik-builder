import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Store } from "@/contract";
import { ToastProvider } from "@/components/ui";
import type { Language } from "@/i18n/language";
import { PageLanguage } from "@/i18n/language-context";
import { PublishControl, type PublishControlProps } from "./publish-control";

const store: Store = {
  id: "store-1",
  slug: "casa-luna-abc123",
  name: "Casa Luna",
  currency: "COP",
  whatsappPhone: null,
  draftRevId: "rev-2",
  publishedRevId: "rev-2",
};


function renderControl(overrides: Partial<PublishControlProps> = {}, language: Language = "en") {
  const props: PublishControlProps = {
    store,
    status: "Draft saved",
    dirty: false,
    busy: false,
    viewingOlder: false,
    onPublish: vi.fn(async () => ({ kind: "published" as const, store })),
    onSaveSettings: vi.fn(async () => ({ ok: true as const, data: store })),
    ...overrides,
  };
  render(
    <ToastProvider>
      <PageLanguage language={language}>
        <PublishControl {...props} />
      </PageLanguage>
    </ToastProvider>,
  );
  return props;
}

describe("PublishControl", () => {
  it("shows a quiet Published state when the draft is the published version", () => {
    renderControl();
    expect(screen.getByText("Published")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Publish" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View store" })).toHaveAttribute("href", "/s/casa-luna-abc123");
  });

  it("offers one-click Publish when the draft differs from the published version", async () => {
    const user = userEvent.setup();
    const props = renderControl({ store: { ...store, draftRevId: "rev-3" } });
    await user.click(screen.getByRole("button", { name: "Publish" }));
    expect(props.onPublish).toHaveBeenCalledWith(undefined);
    expect(await screen.findByRole("heading", { name: "Your store is live" })).toBeInTheDocument();
  });

  it("names the draft as what is published while an earlier version is viewed", () => {
    renderControl({ store: { ...store, draftRevId: "rev-3" }, viewingOlder: true });
    expect(screen.getByRole("button", { name: "Publish draft" })).toHaveAttribute("title", "Publishes the draft, not the version you are viewing");
  });

  it("asks for the first publication details, and refuses an invalid WhatsApp number in words", async () => {
    const user = userEvent.setup();
    const props = renderControl({ store: { ...store, publishedRevId: null } });
    await user.click(screen.getByRole("button", { name: "Publish" }));
    const dialog = await screen.findByRole("dialog", { name: "Publish your store" });
    await user.type(within(dialog).getByLabelText(/WhatsApp number for orders/), "300 12");
    await user.click(within(dialog).getByRole("button", { name: "Publish store" }));
    expect(within(dialog).getByText("Enter the 10-digit number without the country code.")).toBeInTheDocument();
    expect(props.onPublish).not.toHaveBeenCalled();
  });

  it("publishes with the normalised number when it is valid and changed", async () => {
    const user = userEvent.setup();
    const props = renderControl({ store: { ...store, publishedRevId: null } });
    await user.click(screen.getByRole("button", { name: "Publish" }));
    const dialog = await screen.findByRole("dialog", { name: "Publish your store" });
    await user.type(within(dialog).getByLabelText(/WhatsApp number for orders/), "300 123 4567");
    await user.click(within(dialog).getByRole("button", { name: "Publish store" }));
    await waitFor(() => expect(props.onPublish).toHaveBeenCalledWith("573001234567"));
  });

  it("publishes without a number when the field is left empty", async () => {
    const user = userEvent.setup();
    const props = renderControl({ store: { ...store, publishedRevId: null } });
    await user.click(screen.getByRole("button", { name: "Publish" }));
    const dialog = await screen.findByRole("dialog", { name: "Publish your store" });
    await user.click(within(dialog).getByRole("button", { name: "Publish store" }));
    await waitFor(() => expect(props.onPublish).toHaveBeenCalledWith(undefined));
  });

  it("says exactly that the number was saved when the publish fails after it", async () => {
    const user = userEvent.setup();
    renderControl({
      store: { ...store, publishedRevId: null },
      onPublish: vi.fn(async () => ({ kind: "publish-failed" as const, error: { code: "CONFLICT" as const }, numberSaved: true })),
    });
    await user.click(screen.getByRole("button", { name: "Publish" }));
    const dialog = await screen.findByRole("dialog", { name: "Publish your store" });
    await user.type(within(dialog).getByLabelText(/WhatsApp number for orders/), "300 123 4567");
    await user.click(within(dialog).getByRole("button", { name: "Publish store" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Your WhatsApp number is saved, but the store was not published.");
  });

  it("does not publish twice when clicked again", async () => {
    const user = userEvent.setup();
    let finish: (value: { kind: "published"; store: Store }) => void = () => {};
    const onPublish = vi.fn(() => new Promise<{ kind: "published"; store: Store }>((resolve) => (finish = resolve)));
    renderControl({ store: { ...store, draftRevId: "rev-3" }, onPublish });
    await user.click(screen.getByRole("button", { name: "Publish" }));
    // While it runs, the button keeps its label but carries a spinner, so match it by its start.
    await user.click(screen.getByRole("button", { name: /Publish/ }));
    expect(onPublish).toHaveBeenCalledTimes(1);
    finish({ kind: "published", store });
  });

  it("opens the store settings and saves only what changed", async () => {
    const user = userEvent.setup();
    const props = renderControl();
    await user.click(screen.getByRole("button", { name: "Store settings" }));
    const dialog = await screen.findByRole("dialog", { name: "Store settings" });
    const name = within(dialog).getByLabelText("Store name");
    await user.clear(name);
    await user.type(name, "Casa Luna Vintage");
    await user.click(within(dialog).getByRole("button", { name: "Save settings" }));
    await waitFor(() => expect(props.onSaveSettings).toHaveBeenCalledWith({ name: "Casa Luna Vintage" }));
  });
});


describe("PublishControl in Spanish", () => {
  it("names the publish action in Spanish, and opens the live store in Spanish", async () => {
    const user = userEvent.setup();
    renderControl({ store: { ...store, draftRevId: "rev-3" } }, "es");
    await user.click(screen.getByRole("button", { name: "Publicar" }));
    expect(await screen.findByRole("heading", { name: "Tu tienda está en línea" })).toBeInTheDocument();
  });
});
