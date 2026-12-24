import type { AssetId } from "@/contract";

// The image bank describes its pictures in English. A store in Spanish needs them in Spanish, for the people who
// hear a page instead of seeing it. When a picture is replaced, change its text here as well as in the bank.
export const ALT_IN_SPANISH: Readonly<Record<AssetId, string>> = {
  "perfume-dark-01": "Frasco de perfume de vidrio oscuro sobre piedra negra",
  "perfume-light-01": "Ilustración de dos frascos de perfume claros sobre una repisa de mármol",
  "perfume-gold-02": "Frasco de perfume con tapa dorada junto a una rosa roja",
  "perfume-flatlay-03": "Ilustración de frascos pequeños de perfume y pétalos vistos desde arriba",
  "fashion-linen-01": "Ilustración de dos camisas de lino dobladas, una blanca y una arena",
  "fashion-denim-02": "Chaqueta de jean colgada en un gancho de madera",
  "fashion-street-03": "Ilustración de una persona con abrigo largo color camel en una acera",
  "fashion-leather-04": "Ilustración de un bolso de cuero marrón claro sobre fondo crema",
  "home-living-01": "Ilustración de un sofá verde con tres cojines junto a una ventana",
  "home-kitchen-02": "Ilustración de platos y tazones de cerámica apilados sobre una mesa de madera",
  "home-lamp-03": "Ilustración de una lámpara de pie de latón junto a un sillón de lectura",
  "tech-desk-01": "Ilustración de unos audífonos inalámbricos y una taza sobre un escritorio",
  "tech-phone-02": "Ilustración de un teléfono inteligente visto de frente y por detrás",
  "tech-circuit-03": "Ilustración de una placa de circuito impreso con chips y contactos de cobre",
  "tech-speaker-04": "Ilustración de un parlante inalámbrico forrado en tela sobre un estante",
  "neutral-texture-01": "Ilustración de cajas de cartón kraft lisas contra una pared clara",
};
