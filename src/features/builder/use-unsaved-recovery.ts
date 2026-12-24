import { useCallback, useEffect, useRef, useState } from "react";
import { openTabIds, tabId } from "./tab-identity";
import { clearUnsaved, listUnsaved, pickRecovery, writeUnsaved, type UnsavedEdits, type UnsavedRecord } from "./unsaved-store";

export interface Recovery {
  // Edits of an earlier visit that wait for an answer. Nothing is applied or overwritten until then.
  readonly pending: UnsavedRecord | null;
  // The edits were taken into the editor.
  readonly take: () => void;
  readonly discard: () => void;
  // Sets the current edits aside and asks about them, for loading the latest version.
  readonly setAside: (edits: UnsavedEdits) => void;
  // This tab holds nothing unsaved any more.
  readonly clear: () => void;
}

// Keeps the unsaved edits of this tab in the browser for as long as they exist, and finds the ones left behind.
export function useUnsavedRecovery(input: {
  readonly storeId: string;
  readonly productIds: readonly string[];
  readonly current: UnsavedEdits | null;
  // The draft as it is now: a record that adds nothing to it is dropped without asking.
  readonly isStale: (edits: UnsavedEdits) => boolean;
}): Recovery {
  const { storeId, current } = input;
  const [own, setOwn] = useState<string | null>(null);
  // Undefined until the browser has been read.
  const [pending, setPending] = useState<UnsavedRecord | null | undefined>(undefined);
  const latest = useRef(input);
  useEffect(() => {
    latest.current = input;
  });

  const find = useCallback(async (mine: string) => {
    const open = await openTabIds();
    for (;;) {
      const { storeId: store, productIds, isStale } = latest.current;
      const record = pickRecovery(listUnsaved(store, productIds), mine, open);
      if (record === null || !isStale(record.edits)) return record;
      clearUnsaved(store, record.tabId);
    }
  }, []);

  useEffect(() => {
    let live = true;
    void tabId().then(async (mine) => {
      const record = await find(mine);
      if (!live) return;
      setOwn(mine);
      setPending(record);
    });
    return () => {
      live = false;
    };
  }, [storeId, find]);

  useEffect(() => {
    if (own === null || pending !== null) return;
    if (current === null) clearUnsaved(storeId, own);
    else writeUnsaved(storeId, own, current);
  }, [own, pending, storeId, current]);

  return {
    pending: pending ?? null,
    take: () => {
      if (pending && pending.tabId !== own) clearUnsaved(storeId, pending.tabId);
      setPending(null);
    },
    discard: () => {
      if (!pending || own === null) return;
      clearUnsaved(storeId, pending.tabId);
      setPending(undefined);
      void find(own).then(setPending);
    },
    setAside: (edits) => {
      if (own === null) return;
      writeUnsaved(storeId, own, edits);
      setPending({ tabId: own, savedAt: Date.now(), edits });
    },
    clear: () => {
      if (own !== null) clearUnsaved(storeId, own);
    },
  };
}
