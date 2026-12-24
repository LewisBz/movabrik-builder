import { useEffectEvent, useLayoutEffect, useSyncExternalStore, type RefObject } from "react";

const subscribe = () => () => undefined;

// For forms drawn by the server. A visitor may type before the scripts arrive: React then keeps the text on screen
// but not in its state, and the next render wipes it. So the fields are read once, before that render can happen.
// Returns whether the form is interactive. Until it is, its submit button must be disabled: that also stops Enter
// from sending the form, password included, the way a browser does it on its own.
export function useEarlyInput(
  form: RefObject<HTMLFormElement | null>,
  apply: (typed: Readonly<Record<string, string>>) => void,
): boolean {
  const take = useEffectEvent(() => {
    const typed: Record<string, string> = {};
    for (const element of Array.from(form.current?.elements ?? [])) {
      if (element instanceof HTMLInputElement && element.name && element.value) typed[element.name] = element.value;
    }
    if (Object.keys(typed).length > 0) apply(typed);
  });

  useLayoutEffect(() => take(), []);

  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

// The button looks the same while it waits, so nothing flickers when the page becomes interactive.
export const WAITING_BUTTON = "disabled:cursor-progress disabled:opacity-100";
