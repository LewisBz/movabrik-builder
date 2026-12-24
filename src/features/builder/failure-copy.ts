import type { ErrorCode } from "@/contract";
import type { GenerationFailure } from "./editor-state";

// What the assistant panel shows for a failed build, and the one action that can fix it.
export type FailureAction = "retry" | "sign-in" | "load-latest" | "wait";

export interface FailureCopy {
  readonly title: string;
  readonly text: string;
  readonly action: FailureAction;
}

// Plain English, sentence case. Every message says what happened and what to do, and keeps the typed text in mind.
export function describeFailure(failure: GenerationFailure, secondsLeft = 0): FailureCopy {
  if (failure.kind === "invalid-output") {
    return {
      title: "The new store did not pass our checks",
      text: "Your store is still the one you had. Try again, or describe what you sell in other words.",
      action: "retry",
    };
  }
  return describeCode(failure.error.code, secondsLeft);
}

function describeCode(code: ErrorCode, secondsLeft: number): FailureCopy {
  switch (code) {
    case "RATE_LIMITED":
      return secondsLeft > 0
        ? {
            title: "You have reached the request limit",
            text: `You can send another request in ${formatCountdown(secondsLeft)}. Your text is kept.`,
            action: "wait",
          }
        : {
            title: "You can send another request now",
            text: "The wait is over. Your text is kept.",
            action: "retry",
          };
    case "AI_UNAVAILABLE":
      return {
        title: "The assistant is unavailable",
        text: "We could not reach the assistant. Your text is kept. Try again in a few minutes.",
        action: "retry",
      };
    case "NETWORK":
      return {
        title: "You appear to be offline",
        text: "Check your connection. Your text is kept, so you can send it once you are back online.",
        action: "retry",
      };
    case "UNAUTHENTICATED":
      return {
        title: "Your session has ended",
        text: "Sign in again to continue. Your text is kept.",
        action: "sign-in",
      };
    case "CONFLICT":
      return {
        title: "The store changed in another tab",
        text: "Load the latest version to continue. Your text stays in the box.",
        action: "load-latest",
      };
    case "VALIDATION":
      return {
        title: "Check your description",
        text: "Use between 3 and 500 characters, then try again.",
        action: "retry",
      };
    case "NOT_FOUND":
      return {
        title: "We could not find this store",
        text: "Reload the page and try again.",
        action: "retry",
      };
    case "UNKNOWN":
      return {
        title: "Something went wrong",
        text: "Try again. If it keeps happening, reload the page.",
        action: "retry",
      };
  }
}

// Minutes and seconds, for a live countdown: 4:09, 59:59.
export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

// Whole seconds from `now` until `retryUntil`, never negative. Null means nothing is being waited for.
export function secondsUntil(retryUntil: number | null, now: number): number {
  if (retryUntil === null) return 0;
  return Math.max(0, Math.ceil((retryUntil - now) / 1000));
}
