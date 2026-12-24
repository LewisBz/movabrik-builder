"use client";

import { useEffectEvent, useId, useLayoutEffect, useSyncExternalStore } from "react";

declare global {
  interface Window {
    // Written by EarlyPressScript.
    earlyPresses?: string[];
  }
}

const NEVER = () => () => undefined;

// Spread the result on a button drawn by the server. If the visitor pressed it before the page could answer, `press`
// runs once, as soon as it can. Afterwards the button is an ordinary one.
export function useEarlyPress(press: () => void): { readonly "data-early-press"?: string } {
  const id = useId();
  const act = useEffectEvent(press);

  useLayoutEffect(() => {
    const presses = window.earlyPresses;
    if (presses === undefined || !presses.includes(id)) return;
    window.earlyPresses = presses.filter((pressed) => pressed !== id);
    document.querySelector(`[data-early-press="${CSS.escape(id)}"]`)?.removeAttribute("aria-busy");
    act();
  }, [id]);

  const waiting = useSyncExternalStore(
    NEVER,
    () => false,
    () => true,
  );
  return waiting ? { "data-early-press": id } : {};
}
