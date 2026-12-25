import { REFUSED_ERROR } from "@/config/refused";
import type { GatewayOperation, Result, StorefrontGateway } from "@/contract";

// Amplify ends a request after 60 seconds, so an answer that takes longer will not come.
export const HTTP_TIMEOUT_MS = 65_000;

// The operations that send words someone typed. Only there can the firewall object to a text.
const SENDS_TEXT: ReadonlySet<GatewayOperation> = new Set(["signUp", "createStore", "updateStoreSettings", "generateStore", "proposeEdits", "saveRevision", "createProduct", "createOrder"]);

export type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

// Browser code: the real source. Each operation is one POST to this app's server, which holds the session cookie.
export function createHttpGateway(send: Fetcher = (url, init) => fetch(url, init)): StorefrontGateway {
  const call = <T>(operation: GatewayOperation, input?: unknown): Promise<Result<T>> =>
    post(operation, `/api/gateway/${operation}`, { headers: { "content-type": "application/json" }, body: JSON.stringify({ input }) });

  async function post<T>(operation: GatewayOperation, url: string, init: Pick<RequestInit, "headers" | "body">): Promise<Result<T>> {
    let response: Response;
    try {
      response = await send(url, {
        ...init,
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
      });
    } catch {
      return { ok: false, error: { code: "NETWORK" } };
    }
    const body: unknown = await response.json().catch(() => null);
    if (isResult<T>(body)) return body;
    return { ok: false, error: response.status === 403 && SENDS_TEXT.has(operation) ? REFUSED_ERROR : { code: "UNKNOWN" } };
  }

  return {
    getSession: () => call("getSession"),
    signUp: (input) => call("signUp", input),
    signIn: (input) => call("signIn", input),
    signOut: () => call("signOut"),
    requestPasswordReset: (input) => call("requestPasswordReset", input),
    resetPassword: (input) => call("resetPassword", input),
    startDemo: () => call("startDemo"),
    getMyStore: () => call("getMyStore"),
    createStore: (input) => call("createStore", input),
    updateStoreSettings: (input) => call("updateStoreSettings", input),
    generateStore: (input) => call("generateStore", input),
    proposeEdits: (input) => call("proposeEdits", input),
    saveRevision: (input) => call("saveRevision", input),
    listRevisions: (storeId) => call("listRevisions", storeId),
    restoreRevision: (input) => call("restoreRevision", input),
    publishRevision: (input) => call("publishRevision", input),
    listProducts: (storeId) => call("listProducts", storeId),
    importCatalog: (storeId) => call("importCatalog", storeId),
    updateProductPrice: (input) => call("updateProductPrice", input),
    createProduct: (input) => call("createProduct", input),
    updateProductPhoto: (input) => call("updateProductPhoto", input),
    // The bytes travel as they are: as JSON they would be a third larger.
    uploadPhoto: ({ storeId, image }) =>
      post("uploadPhoto", `/api/photos?store=${encodeURIComponent(storeId)}`, { headers: { "content-type": image.type }, body: image }),
    listPhotos: (storeId) => call("listPhotos", storeId),
    getPublishedStore: (slug) => call("getPublishedStore", slug),
    createOrder: (input) => call("createOrder", input),
    listCustomers: (storeId) => call("listCustomers", storeId),
    listOrders: (storeId) => call("listOrders", storeId),
  };
}

// An answer that did not come from the gateway, such as an error page of the platform, has another shape.
function isResult<T>(body: unknown): body is Result<T> {
  if (typeof body !== "object" || body === null || !("ok" in body)) return false;
  if (body.ok === true) return "data" in body;
  return body.ok === false && "error" in body && typeof body.error === "object" && body.error !== null && "code" in body.error;
}
