import { defineCopy } from "@/i18n/copy";

// Palette and font names are proper names and stay the same in both languages.
export const DESIGN_COPY = defineCopy({
  en: {
    colours: "Colours",
    headingFont: "Heading font",
    bodyFont: "Body font",
    textSize: "Text size",
    corners: "Corners",
    language: "Language",
    scale: { sm: "Small", md: "Medium", lg: "Large" },
    radius: { none: "Square", sm: "Slight", md: "Rounded", lg: "Pill" },
    headingSample: "Aa Heading",
    button: "Button",
    bodyText: "Body text",
    fontSample: "Body text in this font.",
  },
  es: {
    colours: "Colores",
    headingFont: "Tipografía de títulos",
    bodyFont: "Tipografía del texto",
    textSize: "Tamaño del texto",
    corners: "Esquinas",
    language: "Idioma",
    scale: { sm: "Pequeño", md: "Mediano", lg: "Grande" },
    radius: { none: "Cuadrado", sm: "Leve", md: "Redondeado", lg: "Cápsula" },
    headingSample: "Aa Título",
    button: "Botón",
    bodyText: "Texto",
    fontSample: "Texto en esta tipografía.",
  },
});
