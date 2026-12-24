import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Field, Input, Select, Textarea } from "./index";

describe("Field", () => {
  it("labels the input and links the hint through aria-describedby", () => {
    render(
      <Field label="Store name" hint="Shown in the header">
        <Input />
      </Field>,
    );

    const input = screen.getByRole("textbox", { name: "Store name" });
    const hint = screen.getByText("Shown in the header");
    expect(input).toHaveAccessibleDescription("Shown in the header");
    expect(input).toHaveAttribute("aria-describedby", hint.id);
    expect(input).toHaveAttribute("aria-invalid", "false");
  });

  it("marks required fields and sets aria-invalid with the error text", () => {
    render(
      <Field label="Email" required error="Enter an email address">
        <Input type="email" />
      </Field>,
    );

    const input = screen.getByRole("textbox", { name: /Email/ });
    expect(input).toBeRequired();
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Enter an email address");
  });

  it("shows an optional mark when the field is optional", () => {
    render(
      <Field label="Phone" optional>
        <Input />
      </Field>,
    );

    expect(screen.getByRole("textbox", { name: /^Phone\s+\(optional\)$/ })).not.toBeRequired();
  });

  it("counts characters against maxLength and describes the input with the counter", async () => {
    const user = userEvent.setup();

    render(
      <Field label="Headline" counter maxLength={10}>
        <Input maxLength={10} />
      </Field>,
    );

    const input = screen.getByRole("textbox", { name: "Headline" });
    expect(screen.getByText("0/10")).toBeInTheDocument();

    await user.type(input, "abc");

    expect(screen.getByText("3/10")).toBeInTheDocument();
    expect(input).toHaveAccessibleDescription(/3\/10/);
  });

  it("wires a textarea the same way", () => {
    render(
      <Field label="Description" hint="Two sentences are enough">
        <Textarea />
      </Field>,
    );

    expect(screen.getByRole("textbox", { name: "Description" })).toHaveAccessibleDescription(
      "Two sentences are enough",
    );
  });

  it("wires a select to its label", () => {
    render(
      <Field label="Currency" error="Choose a currency">
        <Select>
          <option value="">Choose</option>
          <option value="USD">USD</option>
        </Select>
      </Field>,
    );

    const select = screen.getByRole("combobox", { name: "Currency" });
    expect(select).toHaveAttribute("aria-invalid", "true");
    expect(select).toHaveAccessibleDescription("Choose a currency");
  });
});
