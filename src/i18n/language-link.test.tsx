import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PageLanguage } from "./language-context";
import { LanguageLink } from "./language-link";
import { saveLanguage } from "./preference";

const navigation = vi.hoisted(() => ({ pathname: "/login" }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
}));

function openAddress(pathname: string, search = "") {
  navigation.pathname = pathname;
  window.history.replaceState({}, "", `${pathname}${search}`);
}

describe("LanguageLink", () => {
  beforeEach(() => {
    window.localStorage.clear();
    saveLanguage("en");
  });

  afterEach(() => {
    openAddress("/");
  });

  it("names the other language in itself, with its language attributes", () => {
    openAddress("/login");
    render(<PageLanguage language="en"><LanguageLink /></PageLanguage>);

    const link = screen.getByRole("link", { name: "Español" });
    expect(link).toHaveAttribute("lang", "es");
    expect(link).toHaveAttribute("hreflang", "es");
  });

  it("keeps the query of the page, such as the address to return to after sign-in", () => {
    openAddress("/login", "?next=%2Forders");
    render(<PageLanguage language="en"><LanguageLink /></PageLanguage>);

    expect(screen.getByRole("link", { name: "Español" })).toHaveAttribute("href", "/es/login?next=%2Forders");
  });

  it("goes back to the English address from a Spanish page", () => {
    openAddress("/es/login", "?next=%2Forders");
    render(<PageLanguage language="es"><LanguageLink /></PageLanguage>);

    expect(screen.getByRole("link", { name: "English" })).toHaveAttribute("href", "/login?next=%2Forders");
  });

  it("remembers the choice for the dashboard when it is used", () => {
    openAddress("/");
    render(<PageLanguage language="en"><LanguageLink /></PageLanguage>);

    fireEvent.click(screen.getByRole("link", { name: "Español" }));

    expect(window.localStorage.getItem("movabrik.language")).toBe("es");
  });
});
