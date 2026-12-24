import type { GatewayError } from "@/contract";
import { describeError } from "@/config/errors";
import type { PublishResult } from "./publish-flow";

function explain(error: GatewayError): string {
  const copy = describeError(error);
  return `${copy.title}. ${copy.action}`;
}

// Says exactly what happened: the number, the changes and the store are reported separately.
export function publishFailureMessage(result: PublishResult): string | null {
  switch (result.kind) {
    case "published":
      return null;
    case "busy":
      return "Wait for the current change to finish, then publish again.";
    case "invalid-fields":
      return "Fix the highlighted fields first, then publish. Nothing was published.";
    case "save-failed":
      if (result.error.code === "CONFLICT") {
        return "A newer version was saved elsewhere, so nothing was published. Your edits are kept: open Save version to load the latest or save yours on top, then publish.";
      }
      return `Your changes were not saved, so nothing was published. ${explain(result.error)}`;
    case "number-not-saved":
      return `Your WhatsApp number was not saved, so the store was not published. ${explain(result.error)}`;
    case "publish-failed":
      return result.numberSaved
        ? `Your WhatsApp number is saved, but the store was not published. ${explain(result.error)}`
        : `The store was not published. ${explain(result.error)}`;
  }
}

export function settingsFailureMessage(error: GatewayError): string {
  return `Store settings were not saved. ${explain(error)}`;
}
