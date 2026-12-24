import type { Language } from "@/i18n/language";

// The contract writes what changed in a version in English and stores it with the version. This reads those few
// sentences back in the language of the app. A sentence it does not know stays as it is.
const RULES: readonly (readonly [RegExp, (count: number) => string])[] = [
  [/^Created$/, () => "Creada"],
  [/^(\d+) sections?$/, (count) => sections(count)],
  [/^Language changed$/, () => "Cambió el idioma"],
  [/^Theme updated$/, () => "Cambió el diseño"],
  [/^\+(\d+) sections?$/, (count) => `+${sections(count)}`],
  [/^-(\d+) sections?$/, (count) => `-${sections(count)}`],
  [/^Sections reordered$/, () => "Cambió el orden de las secciones"],
  [/^Edited (\d+) sections?$/, (count) => (count === 1 ? "1 sección editada" : `${count} secciones editadas`)],
  [/^No changes$/, () => "Sin cambios"],
];

const sections = (count: number) => (count === 1 ? "1 sección" : `${count} secciones`);

// The notes the server writes by itself. The words of the merchant inside them stay as they were typed.
export function noteText(note: string, language: Language): string {
  if (language === "en") return note;
  if (note === "Initial draft") return "Primer borrador";
  return note.replace(/^Generated: /, "Solicitud: ");
}

export function summaryText(summary: string, language: Language): string {
  if (language === "en") return summary;
  return summary
    .split(" · ")
    .map((part) => {
      for (const [pattern, write] of RULES) {
        const match = pattern.exec(part);
        if (match !== null) return write(Number(match[1] ?? 0));
      }
      return part;
    })
    .join(" · ");
}
