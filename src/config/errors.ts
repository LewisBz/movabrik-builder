import type { GatewayError } from "@/contract";
import { defineCopy } from "@/i18n/copy";
import type { Language } from "@/i18n/language";
import { wasRefused } from "./refused";

export type ErrorCopy = {
  readonly title: string;
  readonly action: string;
};

const ERRORS = defineCopy({
  en: {
    UNAUTHENTICATED: { title: "You are signed out", action: "Sign in again to continue." },
    NOT_FOUND: { title: "We could not find that", action: "Check the link, or go back and pick it again." },
    VALIDATION: { title: "Some details are not valid", action: "Fix the highlighted fields and try again." },
    CONFLICT: { title: "This changed while you were editing", action: "Reload the latest version and make your change again." },
    AI_UNAVAILABLE: { title: "The assistant is unavailable", action: "Try again in a few minutes." },
    NETWORK: { title: "You appear to be offline", action: "Check your connection and try again." },
    UNKNOWN: { title: "Something went wrong", action: "Try again. If it keeps happening, reload the page." },
    refused: { title: "The security filter blocked this text", action: "Remove code, web addresses or symbols such as < and >, then try again." },
    limited: "Too many requests",
    wait: (time: string) => `Wait ${time}, then try again.`,
    someMinutes: "a few minutes",
    minutes: (count: number) => (count === 1 ? "1 minute" : `${count} minutes`),
  },
  es: {
    UNAUTHENTICATED: { title: "Tu sesión se cerró", action: "Inicia sesión de nuevo para continuar." },
    NOT_FOUND: { title: "No lo encontramos", action: "Revisa el enlace, o vuelve atrás y elígelo de nuevo." },
    VALIDATION: { title: "Hay datos que no son válidos", action: "Corrige los campos marcados e inténtalo de nuevo." },
    CONFLICT: { title: "Esto cambió mientras lo editabas", action: "Carga la última versión y haz tu cambio de nuevo." },
    AI_UNAVAILABLE: { title: "El asistente no está disponible", action: "Inténtalo de nuevo en unos minutos." },
    NETWORK: { title: "Parece que no tienes conexión", action: "Revisa tu conexión e inténtalo de nuevo." },
    UNKNOWN: { title: "Algo salió mal", action: "Inténtalo de nuevo. Si sigue pasando, recarga la página." },
    refused: { title: "El filtro de seguridad bloqueó este texto", action: "Quita el código, las direcciones web o símbolos como < y >, e inténtalo de nuevo." },
    limited: "Demasiadas solicitudes",
    wait: (time) => `Espera ${time} e inténtalo de nuevo.`,
    someMinutes: "unos minutos",
    minutes: (count) => (count === 1 ? "1 minuto" : `${count} minutos`),
  },
});

export function describeError(error: GatewayError, language: Language = "en"): ErrorCopy {
  const copy = ERRORS[language];
  if (wasRefused(error)) return copy.refused;
  if (error.code !== "RATE_LIMITED") return copy[error.code];
  const { retryAfter } = error;
  const time = retryAfter === undefined ? copy.someMinutes : copy.minutes(Math.max(1, Math.ceil(retryAfter / 60)));
  return { title: copy.limited, action: copy.wait(time) };
}
