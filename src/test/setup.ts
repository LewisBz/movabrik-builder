import "@testing-library/jest-dom/vitest";
import { act, cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// jsdom does not implement the native modal dialog API. This mirrors the browser behaviour
// the components rely on: showModal opens the dialog, Escape fires a cancelable cancel event
// and then closes it, and close fires a close event.
if (typeof HTMLDialogElement !== "undefined" && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.hasAttribute("open")) return;
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const openDialogs = document.querySelectorAll<HTMLDialogElement>("dialog[open]");
    const top = openDialogs[openDialogs.length - 1];
    if (!top) return;
    const cancel = new Event("cancel", { cancelable: true });
    top.dispatchEvent(cancel);
    if (!cancel.defaultPrevented) top.close();
  });
}

// jsdom does no layout, so nothing changes its size. This reports once for each element, as a browser does when it starts
// to observe it.
if (typeof window !== "undefined" && typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class {
    readonly #callback: ResizeObserverCallback;
    readonly #waiting = new Set<Element>();
    constructor(callback: ResizeObserverCallback) {
      this.#callback = callback;
    }
    observe(target: Element) {
      this.#waiting.add(target);
      queueMicrotask(() => {
        if (this.#waiting.delete(target)) act(() => this.#callback([], this));
      });
    }
    unobserve(target: Element) {
      this.#waiting.delete(target);
    }
    disconnect() {
      this.#waiting.clear();
    }
  };
}

afterEach(() => {
  cleanup();
});
