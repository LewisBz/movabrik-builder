import { useEffect, useSyncExternalStore } from "react";

export interface LateState<T> {
  // Null until it arrives.
  readonly code: T | null;
  readonly failed: boolean;
}

export interface LateCode<T> {
  readonly read: () => LateState<T>;
  readonly subscribe: (onChange: () => void) => () => void;
  // Starts the download, or starts it again after a failure. Does nothing while one is running or once it arrived.
  readonly ask: () => void;
}

// Code that most visits do not need, downloaded when it is wanted. Every place that shows it shares one state, so one
// retry serves all of them. React.lazy keeps a failure for good, which leaves a button dead after a cut in the signal.
export function lateCode<T>(load: () => Promise<T>): LateCode<T> {
  let state: LateState<T> = { code: null, failed: false };
  let running = false;
  const listeners = new Set<() => void>();

  function set(next: LateState<T>) {
    state = next;
    for (const listener of listeners) listener();
  }

  return {
    read: () => state,
    subscribe(onChange) {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    ask() {
      if (running || state.code !== null) return;
      running = true;
      if (state.failed) set({ code: null, failed: false });
      load()
        .then(
          (code) => ({ code, failed: false }),
          () => ({ code: null, failed: true }),
        )
        .then((next) => {
          running = false;
          set(next);
        });
    },
  };
}

// `wanted` is false while there is no use for it. After a failure it tries again by itself when the connection is back.
export function useLateCode<T>(late: LateCode<T>, wanted: boolean): LateState<T> {
  const state = useSyncExternalStore(late.subscribe, late.read, late.read);

  useEffect(() => {
    if (!wanted) return;
    late.ask();
    window.addEventListener("online", late.ask);
    return () => window.removeEventListener("online", late.ask);
  }, [late, wanted]);

  return state;
}
