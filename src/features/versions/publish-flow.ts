import type { GatewayError, Result, Store, StorefrontGateway } from "@/contract";
import { settle, type GatewayCall } from "@/features/gateway/hooks";

export type Change = <T>(operation: GatewayCall<T>) => Promise<Result<T>>;

// The change function without a store to refresh: used where the store context is not mounted.
export function changeFor(gateway: StorefrontGateway): Change {
  return (operation) => settle(() => operation(gateway));
}

export type PublishOutcome =
  // `savedFirst` marks a publication that had to save the unsaved changes before it.
  | { readonly kind: "published"; readonly store: Store; readonly savedFirst?: boolean }
  // The number was not saved, so nothing was published.
  | { readonly kind: "number-not-saved"; readonly error: GatewayError }
  // `numberSaved` tells the user whether the number they typed is already stored.
  | { readonly kind: "publish-failed"; readonly error: GatewayError; readonly numberSaved: boolean };

export interface PublishInput {
  readonly storeId: string;
  readonly revisionId: string;
  // Only given when the number changed: it is saved first, and only then is the store published.
  readonly whatsappPhone?: string | null;
}

export async function publishStore(change: Change, input: PublishInput): Promise<PublishOutcome> {
  const numberChanged = input.whatsappPhone !== undefined;
  if (input.whatsappPhone !== undefined) {
    const whatsappPhone = input.whatsappPhone;
    const saved = await change((gateway) => gateway.updateStoreSettings({ storeId: input.storeId, whatsappPhone }));
    if (!saved.ok) return { kind: "number-not-saved", error: saved.error };
  }
  const published = await change((gateway) => gateway.publishRevision({ storeId: input.storeId, revisionId: input.revisionId }));
  if (!published.ok) return { kind: "publish-failed", error: published.error, numberSaved: numberChanged };
  return { kind: "published", store: published.data };
}

// Everything the publish control can be told about one attempt, including the two that happen before publishing.
export type PublishResult = PublishOutcome | { readonly kind: "save-failed"; readonly error: GatewayError } | { readonly kind: "busy" } | { readonly kind: "invalid-fields" };
