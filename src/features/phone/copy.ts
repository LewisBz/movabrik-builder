import { defineCopy } from "@/i18n/copy";

export const PHONE_COPY = defineCopy({
  en: {
    countries: { CO: "Colombia", MX: "Mexico", PE: "Peru", CL: "Chile", US: "United States", OTHER: "Other country" },
    digitsOnly: (example: string) => `Use digits only, for example ${example}.`,
    fullNumber: (example: string) => `Enter the full number with its country code, for example ${example}.`,
    nationalNumber: (digits: number) => `Enter the ${digits}-digit number without the country code.`,
    none: "This order has no phone number.",
    characters: "The phone has letters or extra signs. Copy it and check it by hand.",
    noMarket: "The store's market is not known. Copy the phone and check it by hand.",
    length: (digits: number, example: string) =>
      `Enter the ${digits}-digit number, or start with + and the country code, for example ${example}.`,
    codeLength: (dial: string, digits: number) => `The number for +${dial} should have ${digits} digits after the code. Check it by hand.`,
    international: "The number is not a valid international number. Copy it and check it by hand.",
    invalid: (country: string) => `The ${country} number is not valid.`,
  },
  es: {
    countries: { CO: "Colombia", MX: "México", PE: "Perú", CL: "Chile", US: "Estados Unidos", OTHER: "Otro país" },
    digitsOnly: (example) => `Usa solo números, por ejemplo ${example}.`,
    fullNumber: (example) => `Escribe el número completo con el código del país, por ejemplo ${example}.`,
    nationalNumber: (digits) => `Escribe el número de ${digits} dígitos sin el código del país.`,
    none: "Este pedido no tiene número de teléfono.",
    characters: "El teléfono tiene letras o signos de más. Cópialo y revísalo a mano.",
    noMarket: "No se conoce el país de la tienda. Copia el teléfono y revísalo a mano.",
    length: (digits, example) => `Escribe el número de ${digits} dígitos, o empieza con + y el código del país, por ejemplo ${example}.`,
    codeLength: (dial, digits) => `El número de +${dial} debe tener ${digits} dígitos después del código. Revísalo a mano.`,
    international: "No es un número internacional válido. Cópialo y revísalo a mano.",
    invalid: (country) => `El número de ${country} no es válido.`,
  },
});
