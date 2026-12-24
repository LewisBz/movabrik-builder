import { LIMITS } from "@/contract";

export type PromptProblem = "too-short" | "too-long";

// The request is trimmed before it is checked and sent. The limits come from the contract.
export function promptProblem(text: string): PromptProblem | null {
  const length = text.trim().length;
  if (length < LIMITS.prompt.min) return "too-short";
  if (length > LIMITS.prompt.max) return "too-long";
  return null;
}

export interface RequestExample {
  readonly key: string;
  readonly text: string;
}

// Each example names a niche and a look that the catalogue can fill. One is in Spanish on purpose.
export const REQUEST_EXAMPLES: readonly RequestExample[] = [
  { key: "perfume-dark", text: "quiero vender perfumes elegantes, estilo oscuro" },
  { key: "fashion-light", text: "Fashion store for linen shirts and leather bags, clean and light" },
  { key: "home-light", text: "tienda de hogar con lámparas y platos de cerámica, estilo claro" },
  { key: "tech-dark", text: "Tech gadgets store with headphones and speakers, dark and bold" },
];

export const HISTORY_LIMIT = 5;

// Newest first. A request sent again moves to the top instead of appearing twice.
export function addToHistory(history: readonly string[], request: string): string[] {
  const text = request.trim();
  const key = text.toLocaleLowerCase();
  const rest = history.filter((item) => item.toLocaleLowerCase() !== key);
  return [text, ...rest].slice(0, HISTORY_LIMIT);
}
