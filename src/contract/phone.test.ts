import { describe, expect, it } from "vitest";
import { phoneKey } from "./phone";

describe("phoneKey", () => {
  it("reads one number the same however it is written", () => {
    const written = ["3001234567", "300 123 4567", "+57 300-123-4567", "57 (300) 1234567", "0057 300 123 4567"];
    expect(new Set(written.map((phone) => phoneKey(phone, "COP")))).toEqual(new Set(["3001234567"]));
  });

  it("keeps a number that only starts like the calling code", () => {
    expect(phoneKey("5712345678", "COP")).toBe("5712345678");
    expect(phoneKey("+1 305 555 0100", "COP")).toBe("13055550100");
  });

  it("never answers an empty key", () => {
    expect(phoneKey(" no phone ", "COP")).toBe("no phone");
  });
});
