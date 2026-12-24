import { defineCopy } from "@/i18n/copy";

export const WHATSAPP_FIELD_COPY = defineCopy({
  en: {
    label: "WhatsApp number for orders",
    countryCode: "Country code",
    otherCountry: "Other (full number)",
    placeholder: (example: string) => `e.g. ${example}`,
    hint: "Orders are sent to this number. You can add it or change it later in Store settings.",
  },
  es: {
    label: "Número de WhatsApp para pedidos",
    countryCode: "Código de país",
    otherCountry: "Otro (número completo)",
    placeholder: (example) => `por ejemplo ${example}`,
    hint: "Los pedidos se envían a este número. Puedes agregarlo o cambiarlo después en Ajustes de la tienda.",
  },
});
