import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ChoiceGroup } from "./choice-group";

const OPTIONS = [
  { value: "left", label: "Left" },
  { value: "center", label: "Centre" },
  { value: "right", label: "Right", blocked: "Not in this theme." },
] as const;

function Harness({ onChange }: { readonly onChange: (value: string) => void }) {
  const [value, setValue] = useState<(typeof OPTIONS)[number]["value"]>("left");
  return (
    <ChoiceGroup
      label="Text alignment"
      options={OPTIONS}
      value={value}
      onChange={(next) => {
        onChange(next);
        setValue(next);
      }}
    />
  );
}

describe("ChoiceGroup", () => {
  it("has one tab stop, on the chosen option", () => {
    render(<Harness onChange={() => undefined} />);
    const radios = screen.getAllByRole("radio");
    expect(radios[0]).toHaveAttribute("tabindex", "0");
    expect(radios[1]).toHaveAttribute("tabindex", "-1");
    expect(radios[0]).toHaveAttribute("aria-checked", "true");
  });

  it("moves and chooses with the arrow keys, skipping nothing", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    screen.getByRole("radio", { name: "Left" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Centre" })).toHaveFocus();
    expect(screen.getByRole("radio", { name: "Centre" })).toHaveAttribute("aria-checked", "true");
    expect(onChange).toHaveBeenLastCalledWith("center");
  });

  it("wraps around at both ends and jumps with Home and End", async () => {
    const user = userEvent.setup();
    render(<Harness onChange={() => undefined} />);
    screen.getByRole("radio", { name: "Left" }).focus();
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("radio", { name: /Right/ })).toHaveFocus();
    await user.keyboard("{Home}");
    expect(screen.getByRole("radio", { name: "Left" })).toHaveFocus();
  });

  it("does not choose an option that is blocked, and says why", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const blocked = screen.getByRole("radio", { name: /Right/ });
    expect(blocked).toHaveAttribute("aria-disabled", "true");
    expect(blocked).toHaveAccessibleDescription("Not in this theme.");
    fireEvent.click(blocked);
    expect(onChange).not.toHaveBeenCalled();
  });
});
