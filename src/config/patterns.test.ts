import { describe, expect, it } from "vitest";
import { z } from "zod";
import * as contract from "@/contract";
import { E164_DIGITS_PATTERN, EMAIL_PATTERN, ID_PATTERN } from "./patterns";

describe("patterns", () => {
  it("are the ones the contract checks with", () => {
    expect(ID_PATTERN).toEqual(contract.ID_PATTERN);
    expect(E164_DIGITS_PATTERN).toEqual(contract.E164_DIGITS_PATTERN);
    expect(EMAIL_PATTERN).toEqual(z.regexes.email);
  });
});
