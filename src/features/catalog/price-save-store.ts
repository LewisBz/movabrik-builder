import type { GatewayError, Product, Result, StorefrontGateway } from "@/contract";
import { settle } from "@/features/gateway/hooks";

// One price save as a row sees it. "saving" shows the new price at once; "failed" keeps the text the user typed,
// so nothing is lost, and the row offers to try again.
export interface RowSave {
  readonly price: number;
  readonly text: string;
  readonly status: "saving" | "failed";
  readonly error?: GatewayError;
}

export interface PriceSaveState {
  readonly saves: Readonly<Record<string, RowSave>>;
  // Prices the gateway accepted that the list has not been read with yet.
  readonly accepted: Readonly<Record<string, number>>;
}

// The end of the last change to a product. Earlier changes that a later one replaces are never reported.
export type SaveOutcome = { readonly productId: string } & (
  | { readonly ok: true; readonly product: Product }
  | { readonly ok: false; readonly error: GatewayError }
);

export type OutcomeListener = (outcome: SaveOutcome) => void;

export interface PriceSaveStore {
  readonly snapshot: () => PriceSaveState;
  readonly subscribe: (onChange: () => void) => () => void;
  readonly listen: (listener: OutcomeListener) => () => void;
  // `whenAway` reports the outcome when no screen is listening by then.
  readonly save: (productId: string, price: number, text: string, whenAway?: OutcomeListener) => Promise<boolean>;
  readonly dismiss: (productId: string) => void;
  readonly forgetAccepted: () => void;
}

// The saves outlive the screen that started them: a merchant can leave and come back while one is in flight.
const stores = new WeakMap<StorefrontGateway, Map<string, PriceSaveStore>>();

export function priceSaveStore(gateway: StorefrontGateway, storeId: string): PriceSaveStore {
  const byStore = stores.get(gateway) ?? new Map<string, PriceSaveStore>();
  stores.set(gateway, byStore);
  const existing = byStore.get(storeId);
  if (existing) return existing;
  const created = createStore(gateway, storeId);
  byStore.set(storeId, created);
  return created;
}

// The browser asks before the page is closed or reloaded, because the write in flight would be lost.
function warnBeforeUnload(event: BeforeUnloadEvent) {
  event.preventDefault();
  event.returnValue = "";
}

function createStore(gateway: StorefrontGateway, storeId: string): PriceSaveStore {
  let state: PriceSaveState = { saves: {}, accepted: {} };
  const changes = new Set<() => void>();
  const listeners = new Set<OutcomeListener>();
  // Writes to one product go one after the other, and only the last one decides what the row says.
  const chains = new Map<string, Promise<unknown>>();
  const latest = new Map<string, number>();
  let inFlight = 0;

  function set(next: PriceSaveState) {
    state = next;
    changes.forEach((onChange) => onChange());
  }

  function report(outcome: SaveOutcome, whenAway: OutcomeListener | undefined) {
    if (listeners.size === 0) whenAway?.(outcome);
    else listeners.forEach((listener) => listener(outcome));
  }

  function save(productId: string, price: number, text: string, whenAway?: OutcomeListener): Promise<boolean> {
    const ticket = (latest.get(productId) ?? 0) + 1;
    latest.set(productId, ticket);
    if (inFlight === 0) window.addEventListener("beforeunload", warnBeforeUnload);
    inFlight += 1;
    set({ ...state, saves: { ...state.saves, [productId]: { price, text, status: "saving" } } });

    const previous = chains.get(productId) ?? Promise.resolve();
    const done = previous.then(async () => {
      const result: Result<Product> = await settle(() => gateway.updateProductPrice({ storeId, productId, price }));
      inFlight -= 1;
      if (inFlight === 0) window.removeEventListener("beforeunload", warnBeforeUnload);
      const newest = latest.get(productId) === ticket;
      const accepted = result.ok ? { ...state.accepted, [productId]: result.data.price } : state.accepted;
      if (!newest) {
        set({ ...state, accepted });
        return result.ok;
      }
      if (result.ok) {
        set({ saves: withoutKey(state.saves, productId), accepted });
        report({ productId, ok: true, product: result.data }, whenAway);
      } else {
        const failed: RowSave = { price, text, status: "failed", error: result.error };
        set({ saves: { ...state.saves, [productId]: failed }, accepted });
        report({ productId, ok: false, error: result.error }, whenAway);
      }
      return result.ok;
    });
    chains.set(productId, done);
    return done;
  }

  return {
    snapshot: () => state,
    subscribe(onChange) {
      changes.add(onChange);
      return () => changes.delete(onChange);
    },
    listen(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    save,
    dismiss: (productId) => set({ ...state, saves: withoutKey(state.saves, productId) }),
    forgetAccepted() {
      if (Object.keys(state.accepted).length > 0) set({ ...state, accepted: {} });
    },
  };
}

function withoutKey<T>(record: Readonly<Record<string, T>>, key: string): Readonly<Record<string, T>> {
  const copy: Record<string, T> = { ...record };
  delete copy[key];
  return copy;
}
