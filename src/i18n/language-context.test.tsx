import { act, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defineCopy } from "./copy";
import { PageLanguage, PreferredLanguage, useCopy } from "./language-context";
import { saveLanguage } from "./preference";

const COPY = defineCopy({
  en: { title: "Orders", count: (n: number) => `${n} orders` },
  es: { title: "Pedidos", count: (n: number) => `${n} pedidos` },
});

function Title() {
  const copy = useCopy(COPY);
  return (
    <p>
      {copy.title}, {copy.count(3)}
    </p>
  );
}

beforeEach(() => {
  window.localStorage.clear();
  saveLanguage("en");
});

describe("the language of the app", () => {
  it("is English where nothing says otherwise", () => {
    render(<Title />);
    expect(screen.getByText("Orders, 3 orders")).toBeInTheDocument();
  });

  it("is the one of the address, and the document says so", () => {
    render(<PageLanguage language="es"><Title /></PageLanguage>);
    expect(screen.getByText("Pedidos, 3 pedidos")).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("es");
  });

  it("follows the choice of the merchant at once, and keeps it", () => {
    render(<PreferredLanguage><Title /></PreferredLanguage>);
    expect(screen.getByText("Orders, 3 orders")).toBeInTheDocument();
    act(() => saveLanguage("es"));
    expect(screen.getByText("Pedidos, 3 pedidos")).toBeInTheDocument();
    expect(window.localStorage.getItem("movabrik.language")).toBe("es");
  });

  it("follows a choice made in another tab", () => {
    render(<PreferredLanguage><Title /></PreferredLanguage>);
    window.localStorage.setItem("movabrik.language", "es");
    act(() => window.dispatchEvent(new StorageEvent("storage", { key: "movabrik.language" })));
    expect(screen.getByText("Pedidos, 3 pedidos")).toBeInTheDocument();
  });

  it("is written in the default language on the server, whatever the browser prefers", () => {
    saveLanguage("es");
    expect(renderToString(<PreferredLanguage><Title /></PreferredLanguage>)).toContain("Orders");
  });

  it("still changes when the browser blocks storage", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    render(<PreferredLanguage><Title /></PreferredLanguage>);
    act(() => saveLanguage("es"));
    expect(screen.getByText("Pedidos, 3 pedidos")).toBeInTheDocument();
    vi.restoreAllMocks();
  });
});
