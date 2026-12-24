import { describe, expect, it } from "vitest";
import { describeError } from "@/config/errors";
import { wasRefused } from "@/config/refused";
import { describeFailure } from "@/features/builder/failure-copy";
import { createHttpGateway } from "./http-gateway";

const blocked = () => createHttpGateway(async () => new Response("<HTML>Request blocked</HTML>", { status: 403, headers: { "content-type": "text/html" } }));

describe("a text the firewall refuses", () => {
  it("is told apart from any other failure, so the message says what to change", async () => {
    const result = await blocked().generateStore({ storeId: "s1", prompt: "<script>alert(1)</script> perfumes", baseRevId: "r1" });
    if (result.ok) throw new Error("expected a failure");

    expect(wasRefused(result.error)).toBe(true);
    expect(describeError(result.error)).toEqual({
      title: "The security filter blocked this text",
      action: "Remove code, web addresses or symbols such as < and >, then try again.",
    });
    expect(describeFailure({ kind: "gateway", error: result.error }, 0, "es").title).toBe("El filtro de seguridad bloqueó este texto");
  });

  it("does not blame a text when the operation sends none", async () => {
    const result = await blocked().listProducts("s1");
    expect(result).toEqual({ ok: false, error: { code: "UNKNOWN" } });
  });

  it("keeps the answer of the app itself, whatever its status", async () => {
    const gateway = createHttpGateway(async () => Response.json({ ok: false, error: { code: "NOT_FOUND" } }, { status: 403 }));
    expect(await gateway.createStore({ name: "Aroma" } as never)).toEqual({ ok: false, error: { code: "NOT_FOUND" } });
  });
});
