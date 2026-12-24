import { defineCopy } from "@/i18n/copy";

// The publish control's own words and the messages that say what a publish or a settings save did.
export const PUBLISH_COPY = defineCopy({
  en: {
    publish: "Publish",
    draft: "draft",
    publishDraftTitle: "Publishes the draft, not the version you are viewing",
    viewStore: "View store",
    storeSettings: "Store settings",
    published: "Published",
    share: (store: string, address: string) => `Visit ${store}: ${address}`,
    storeMenu: "Store menu",
    notPublished: "Not published",
    settingsSaved: "Store settings saved",
    savedFirstNote: "Your unsaved changes were saved as a new version first, so the store shows what you had in the editor.",
    busy: "Wait for the current change to finish, then publish again.",
    invalidFields: "Fix the highlighted fields first, then publish. Nothing was published.",
    conflict:
      "A newer version was saved elsewhere, so nothing was published. Your edits are kept: open Save version to load the latest or save yours on top, then publish.",
    saveFailed: (explain: string) => `Your changes were not saved, so nothing was published. ${explain}`,
    numberNotSaved: (explain: string) => `Your WhatsApp number was not saved, so the store was not published. ${explain}`,
    numberSavedNotPublished: (explain: string) => `Your WhatsApp number is saved, but the store was not published. ${explain}`,
    notPublishedText: (explain: string) => `The store was not published. ${explain}`,
    settingsNotSaved: (explain: string) => `Store settings were not saved. ${explain}`,
  },
  es: {
    publish: "Publicar",
    draft: "borrador",
    publishDraftTitle: "Publica el borrador, no la versión que estás viendo",
    viewStore: "Ver tienda",
    storeSettings: "Ajustes de la tienda",
    published: "Publicada",
    share: (store, address) => `Visita ${store}: ${address}`,
    storeMenu: "Menú de la tienda",
    notPublished: "No publicada",
    settingsSaved: "Ajustes de la tienda guardados",
    savedFirstNote: "Tus cambios sin guardar se guardaron antes como una versión nueva, así que la tienda muestra lo que tenías en el editor.",
    busy: "Espera a que termine el cambio actual y vuelve a publicar.",
    invalidFields: "Corrige primero los campos marcados y luego publica. No se publicó nada.",
    conflict:
      "Se guardó una versión más nueva en otro lugar, así que no se publicó nada. Tus cambios se conservan: abre Guardar versión para cargar la más reciente o guarda los tuyos encima, y luego publica.",
    saveFailed: (explain) => `Tus cambios no se guardaron, así que no se publicó nada. ${explain}`,
    numberNotSaved: (explain) => `Tu número de WhatsApp no se guardó, así que la tienda no se publicó. ${explain}`,
    numberSavedNotPublished: (explain) => `Tu número de WhatsApp está guardado, pero la tienda no se publicó. ${explain}`,
    notPublishedText: (explain) => `La tienda no se publicó. ${explain}`,
    settingsNotSaved: (explain) => `Los ajustes de la tienda no se guardaron. ${explain}`,
  },
});
