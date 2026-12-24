import { defineCopy } from "@/i18n/copy";

// The error and not-found pages. They cannot know the language from the address, so they use the one chosen in the browser.
export const SYSTEM_COPY = defineCopy({
  en: {
    error: { title: "Something went wrong", text: "An unexpected error occurred. Try again." },
    notFound: { title: "Page not found", text: "The page you are looking for does not exist.", home: "Back to home" },
  },
  es: {
    error: { title: "Algo salió mal", text: "Ocurrió un error inesperado. Inténtalo de nuevo." },
    notFound: { title: "Página no encontrada", text: "La página que buscas no existe.", home: "Volver al inicio" },
  },
});
