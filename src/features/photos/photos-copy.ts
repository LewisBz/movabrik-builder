import { defineCopy } from "@/i18n/copy";

export const PHOTOS_COPY = defineCopy({
  en: {
    title: "Your photos",
    upload: "Upload photo",
    hint: "JPG, PNG or WebP. We reduce it for you.",
    none: "No photos yet.",
    photo: (number: number) => `Photo ${number}`,
    notAPicture: "This file could not be read as a picture. Try a JPG or PNG.",
    full: (max: number) => `Your store already holds ${max} photos, which is the maximum.`,
    loadFailed: "Your photos could not be loaded.",
    tryAgain: "Try again",
  },
  es: {
    title: "Tus fotos",
    upload: "Subir foto",
    hint: "JPG, PNG o WebP. Nosotros la reducimos.",
    none: "Aún no hay fotos.",
    photo: (number) => `Foto ${number}`,
    notAPicture: "Este archivo no se pudo leer como imagen. Prueba con un JPG o PNG.",
    full: (max) => `Tu tienda ya tiene ${max} fotos, que es el máximo.`,
    loadFailed: "No se pudieron cargar tus fotos.",
    tryAgain: "Intentar de nuevo",
  },
});
