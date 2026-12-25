import { LIMITS, PALETTES, type Palette } from "@/contract";
import { isDarkColour } from "@/features/theme/color";
import type { Language } from "@/i18n/language";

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

// Each example names a niche and a look that the catalogue can fill, written as a merchant would in that language.
// The simulated assistant reads the words of each one, so every example leads to the store it names.
export const REQUEST_EXAMPLES: Readonly<Record<Language, readonly RequestExample[]>> = {
  en: [
    { key: "perfume-dark", text: "I want to sell elegant perfumes, dark style" },
    { key: "fashion-light", text: "I want to sell fashion clothing, clean and light style" },
    { key: "home-light", text: "I want to sell home decor and furniture, light and warm" },
    { key: "tech-dark", text: "I want to sell tech gadgets and headphones, dark and bold" },
  ],
  es: [
    { key: "perfume-dark", text: "quiero vender perfumes elegantes, estilo oscuro" },
    { key: "fashion-light", text: "quiero vender ropa de moda, estilo claro" },
    { key: "home-light", text: "tienda de hogar con lámparas y platos de cerámica, estilo claro" },
    { key: "tech-dark", text: "quiero vender tecnología y audífonos, estilo oscuro" },
  ],
};

// Small changes that show what the assistant can do to a store that exists. The simulated assistant reads them too.
export function changeExamples(language: Language, paletteId: Palette["id"]): readonly string[] {
  const isDark = isDarkColour(PALETTES.find(({ id }) => id === paletteId)?.background ?? "#FFFFFF");
  return language === "es"
    ? ["Haz el título más grande", `Pon colores ${isDark ? "claros" : "oscuros"}`, "Oculta la imagen en el celular"]
    : ["Make the title bigger", `Use ${isDark ? "light" : "dark"} colours`, "Hide the picture on phones"];
}

export const HISTORY_LIMIT = 5;

// Newest first. A request sent again moves to the top instead of appearing twice.
export function addToHistory(history: readonly string[], request: string): string[] {
  const text = request.trim();
  const key = text.toLocaleLowerCase();
  const rest = history.filter((item) => item.toLocaleLowerCase() !== key);
  return [text, ...rest].slice(0, HISTORY_LIMIT);
}
