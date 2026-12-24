"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import type { Product } from "@/contract";
import { useGateway } from "@/features/gateway/provider";
import { priceSaveStore, type OutcomeListener, type RowSave, type SaveOutcome } from "./price-save-store";

export type { RowSave } from "./price-save-store";

export interface PriceSaves {
  // The price to show for a product: the optimistic one while saving, else the last price the gateway accepted,
  // else the price the list was read with. A failed save shows the accepted price again: the rollback.
  readonly shownPrice: (product: Product) => number;
  readonly saveOf: (productId: string) => RowSave | undefined;
  readonly save: (productId: string, price: number, text: string, whenAway?: OutcomeListener) => Promise<boolean>;
  readonly dismiss: (productId: string) => void;
  // Forgets the accepted prices once the list has been read again, which now holds them.
  readonly forgetAccepted: () => void;
  readonly savingCount: number;
}

export function usePriceSaves(
  storeId: string,
  onAccepted: (product: Product) => void,
  onFailed?: (outcome: SaveOutcome) => void,
): PriceSaves {
  const gateway = useGateway();
  const store = priceSaveStore(gateway, storeId);
  const { saves, accepted } = useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot);
  const handlers = useRef({ onAccepted, onFailed });

  useEffect(() => {
    handlers.current = { onAccepted, onFailed };
  });

  useEffect(
    () =>
      store.listen((outcome) => {
        if (outcome.ok) handlers.current.onAccepted(outcome.product);
        else handlers.current.onFailed?.(outcome);
      }),
    [store],
  );

  const shownPrice = useCallback(
    (product: Product): number => {
      const pending = saves[product.id];
      if (pending?.status === "saving") return pending.price;
      return accepted[product.id] ?? product.price;
    },
    [saves, accepted],
  );

  const saveOf = useCallback((productId: string) => saves[productId], [saves]);
  const savingCount = Object.values(saves).filter((item) => item.status === "saving").length;

  return { shownPrice, saveOf, save: store.save, dismiss: store.dismiss, forgetAccepted: store.forgetAccepted, savingCount };
}
