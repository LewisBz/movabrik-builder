import { act } from "@testing-library/react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EarlyPressScript } from "./early-press-script";
import { useEarlyPress } from "./use-early-press";

function Buy({ onPress }: { readonly onPress: () => void }) {
  const early = useEarlyPress(onPress);
  return (
    <button type="button" {...early} onClick={onPress}>
      Buy
    </button>
  );
}

let host: HTMLDivElement;
let root: Root | undefined;
let listener: ((event: Event) => void) | undefined;

// The page as the server sends it, with its script run, as a browser does before React arrives.
function open(onPress: () => void) {
  host.innerHTML = renderToString(<Buy onPress={onPress} />);
  const code = /<script>(.*?)<\/script>/.exec(renderToString(<EarlyPressScript />))?.[1];
  if (code === undefined) throw new Error("script missing");
  const add = vi.spyOn(window, "addEventListener").mockImplementation((type, handler) => {
    if (type === "click" && typeof handler === "function") listener = handler;
  });
  // The markup escapes nothing here: the code has no characters that HTML would change.
  new Function("window", "addEventListener", code)(window, window.addEventListener);
  add.mockRestore();
  if (listener === undefined) throw new Error("the script listens to nothing");
  window.addEventListener("click", listener, true);
}

const button = () => host.querySelector("button") as HTMLButtonElement;

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
});

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  host.remove();
  if (listener !== undefined) window.removeEventListener("click", listener, true);
  delete window.earlyPresses;
});

describe("a button pressed before the page is ready", () => {
  it("acts once when the page is ready, however often it was pressed", async () => {
    const onPress = vi.fn();
    open(onPress);
    button().click();
    button().click();
    expect(onPress).not.toHaveBeenCalled();
    expect(button()).toHaveAttribute("aria-busy", "true");

    await act(async () => {
      root = hydrateRoot(host, <Buy onPress={onPress} />);
    });
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(button()).not.toHaveAttribute("aria-busy");
  });

  it("is an ordinary button afterwards", async () => {
    const onPress = vi.fn();
    open(onPress);
    await act(async () => {
      root = hydrateRoot(host, <Buy onPress={onPress} />);
    });
    expect(onPress).not.toHaveBeenCalled();
    act(() => button().click());
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(window.earlyPresses).toBeUndefined();
    expect(button()).not.toHaveAttribute("data-early-press");
  });
});
