import type { Result, Store, StorefrontGateway } from "@/contract";
import { settle } from "./hooks";

// The dashboard needs the session and then the store. Asked for one after the other, a slow connection pays the
// trip twice before anything shows, so the store is asked for together with the session and waits here.
const waiting = new WeakMap<StorefrontGateway, Promise<Result<Store | null>>>();

export function askForStoreEarly(gateway: StorefrontGateway): void {
  if (!waiting.has(gateway)) waiting.set(gateway, settle(() => gateway.getMyStore()));
}

// Handed over once. Without a session the early answer is a refusal, and then the store is asked for as usual.
export async function firstStoreRead(gateway: StorefrontGateway): Promise<Result<Store | null>> {
  const early = waiting.get(gateway);
  waiting.delete(gateway);
  const answer = early === undefined ? null : await early;
  return answer !== null && answer.ok ? answer : settle(() => gateway.getMyStore());
}
