import type { KeyboardEvent } from "react";

// Below the large screen the panel covers the whole page, so Tab must not wander into what it hides.
export function keepFocusOnScreen(event: KeyboardEvent<HTMLElement>) {
  const panel = event.currentTarget;
  if (event.key !== "Tab" || window.getComputedStyle(panel).position !== "fixed") return;
  const stops = [...panel.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")];
  const [first, last] = [stops[0], stops.at(-1)];
  const active = document.activeElement;
  // The heading takes the focus on opening and is not a tab stop, so going back from it wraps around too.
  const leaving = event.shiftKey ? active === first || !stops.includes(active as HTMLElement) : active === last;
  if (!leaving) return;
  event.preventDefault();
  (event.shiftKey ? last : first)?.focus();
}
