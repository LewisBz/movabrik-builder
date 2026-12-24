"use client";

import { useSyncExternalStore } from "react";

// One shared clock for countdowns. It ticks once a second only while something subscribes to it, so the page
// does not re-render at all when nothing is waiting.
let current = Date.now();
let timer: number | undefined;
const listeners = new Set<() => void>();

function tick() {
  current = Date.now();
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  // Refreshed on subscription, so the first render after a wait starts is already correct.
  current = Date.now();
  listeners.add(listener);
  timer ??= window.setInterval(tick, 1000);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer !== undefined) {
      window.clearInterval(timer);
      timer = undefined;
    }
  };
}

function ignore(): () => void {
  return () => {};
}

function snapshot(): number {
  return current;
}

function serverSnapshot(): number {
  return 0;
}

// The current time, refreshed every second while `active`.
export function useClock(active: boolean): number {
  return useSyncExternalStore(active ? subscribe : ignore, snapshot, serverSnapshot);
}
