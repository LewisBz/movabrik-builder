import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui";
import type { StoreSnapshot } from "@/contract";
import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";
import type { EditResult } from "./manual-edits";
import { SectionsPanel } from "./sections-panel";

const ROW = 58;

// Rows of 50 px with 8 px between them, at the place React has given them.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const list = this.closest("ol");
    const index = list === null ? 0 : Array.from(list.children).indexOf(this.closest("li") as HTMLElement);
    return new DOMRect(0, index * ROW, 300, 50);
  });
  HTMLElement.prototype.setPointerCapture = () => undefined;
  HTMLElement.prototype.releasePointerCapture = () => undefined;
  HTMLElement.prototype.hasPointerCapture = () => true;
});

afterEach(() => vi.restoreAllMocks());

async function open(locked = false) {
  const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
  await gateway.startDemo();
  const store = await gateway.getMyStore();
  if (!store.ok || store.data === null) throw new Error("store missing");
  const [revisions, products] = await Promise.all([gateway.listRevisions(store.data.id), gateway.listProducts(store.data.id)]);
  if (!revisions.ok || !products.ok || revisions.data[0] === undefined) throw new Error("draft missing");
  let snapshot = revisions.data[0].snapshot;
  const panel = () => (
    <ToastProvider>
      <SectionsPanel
        snapshot={snapshot}
        products={products.data}
        currency="COP"
        drafts={{}}
        setDraft={() => undefined}
        clearDraft={() => undefined}
        removeItemDrafts={() => undefined}
        edit={edit}
        locked={locked}
        selectedId={null}
        onSelect={() => undefined}
        onRemove={() => undefined}
        layers={null}
        onCustomize={() => undefined}
      />
    </ToastProvider>
  );
  const edit = vi.fn((compute: (current: StoreSnapshot) => EditResult): EditResult => {
    const result = compute(snapshot);
    if (result.ok) snapshot = result.snapshot;
    return result;
  });
  const view = render(panel());
  return { edit, order: () => snapshot.sections.map((section) => section.type), redraw: () => view.rerender(panel()) };
}

const row = (name: RegExp) => screen.getByRole("button", { name }).closest("li") as HTMLElement;
const grip = (name: RegExp) => within(row(name)).getByTitle("Drag to change the order");
const pointer = async (type: "Down" | "Move" | "Up" | "Cancel", target: HTMLElement, clientY = 0, pointerId = 1) =>
  act(() => void fireEvent[`pointer${type}`](target, { clientY, pointerId, button: 0 }));

describe("dragging a section", () => {
  it("opens the gap while it moves, and changes the store once, when it is dropped", async () => {
    const { edit, order, redraw } = await open();
    expect(order()).toEqual(["Navbar", "HeroBanner", "ProductGrid", "TrustBadges", "Footer"]);
    const handle = grip(/^Main banner/);

    await pointer("Down", handle, 100);
    await pointer("Move", handle, 100 + ROW);
    expect(row(/^Main banner/).style.transform).toBe(`translateY(${ROW}px)`);
    expect(row(/^Product grid/).style.transform).toBe(`translateY(-${ROW}px)`);
    expect(row(/^Trust badges/).style.transform).toBe("translateY(0px)");
    expect(edit).not.toHaveBeenCalled();

    await pointer("Up", handle);
    redraw();
    expect(edit).toHaveBeenCalledTimes(1);
    expect(order()).toEqual(["Navbar", "ProductGrid", "HeroBanner", "TrustBadges", "Footer"]);
    expect(row(/^Product grid/).style.transform).toBe("");
    expect(screen.getByText("Main banner moved to position 3 of 5.")).toBeInTheDocument();
  });

  it("stays between the header and the footer however far it is dragged", async () => {
    const { order } = await open();
    const handle = grip(/^Trust badges/);
    await pointer("Down", handle, 0);
    await pointer("Move", handle, -4000);
    await pointer("Up", handle);
    expect(order()).toEqual(["Navbar", "TrustBadges", "HeroBanner", "ProductGrid", "Footer"]);
  });

  it("goes back with Escape, when the system takes the touch away, and when it is let go where it was", async () => {
    const { edit } = await open();
    const handle = grip(/^Main banner/);
    await pointer("Down", handle, 0);
    await pointer("Move", handle, ROW);
    act(() => void fireEvent.keyDown(window, { key: "Escape" }));
    expect(row(/^Main banner/).style.transform).toBe("");

    await pointer("Down", handle, 0);
    await pointer("Move", handle, ROW);
    await pointer("Cancel", handle);

    await pointer("Down", handle, 0);
    await pointer("Up", handle);
    expect(edit).not.toHaveBeenCalled();
  });

  it("ignores a second finger", async () => {
    const { order } = await open();
    const handle = grip(/^Main banner/);
    await pointer("Down", handle, 0);
    await pointer("Move", handle, 4000, 2);
    await pointer("Up", handle, 0, 2);
    expect(row(/^Main banner/).style.transform).toBe("");
    await pointer("Move", handle, ROW);
    await pointer("Up", handle);
    expect(order()[2]).toBe("HeroBanner");
  });

  it("does nothing while the store is busy, and the header and footer have no grip", async () => {
    const { edit } = await open(true);
    const handle = grip(/^Main banner/);
    await pointer("Down", handle, 0);
    await pointer("Move", handle, ROW);
    await pointer("Up", handle);
    expect(edit).not.toHaveBeenCalled();
    expect(within(row(/^Header/)).queryByTitle("Drag to change the order")).not.toBeInTheDocument();
    expect(within(row(/^Footer/)).queryByTitle("Drag to change the order")).not.toBeInTheDocument();
  });
});
