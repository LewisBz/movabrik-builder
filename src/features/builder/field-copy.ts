import { defineCopy } from "@/i18n/copy";

export const FIELD_COPY = defineCopy({
  en: {
    empty: "Write something here.",
    tooShort: (min: number) => `Write at least ${min} characters.`,
    tooLong: (max: number) => `Keep it to ${max} characters or fewer.`,
    rejected: "This text cannot be saved. Check it and try again.",
  },
  es: {
    empty: "Escribe algo aquí.",
    tooShort: (min) => `Escribe al menos ${min} caracteres.`,
    tooLong: (max) => `Usa ${max} caracteres o menos.`,
    rejected: "Este texto no se puede guardar. Revísalo e inténtalo de nuevo.",
  },
});
