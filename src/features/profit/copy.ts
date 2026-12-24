import { defineCopy } from "@/i18n/copy";

export const PRICE_COPY = defineCopy({
  en: {
    exampleWhole: "92.000 or 92000",
    exampleCents: "92.50 or 1250",
    empty: (example: string) => `Type a price, for example ${example}. Type 0 to take the product off sale.`,
    negative: "A price cannot be negative. Type 0 to take the product off sale.",
    characters: (example: string) => `Type the number only, without signs or letters, for example ${example}.`,
    spaces: (example: string) => `Spaces only separate groups of three digits, like 1 234 567. Type the price like ${example}.`,
    edge: (example: string) => `Type a digit on both sides of the dot or comma, for example ${example}.`,
    separators: "The dots or commas do not make sense. Thousands are groups of three digits, like 1.234.567.",
    noCents: (currency: string, example: string) => `${currency} has no cents. Type whole units, for example ${example}.`,
    decimals: "Use at most two decimals, for example 92.50.",
    tooLarge: (limit: string) => `The price can be at most ${limit}.`,
    targetRange: (min: number, max: number) => `Type a whole percentage from ${min} to ${max}.`,
    targetAboveLimit: (limit: string) => `That margin needs a price above ${limit}. Try a lower margin.`,
  },
  es: {
    exampleWhole: "92.000 o 92000",
    exampleCents: "92.50 o 1250",
    empty: (example) => `Escribe un precio, por ejemplo ${example}. Escribe 0 para dejar de vender el producto.`,
    negative: "Un precio no puede ser negativo. Escribe 0 para dejar de vender el producto.",
    characters: (example) => `Escribe solo el número, sin signos ni letras, por ejemplo ${example}.`,
    spaces: (example) => `Los espacios solo separan grupos de tres cifras, como 1 234 567. Escribe el precio así: ${example}.`,
    edge: (example) => `Escribe una cifra a cada lado del punto o de la coma, por ejemplo ${example}.`,
    separators: "Los puntos o las comas no están bien puestos. Los miles van en grupos de tres cifras, como 1.234.567.",
    noCents: (currency, example) => `${currency} no usa centavos. Escribe unidades enteras, por ejemplo ${example}.`,
    decimals: "Usa dos decimales como máximo, por ejemplo 92.50.",
    tooLarge: (limit) => `El precio puede ser de ${limit} como máximo.`,
    targetRange: (min, max) => `Escribe un porcentaje entero de ${min} a ${max}.`,
    targetAboveLimit: (limit) => `Ese margen necesita un precio superior a ${limit}. Prueba con un margen más bajo.`,
  },
});
