import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, securityHeaders } from "./security-headers";

describe("security headers", () => {
  it("lets no other site frame the app or receive its forms and data", () => {
    const policy = contentSecurityPolicy(false);
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("form-action 'self'");
    expect(policy).toContain("connect-src 'self'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("base-uri 'self'");
    expect(policy).not.toMatch(/https?:|\*/);
  });

  it("allows eval and web sockets only on the development server", () => {
    expect(contentSecurityPolicy(false)).not.toMatch(/unsafe-eval|ws:/);
    expect(contentSecurityPolicy(true)).toMatch(/unsafe-eval/);
  });

  it("sends one value per header", () => {
    const keys = securityHeaders(false).map((header) => header.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
