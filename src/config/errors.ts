import type { GatewayError } from "@/contract";

export type ErrorCopy = {
  title: string;
  action: string;
};

function minutesLabel(seconds: number | undefined): string {
  if (seconds === undefined) return "a few minutes";
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return minutes === 1 ? "1 minute" : `${minutes} minutes`;
}

export function describeError(error: GatewayError): ErrorCopy {
  switch (error.code) {
    case "UNAUTHENTICATED":
      return { title: "You are signed out", action: "Sign in again to continue." };
    case "NOT_FOUND":
      return { title: "We could not find that", action: "Check the link, or go back and pick it again." };
    case "VALIDATION":
      return { title: "Some details are not valid", action: "Fix the highlighted fields and try again." };
    case "CONFLICT":
      return {
        title: "This changed while you were editing",
        action: "Reload the latest version and make your change again.",
      };
    case "RATE_LIMITED":
      return {
        title: "Too many requests",
        action: `Wait ${minutesLabel(error.retryAfter)}, then try again.`,
      };
    case "AI_UNAVAILABLE":
      return { title: "The assistant is unavailable", action: "Try again in a few minutes." };
    case "NETWORK":
      return { title: "You appear to be offline", action: "Check your connection and try again." };
    case "UNKNOWN":
      return { title: "Something went wrong", action: "Try again. If it keeps happening, reload the page." };
  }
}
