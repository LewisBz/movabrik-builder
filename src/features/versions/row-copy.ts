import { defineCopy } from "@/i18n/copy";

export const ROW_COPY = defineCopy({
  en: {
    today: "Today",
    yesterday: "Yesterday",
    unreadable: "This version does not match the current store format. You can see it in the list, but not preview or restore it.",
    partly: "Part of this version does not match the current store format. Those sections are left out.",
    missingProduct: "Features a product that is no longer in your catalogue. Visitors will not see it.",
  },
  es: {
    today: "Hoy",
    yesterday: "Ayer",
    unreadable: "Esta versión no coincide con el formato actual de la tienda. Puedes verla en la lista, pero no abrirla ni restaurarla.",
    partly: "Una parte de esta versión no coincide con el formato actual de la tienda. Esas secciones quedan fuera.",
    missingProduct: "Destaca un producto que ya no está en tu catálogo. Los visitantes no lo verán.",
  },
});
