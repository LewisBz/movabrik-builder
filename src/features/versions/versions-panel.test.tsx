import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createDefaultSnapshot, type StoreRevision } from "@/contract";
import { PageLanguage } from "@/i18n/language-context";
import { buildVersionRows } from "./revision-rows";
import { VersionsPanel } from "./versions-panel";

const snapshot = createDefaultSnapshot("Casa Luna");

function revision(id: string, createdAt: string, extra: Partial<StoreRevision> = {}): StoreRevision {
  return { id, storeId: "s", parentRevId: null, authorType: "AI", message: `Note ${id}`, diffSummary: `Summary ${id}`, snapshot, createdAt, ...extra };
}

function rowsOf(revisions: StoreRevision[], draft: string, published: string | null) {
  return buildVersionRows({ revisions, draftRevId: draft, publishedRevId: published, productIds: [] });
}

const three = [
  revision("first", "2026-12-20T10:00:00.000Z", { authorType: "MANUAL" }),
  revision("second", "2026-12-21T10:00:00.000Z"),
  revision("third", "2026-12-22T10:00:00.000Z"),
];

describe("VersionsPanel", () => {
  it("lists the newest first, marks the draft and the published version, and the author", () => {
    render(<VersionsPanel rows={rowsOf(three, "third", "second")} error={undefined} onRetry={() => {}} viewingId={null} onSelect={() => {}} />);
    const items = screen.getAllByRole("button", { name: /Summary/ });
    expect(items.map((item) => item.textContent)).toEqual([expect.stringContaining("Summary third"), expect.stringContaining("Summary second"), expect.stringContaining("Summary first")]);
    const draft = screen.getByRole("button", { name: /Summary third/ });
    expect(within(draft).getByText("Draft")).toBeInTheDocument();
    expect(draft).toHaveAttribute("aria-current", "true");
    expect(within(screen.getByRole("button", { name: /Summary second/ })).getByText("Published")).toBeInTheDocument();
    expect(within(screen.getByRole("button", { name: /Summary first/ })).getByText("Manual")).toBeInTheDocument();
  });

  it("marks the version on show as current and says it is being viewed", () => {
    render(<VersionsPanel rows={rowsOf(three, "third", null)} error={undefined} onRetry={() => {}} viewingId="first" onSelect={() => {}} />);
    expect(screen.getByRole("button", { name: /Summary first/ })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("button", { name: /Summary third/ })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("status")).toHaveTextContent("Viewing an earlier version: Summary first");
  });

  it("keeps the relative times true while it is open", () => {
    vi.useFakeTimers({ now: new Date("2026-12-22T10:00:10.000Z") });
    try {
      render(<VersionsPanel rows={rowsOf(three, "third", null)} error={undefined} onRetry={() => {}} viewingId={null} onSelect={() => {}} />);
      const newest = screen.getByRole("button", { name: /Summary third/ });
      expect(newest).toHaveTextContent("just now");
      act(() => {
        vi.advanceTimersByTime(2 * 60_000);
      });
      expect(newest).toHaveTextContent("2 minutes ago");
    } finally {
      vi.useRealTimers();
    }
  });

  it("selects a version with a click", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<VersionsPanel rows={rowsOf(three, "third", null)} error={undefined} onRetry={() => {}} viewingId={null} onSelect={onSelect} />);
    await user.click(screen.getByRole("button", { name: /Summary first/ }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: "first" }));
  });

  it("moves focus with the arrow keys and Home and End", async () => {
    const user = userEvent.setup();
    render(<VersionsPanel rows={rowsOf(three, "third", null)} error={undefined} onRetry={() => {}} viewingId={null} onSelect={() => {}} />);
    screen.getByRole("button", { name: /Summary third/ }).focus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("button", { name: /Summary second/ })).toHaveFocus();
    await user.keyboard("{End}");
    expect(screen.getByRole("button", { name: /Summary first/ })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("button", { name: /Summary first/ })).toHaveFocus();
    await user.keyboard("{Home}");
    expect(screen.getByRole("button", { name: /Summary third/ })).toHaveFocus();
  });

  it("shows a version that cannot be shown, and says why, without hiding it", () => {
    const broken = revision("broken", "2026-12-23T10:00:00.000Z", {
      snapshot: { ...snapshot, sections: snapshot.sections.map((section) => (section.type === "ProductGrid" ? { ...section, props: { ...section.props, featuredProductIds: ["gone"] } } : section)) },
    });
    const rows = buildVersionRows({ revisions: [broken], draftRevId: "broken", publishedRevId: null, productIds: [] });
    render(<VersionsPanel rows={rows} error={undefined} onRetry={() => {}} viewingId={null} onSelect={() => {}} />);
    expect(screen.getByText(/no longer in your catalogue/)).toBeInTheDocument();
  });

  it("shows a loading state before the first list arrives", () => {
    render(<VersionsPanel rows={undefined} error={undefined} onRetry={() => {}} viewingId={null} onSelect={() => {}} />);
    expect(screen.getByRole("status", { name: "Loading versions" })).toBeInTheDocument();
  });

  it("offers a retry when the list cannot be loaded", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(<VersionsPanel rows={undefined} error={{ code: "NETWORK" }} onRetry={onRetry} viewingId={null} onSelect={() => {}} />);
    expect(screen.getByRole("alert")).toHaveTextContent("The versions could not be loaded");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("says so when there are no versions", () => {
    render(<VersionsPanel rows={[]} error={undefined} onRetry={() => {}} viewingId={null} onSelect={() => {}} />);
    expect(screen.getByText("No versions yet")).toBeInTheDocument();
  });
});

describe("VersionsPanel in Spanish", () => {
  it("writes the badges and the day in Spanish, and the relative time with its number", () => {
    vi.useFakeTimers({ now: new Date("2026-12-22T10:02:10.000Z") });
    try {
      render(
        <PageLanguage language="es">
          <VersionsPanel rows={rowsOf(three, "third", "second")} error={undefined} onRetry={() => {}} viewingId={null} onSelect={() => {}} />
        </PageLanguage>,
      );
      const newest = screen.getByRole("button", { name: /Summary third/ });
      expect(within(newest).getByText("Borrador")).toBeInTheDocument();
      expect(newest).toHaveTextContent("hace 2 minutos");
    } finally {
      vi.useRealTimers();
    }
  });
});
