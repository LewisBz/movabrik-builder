import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import HomePage from "./page";

describe("HomePage", () => {
  it("renders the headline inside the main landmark next to the brand", () => {
    render(<HomePage />);

    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Describe what you want to sell" })).toBeInTheDocument();
    expect(screen.getByText("Movabrik Builder", { selector: "span" })).toBeInTheDocument();
  });
});
