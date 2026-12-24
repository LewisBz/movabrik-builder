import { z } from "zod";
import { MONEY_MAX_MINOR, type Range } from "./limits";

export const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const E164_DIGITS_PATTERN = /^[1-9]\d{7,14}$/;

export const idSchema = z.string().regex(ID_PATTERN, "Invalid identifier");

export function textSchema(range: Range) {
  return z.string().trim().min(range.min).max(range.max);
}

export const moneySchema = z.number().int().min(0).max(MONEY_MAX_MINOR);

export const signedMoneySchema = z.number().int().min(-MONEY_MAX_MINOR).max(MONEY_MAX_MINOR);

export const whatsappPhoneSchema = z.string().regex(E164_DIGITS_PATTERN, "Expected E.164 digits without the plus sign");
