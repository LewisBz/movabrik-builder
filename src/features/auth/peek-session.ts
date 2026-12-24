import { createHttpGateway } from "@/features/gateway/http-gateway";
import { isAmplifySource, isSimulatedSource } from "@/features/gateway/source";
import { MOCK_STORAGE_KEY } from "@/mocks/storage-key";

// Whether a session is open, read without the gateway of the simulated data and the validation code that comes with
// it, so the public pages stay light. It only chooses between two labels: the button checks properly before it acts.
// Null when it cannot be told from here, and the caller asks the gateway instead.
export async function peekSession(): Promise<boolean | null> {
  if (isAmplifySource()) {
    const result = await createHttpGateway().getSession();
    return result.ok && result.data !== null;
  }
  if (!isSimulatedSource()) return null;
  try {
    const raw = window.localStorage.getItem(MOCK_STORAGE_KEY);
    if (raw === null) return false;
    const state: unknown = JSON.parse(raw);
    return typeof state === "object" && state !== null && "session" in state && typeof state.session === "object" && state.session !== null;
  } catch {
    // Storage is blocked, or holds something else: the gateway knows what it does then.
    return null;
  }
}
