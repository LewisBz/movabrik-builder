import { useCallback, useEffect, useRef, useState } from "react";
import { setLeaveGuard } from "@/features/shell/leave-guard";

export interface LeaveQuestion {
  readonly asking: boolean;
  // Said instead of the usual explanation, when the way out loses more.
  readonly warning: string | undefined;
  readonly leave: () => void;
  readonly stay: () => void;
}

// The parts of the Navigation API used here. A browser without it has no way to hold Back or Forward.
interface TraversalEvent extends Event {
  readonly navigationType: string;
  readonly destination: { readonly url: string; readonly key: string };
}

interface Traversals extends EventTarget {
  traverseTo(key: string): unknown;
}

// WebKit (Safari, and every browser on iOS) offers the API, but after a held move its history stays one step off: the
// next Back leaves the app without asking. There it is better not to hold at all and to offer the edits on return.
function traversals(): Traversals | undefined {
  if (navigator.vendor.startsWith("Apple")) return undefined;
  return (window as { readonly navigation?: Traversals }).navigation;
}

// Asks before unsaved work is left: closing or reloading, a link, Back and Forward, and actions such as sign out.
export function useLeaveGuard(unsaved: boolean): LeaveQuestion {
  const [pending, setPending] = useState<{ readonly proceed: () => void; readonly warning?: string } | null>(null);
  const active = useRef(unsaved);
  useEffect(() => {
    active.current = unsaved;
  }, [unsaved]);

  const ask = useCallback((proceed: () => void, warning?: string) => {
    if (!active.current) return false;
    setPending({ proceed, warning });
    return true;
  }, []);

  useEffect(() => setLeaveGuard(ask), [ask]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (!active.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  useEffect(() => {
    const intercept = (event: MouseEvent) => {
      if (!active.current || event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
      // A link that opens elsewhere leaves this page where it is.
      if (!(anchor instanceof HTMLAnchorElement) || (anchor.target !== "" && anchor.target !== "_self")) return;
      const target = new URL(anchor.href);
      // Another site is covered by the warning of the browser.
      if (target.origin !== window.location.origin) return;
      if (target.pathname === window.location.pathname && target.search === window.location.search) return;
      event.preventDefault();
      event.stopPropagation();
      ask(() => window.location.assign(target.href));
    };
    document.addEventListener("click", intercept, true);
    return () => document.removeEventListener("click", intercept, true);
  }, [ask]);

  // Back and Forward. The router reacts to the move before any later listener can, so it is held before it happens.
  // The browser lets a page hold one move per interaction, so a second press without one leaves: the edits are kept.
  useEffect(() => {
    const navigation = traversals();
    if (navigation === undefined) return;
    const hold = (event: Event) => {
      const { navigationType, destination, cancelable } = event as TraversalEvent;
      if (!active.current || navigationType !== "traverse" || !cancelable) return;
      if (new URL(destination.url).pathname === window.location.pathname) return;
      event.preventDefault();
      ask(() => {
        // The guard was switched off by the answer.
        navigation.traverseTo(destination.key);
      });
    };
    navigation.addEventListener("navigate", hold);
    return () => navigation.removeEventListener("navigate", hold);
  }, [ask]);

  return {
    asking: pending !== null,
    warning: pending?.warning,
    leave: () => {
      // The guard is switched off first, so the same move is not asked about twice.
      active.current = false;
      setPending(null);
      pending?.proceed();
    },
    stay: () => setPending(null),
  };
}
