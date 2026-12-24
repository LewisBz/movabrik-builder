// The contract keeps these next to its schemas, and importing them from there would bring the whole validation
// library to pages that only check one field. patterns.test.ts keeps both copies equal.
export const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
export const E164_DIGITS_PATTERN = /^[1-9]\d{7,14}$/;
export const EMAIL_PATTERN = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
