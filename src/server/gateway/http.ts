import type { ErrorCode, GatewayOperation, Result, StorefrontGateway } from "@/contract";
import { fail } from "@/server/shared/result";

// Every operation of the contract. The type makes this list fail to compile when one is missing.
const OPERATIONS: Readonly<Record<GatewayOperation, true>> = {
  getSession: true,
  signUp: true,
  signIn: true,
  signOut: true,
  requestPasswordReset: true,
  startDemo: true,
  getMyStore: true,
  createStore: true,
  updateStoreSettings: true,
  generateStore: true,
  saveRevision: true,
  listRevisions: true,
  restoreRevision: true,
  publishRevision: true,
  listProducts: true,
  importCatalog: true,
  updateProductPrice: true,
  getPublishedStore: true,
  createOrder: true,
  listOrders: true,
  listCustomers: true,
};

const STATUS: Readonly<Record<ErrorCode, number>> = {
  UNAUTHENTICATED: 401,
  NOT_FOUND: 404,
  VALIDATION: 400,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  AI_UNAVAILABLE: 503,
  NETWORK: 502,
  UNKNOWN: 500,
};

// A snapshot with every text at its limit is far smaller than this.
const MAX_BODY_BYTES = 128 * 1024;

export function isOperation(name: string): name is GatewayOperation {
  return Object.hasOwn(OPERATIONS, name);
}

// Runs one operation sent by the browser as POST {"input": ...}, and answers its Result as JSON.
export async function handleGatewayRequest(
  request: Request,
  operation: string,
  createGateway: () => Promise<StorefrontGateway>,
): Promise<Response> {
  if (!isOperation(operation)) return answer(fail("NOT_FOUND"));
  if (!isSameSite(request)) return answer(fail("UNAUTHENTICATED"));
  const input = await readInput(request);
  if (!input.ok) return answer(input);
  const gateway = await createGateway();
  // Each operation checks its own input, so whatever the browser sent can be passed on.
  const run = gateway[operation] as (input: unknown) => Promise<Result<unknown>>;
  return answer(await run(input.data));
}

// Together with the SameSite cookie and the JSON content type, this keeps other sites from acting for a user.
function isSameSite(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  return site === null || site === "same-origin";
}

async function readInput(request: Request): Promise<Result<unknown>> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail("VALIDATION");
  const text = await request.text();
  if (Buffer.byteLength(text) > MAX_BODY_BYTES) return fail("VALIDATION");
  try {
    const body: unknown = JSON.parse(text);
    if (typeof body !== "object" || body === null) return fail("VALIDATION");
    return { ok: true, data: "input" in body ? body.input : undefined };
  } catch {
    return fail("VALIDATION");
  }
}

function answer(result: Result<unknown>): Response {
  const headers: Record<string, string> = { "cache-control": "no-store" };
  if (!result.ok && result.error.retryAfter !== undefined) headers["retry-after"] = String(result.error.retryAfter);
  return Response.json(result, { status: result.ok ? 200 : STATUS[result.error.code], headers });
}
