import { describeError } from "@/config/errors";
import { wasRefused } from "@/config/refused";
import { LIMITS, type ErrorCode } from "@/contract";
import { defineCopy } from "@/i18n/copy";
import type { Language } from "@/i18n/language";
import type { GenerationFailure } from "./editor-state";

// What the assistant panel shows for a failed build, and the one action that can fix it.
export type FailureAction = "retry" | "sign-in" | "load-latest" | "wait";

export interface FailureCopy {
  readonly title: string;
  readonly text: string;
  readonly action: FailureAction;
}

// Every message says what happened and what to do, and keeps the typed text in mind.
export const FAILURE_COPY = defineCopy({
  en: {
    invalidTitle: "The new store did not pass our checks",
    invalidText: "Your store is still the one you had. Try again, or describe what you sell in other words.",
    limitTitle: "You have reached the request limit",
    limitText: (countdown: string) => `You can send another request in ${countdown}. Your text is kept.`,
    readyTitle: "You can send another request now",
    readyText: "The wait is over. Your text is kept.",
    unavailableTitle: "The assistant is unavailable",
    unavailableText: "We could not reach the assistant. Your text is kept. Try again in a few minutes.",
    offlineTitle: "You appear to be offline",
    offlineText: "Check your connection. Your text is kept, so you can send it once you are back online.",
    sessionTitle: "Your session has ended",
    sessionText: "Sign in again to continue. Your text is kept.",
    conflictTitle: "The store changed in another tab",
    conflictText: "Load the latest version to continue. Your text stays in the box.",
    validationTitle: "Check your description",
    validationText: (min: number, max: number) => `Use between ${min} and ${max} characters, then try again.`,
    notFoundTitle: "We could not find this store",
    notFoundText: "Reload the page and try again.",
    unknownTitle: "Something went wrong",
    unknownText: "Try again. If it keeps happening, reload the page.",
  },
  es: {
    invalidTitle: "La nueva tienda no pasó nuestras revisiones",
    invalidText: "Tu tienda sigue igual. Inténtalo de nuevo o describe lo que vendes con otras palabras.",
    limitTitle: "Llegaste al límite de solicitudes",
    limitText: (countdown) => `Puedes enviar otra solicitud en ${countdown}. Tu texto se guarda.`,
    readyTitle: "Ya puedes enviar otra solicitud",
    readyText: "Ya pasó la espera. Tu texto se guarda.",
    unavailableTitle: "El asistente no está disponible",
    unavailableText: "No pudimos conectar con el asistente. Tu texto se guarda. Inténtalo de nuevo en unos minutos.",
    offlineTitle: "Parece que no tienes conexión",
    offlineText: "Revisa tu conexión. Tu texto se guarda para que lo envíes cuando vuelvas a estar en línea.",
    sessionTitle: "Tu sesión terminó",
    sessionText: "Vuelve a iniciar sesión para continuar. Tu texto se guarda.",
    conflictTitle: "La tienda cambió en otra pestaña",
    conflictText: "Carga la versión más reciente para continuar. Tu texto se queda en el cuadro.",
    validationTitle: "Revisa tu descripción",
    validationText: (min, max) => `Usa entre ${min} y ${max} caracteres e inténtalo de nuevo.`,
    notFoundTitle: "No encontramos esta tienda",
    notFoundText: "Recarga la página e inténtalo de nuevo.",
    unknownTitle: "Algo salió mal",
    unknownText: "Inténtalo de nuevo. Si sigue pasando, recarga la página.",
  },
});

// Plain sentences, sentence case. The language is the last argument; the default is English.
export function describeFailure(failure: GenerationFailure, secondsLeft = 0, language: Language = "en"): FailureCopy {
  const copy = FAILURE_COPY[language];
  if (failure.kind === "invalid-output") {
    return { title: copy.invalidTitle, text: copy.invalidText, action: "retry" };
  }
  if (wasRefused(failure.error)) {
    const { title, action: text } = describeError(failure.error, language);
    return { title, text, action: "retry" };
  }
  return describeCode(failure.error.code, secondsLeft, language);
}

function describeCode(code: ErrorCode, secondsLeft: number, language: Language): FailureCopy {
  const copy = FAILURE_COPY[language];
  switch (code) {
    case "RATE_LIMITED":
      return secondsLeft > 0
        ? { title: copy.limitTitle, text: copy.limitText(formatCountdown(secondsLeft)), action: "wait" }
        : { title: copy.readyTitle, text: copy.readyText, action: "retry" };
    case "AI_UNAVAILABLE":
      return { title: copy.unavailableTitle, text: copy.unavailableText, action: "retry" };
    case "NETWORK":
      return { title: copy.offlineTitle, text: copy.offlineText, action: "retry" };
    case "UNAUTHENTICATED":
      return { title: copy.sessionTitle, text: copy.sessionText, action: "sign-in" };
    case "CONFLICT":
      return { title: copy.conflictTitle, text: copy.conflictText, action: "load-latest" };
    case "VALIDATION":
      return { title: copy.validationTitle, text: copy.validationText(LIMITS.prompt.min, LIMITS.prompt.max), action: "retry" };
    case "NOT_FOUND":
      return { title: copy.notFoundTitle, text: copy.notFoundText, action: "retry" };
    case "UNKNOWN":
      return { title: copy.unknownTitle, text: copy.unknownText, action: "retry" };
  }
}

// Minutes and seconds, for a live countdown: 4:09, 59:59. With hours for a limit of the day: 23:04:09.
export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const twoDigits = (value: number) => String(value).padStart(2, "0");
  const rest = twoDigits(safe % 60);
  return hours > 0 ? `${hours}:${twoDigits(minutes)}:${rest}` : `${minutes}:${rest}`;
}

// Whole seconds from `now` until `retryUntil`, never negative. Null means nothing is being waited for.
export function secondsUntil(retryUntil: number | null, now: number): number {
  if (retryUntil === null) return 0;
  return Math.max(0, Math.ceil((retryUntil - now) / 1000));
}
