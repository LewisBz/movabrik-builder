import { defineCopy } from "@/i18n/copy";

// The top bar of the editor and the bottom bar of a narrow screen.
export const TOP_BAR_COPY = defineCopy({
  en: {
    title: "Builder",
    status: { saved: "Draft saved", unsaved: "Unsaved changes", unpublished: "Unpublished changes" },
    history: "Last edits",
    undo: "Undo",
    redo: "Redo",
    previewSize: "Preview size",
    phone: "Phone",
    tablet: "Tablet",
    desktop: "Desktop",
    phoneWidth: "390 px wide",
    tabletWidth: "768 px wide",
    desktopWidth: "1200 px wide",
    show: "Show",
    views: { assistant: "Assistant", sections: "Sections", design: "Design", versions: "Versions", preview: "Preview" },
    panels: "Editor panels",
  },
  es: {
    title: "Editor",
    status: { saved: "Borrador guardado", unsaved: "Cambios sin guardar", unpublished: "Cambios sin publicar" },
    history: "Últimos cambios",
    undo: "Deshacer",
    redo: "Rehacer",
    previewSize: "Tamaño de la vista previa",
    phone: "Teléfono",
    tablet: "Tableta",
    desktop: "Computador",
    phoneWidth: "390 px de ancho",
    tabletWidth: "768 px de ancho",
    desktopWidth: "1200 px de ancho",
    show: "Mostrar",
    views: { assistant: "Asistente", sections: "Secciones", design: "Diseño", versions: "Versiones", preview: "Vista" },
    panels: "Paneles del editor",
  },
});
