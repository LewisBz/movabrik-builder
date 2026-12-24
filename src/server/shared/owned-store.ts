import type { Store } from "@/contract";

declare const owned: unique symbol;

// The id of a store that was found inside the active organization. Only the stores module creates one, so a
// function that asks for an OwnedStoreId cannot be called with an id that came straight from a request.
export type OwnedStoreId = string & { readonly [owned]: true };

export type OwnedStore = Store & { readonly id: OwnedStoreId };
