import type { DemoStart, Result, StorefrontGateway } from "@/contract";
import { settle } from "@/features/gateway/hooks";

let inFlight: Promise<Result<DemoStart>> | null = null;

// One demo start at a time for the whole page, so two buttons or a double click never create two stores.
export function startDemoOnce(gateway: StorefrontGateway): Promise<Result<DemoStart>> {
  inFlight ??= settle(() => gateway.startDemo()).finally(() => {
    inFlight = null;
  });
  return inFlight;
}
