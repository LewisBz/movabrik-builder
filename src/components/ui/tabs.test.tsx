import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TabPanel, Tabs } from "./index";

const items = [
  { value: "products", label: "Products" },
  { value: "orders", label: "Orders" },
  { value: "settings", label: "Settings", disabled: true },
  { value: "domain", label: "Domain" },
] as const;

function renderTabs(onValueChange?: (value: string) => void) {
  return render(
    <Tabs label="Store sections" items={items} defaultValue="products" onValueChange={onValueChange}>
      <TabPanel value="products">Product list</TabPanel>
      <TabPanel value="orders">Order list</TabPanel>
      <TabPanel value="settings">Settings form</TabPanel>
      <TabPanel value="domain">Domain form</TabPanel>
    </Tabs>,
  );
}

describe("Tabs", () => {
  it("exposes a labelled tablist with one visible panel", () => {
    renderTabs();

    expect(screen.getByRole("tablist", { name: "Store sections" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Products" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "Products" })).toHaveTextContent("Product list");
    expect(screen.queryByRole("tabpanel", { name: "Orders" })).not.toBeInTheDocument();
  });

  it("moves between tabs with the arrow keys and skips disabled tabs", async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    renderTabs(onValueChange);

    screen.getByRole("tab", { name: "Products" }).focus();
    await user.keyboard("{ArrowRight}");

    expect(screen.getByRole("tab", { name: "Orders" })).toHaveFocus();
    expect(screen.getByRole("tab", { name: "Orders" })).toHaveAttribute("aria-selected", "true");
    expect(onValueChange).toHaveBeenLastCalledWith("orders");

    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Domain" })).toHaveFocus();

    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Products" })).toHaveFocus();

    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Domain" })).toHaveFocus();
  });

  it("jumps to the first and last tab with Home and End", async () => {
    const user = userEvent.setup();
    renderTabs();

    screen.getByRole("tab", { name: "Products" }).focus();
    await user.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "Domain" })).toHaveFocus();

    await user.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: "Products" })).toHaveFocus();
  });

  it("gives only the selected tab a tab stop", () => {
    renderTabs();

    expect(screen.getByRole("tab", { name: "Products" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("tab", { name: "Orders" })).toHaveAttribute("tabindex", "-1");
  });
});
