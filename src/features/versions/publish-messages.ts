import type { GatewayError } from "@/contract";
import { describeError } from "@/config/errors";
import type { Language } from "@/i18n/language";
import { PUBLISH_COPY } from "./publish-copy";
import type { PublishResult } from "./publish-flow";

function explain(error: GatewayError, language: Language): string {
  const copy = describeError(error, language);
  return `${copy.title}. ${copy.action}`;
}

// A publish that did not publish. Kept as the outcome, so its words follow the language on screen.
export type PublishFailure = Exclude<PublishResult, { readonly kind: "published" }>;

// Says exactly what happened: the number, the changes and the store are reported separately.
export function publishFailureText(failure: PublishFailure, language: Language = "en"): string {
  const copy = PUBLISH_COPY[language];
  switch (failure.kind) {
    case "busy":
      return copy.busy;
    case "invalid-fields":
      return copy.invalidFields;
    case "save-failed":
      if (failure.error.code === "CONFLICT") return copy.conflict;
      return copy.saveFailed(explain(failure.error, language));
    case "number-not-saved":
      return copy.numberNotSaved(explain(failure.error, language));
    case "publish-failed":
      return failure.numberSaved
        ? copy.numberSavedNotPublished(explain(failure.error, language))
        : copy.notPublishedText(explain(failure.error, language));
  }
}

export function publishFailureMessage(result: PublishResult, language: Language = "en"): string | null {
  return result.kind === "published" ? null : publishFailureText(result, language);
}

export function settingsFailureMessage(error: GatewayError, language: Language = "en"): string {
  return PUBLISH_COPY[language].settingsNotSaved(explain(error, language));
}
