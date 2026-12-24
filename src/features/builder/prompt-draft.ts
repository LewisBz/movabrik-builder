// The typed request survives a trip to sign in and back. It is kept per store, so another account in the
// same tab never reads it. Storage can be blocked, and then the text simply stays in the page's memory,
// so every access is guarded.
const keyOf = (storeId: string) => `movabrik.builder.prompt:${storeId}`;

export function readPromptDraft(storeId: string): string {
  try {
    return window.sessionStorage.getItem(keyOf(storeId)) ?? "";
  } catch {
    return "";
  }
}

export function writePromptDraft(storeId: string, text: string): void {
  try {
    if (text === "") window.sessionStorage.removeItem(keyOf(storeId));
    else window.sessionStorage.setItem(keyOf(storeId), text);
  } catch {
    // Blocked storage: the request is still kept while the page is open.
  }
}
