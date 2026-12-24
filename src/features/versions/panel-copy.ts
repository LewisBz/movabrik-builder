import { defineCopy } from "@/i18n/copy";

export const PANEL_COPY = defineCopy({
  en: {
    intro: "Every build and save is kept as a version. Restore any of them in one click.",
    empty: "No versions yet",
    emptyText: "Each build and each save is kept here as a version.",
    loadFailed: "The versions could not be loaded",
    loading: "Loading versions",
    showingDraft: (summary: string, date: string) => `Showing the draft: ${summary}, ${date}`,
    viewingEarlier: (summary: string, date: string) => `Viewing an earlier version: ${summary}, ${date}`,
    ai: "AI",
    manual: "Manual",
    draft: "Draft",
    published: "Published",
    viewing: "Viewing",
  },
  es: {
    intro: "Cada cambio del asistente y cada guardado quedan como una versión. Restaura cualquiera con un clic.",
    empty: "Aún no hay versiones",
    emptyText: "Aquí queda una versión de cada cambio del asistente y de cada guardado.",
    loadFailed: "No se pudieron cargar las versiones",
    loading: "Cargando versiones",
    showingDraft: (summary, date) => `Mostrando el borrador: ${summary}, ${date}`,
    viewingEarlier: (summary, date) => `Viendo una versión anterior: ${summary}, ${date}`,
    ai: "IA",
    manual: "Manual",
    draft: "Borrador",
    published: "Publicada",
    viewing: "Viendo",
  },
});

export const VIEWING_COPY = defineCopy({
  en: {
    title: "Viewing an earlier version",
    savedEarlier: "Saved earlier.",
    saved: (date: string) => `Saved ${date}.`,
    restoringNote: "Restoring changes the design, not the product prices.",
    restore: "Restore this version",
    backToDraft: "Back to the draft",
    waitForChange: "Wait for the current change to finish",
    cannotRestore: (reason: string) => `This version cannot be restored: ${reason}`,
    alreadyDraft: "it is already the draft.",
    cannotCheck: "it cannot be checked.",
  },
  es: {
    title: "Viendo una versión anterior",
    savedEarlier: "Guardada antes.",
    saved: (date) => `Guardada el ${date}.`,
    restoringNote: "Restaurar cambia el diseño, no los precios de los productos.",
    restore: "Restaurar esta versión",
    backToDraft: "Volver al borrador",
    waitForChange: "Espera a que termine el cambio actual",
    cannotRestore: (reason) => `Esta versión no se puede restaurar: ${reason}`,
    alreadyDraft: "ya es el borrador.",
    cannotCheck: "no se puede verificar.",
  },
});
