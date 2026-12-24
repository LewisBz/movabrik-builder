import { defineCopy } from "@/i18n/copy";

export const VALIDATION_COPY = defineCopy({
  en: {
    email: "Enter an email address, for example name@example.com.",
    password: "Enter your password.",
    atLeast: (min: number) => `Use at least ${min} characters.`,
    atMost: (max: number) => `Use ${max} characters or fewer.`,
  },
  es: {
    email: "Escribe un correo, por ejemplo nombre@ejemplo.com.",
    password: "Escribe tu contraseña.",
    atLeast: (min) => `Usa al menos ${min} caracteres.`,
    atMost: (max) => `Usa ${max} caracteres o menos.`,
  },
});
