import { defineCopy } from "@/i18n/copy";
import type { Language } from "@/i18n/language";

export const SECTION_FORM_COPY = defineCopy({
  en: {
    fields: {
      storeName: "Store name",
      headline: "Headline",
      subheadline: "Subheadline",
      ctaText: "Button text",
      title: "Title",
      text: "Closing text",
      contact: "Contact",
    },
    linkText: (number: number) => `Link ${number} text`,
    linkGoesTo: (number: number) => `Link ${number} goes to`,
    badgeIcon: (number: number) => `Badge ${number} icon`,
    badgeText: (number: number) => `Badge ${number} text`,
    layerText: "Text",
    storeNameHint: "Shown at the start of the Header.",
    contactHint: "For example a WhatsApp invitation.",
    showCart: "Show the cart",
    links: "Links",
    noLinks: "No links yet. Add one to point visitors to a section.",
    maxLinks: (max: number) => `At most ${max} links.`,
    noSectionsToLink: "No sections to link to.",
    removeLink: (number: number) => `Remove link ${number}`,
    addLink: "Add link",
    picture: "Picture",
    textAlignment: "Text alignment",
    left: "Left",
    centre: "Centre",
    searchPictures: "Search pictures",
    searchPlaceholder: "Search by description or niche",
    noPicture: "No picture matches that search.",
    niches: { perfume: "Perfume", fashion: "Fashion", home: "Home", tech: "Tech", neutral: "Neutral" },
    columns: "Columns",
    columnWord: " columns",
    productsToShow: "Products to show",
    allProducts: "All products",
    featuredOnly: "Featured only",
    showPrices: "Show prices",
    featuredProducts: "Featured products",
    featuredHint: (max: number) => `Up to ${max}. Used when only featured products are shown, in this order.`,
    missingProduct: "No longer in the catalogue",
    removeToSave: "Remove it to save this section.",
    noPriceYet: "No price yet. Visitors will not see it.",
    noPrice: "No price",
    atMostFeatured: (max: number) => `At most ${max} featured products.`,
    noProducts: "No products yet. Import the supplier catalogue first.",
    productWord: "product",
    moveUp: (name: string) => `Move ${name} up`,
    moveDown: (name: string) => `Move ${name} down`,
    removeNamed: (name: string) => `Remove ${name}`,
    keepBadges: (min: number) => `Keep at least ${min} badges.`,
    maxBadges: (max: number) => `At most ${max} badges.`,
    removeBadge: (number: number) => `Remove badge ${number}`,
    addBadge: "Add badge",
    trustIcons: {
      "cash-on-delivery": "Cash on delivery",
      shipping: "Shipping",
      returns: "Returns",
      support: "Support",
      secure: "Secure payment",
      quality: "Quality",
    },
  },
  es: {
    fields: {
      storeName: "Nombre de la tienda",
      headline: "Titular",
      subheadline: "Subtítulo",
      ctaText: "Texto del botón",
      title: "Título",
      text: "Texto de cierre",
      contact: "Contacto",
    },
    linkText: (number) => `Texto del enlace ${number}`,
    linkGoesTo: (number) => `El enlace ${number} lleva a`,
    badgeIcon: (number) => `Ícono del sello ${number}`,
    badgeText: (number) => `Texto del sello ${number}`,
    layerText: "Texto",
    storeNameHint: "Se muestra al inicio del encabezado.",
    contactHint: "Por ejemplo, una invitación de WhatsApp.",
    showCart: "Mostrar el carrito",
    links: "Enlaces",
    noLinks: "Aún no hay enlaces. Agrega uno para llevar a los visitantes a una sección.",
    maxLinks: (max) => `Como máximo ${max} enlaces.`,
    noSectionsToLink: "No hay secciones a las que enlazar.",
    removeLink: (number) => `Quitar enlace ${number}`,
    addLink: "Agregar enlace",
    picture: "Imagen",
    textAlignment: "Alineación del texto",
    left: "Izquierda",
    centre: "Centro",
    searchPictures: "Buscar imágenes",
    searchPlaceholder: "Buscar por descripción o nicho",
    noPicture: "Ninguna imagen coincide con la búsqueda.",
    niches: { perfume: "Perfume", fashion: "Moda", home: "Hogar", tech: "Tecnología", neutral: "Neutral" },
    columns: "Columnas",
    columnWord: " columnas",
    productsToShow: "Productos a mostrar",
    allProducts: "Todos los productos",
    featuredOnly: "Solo destacados",
    showPrices: "Mostrar precios",
    featuredProducts: "Productos destacados",
    featuredHint: (max) => `Hasta ${max}. Se usan cuando solo se muestran los destacados, en este orden.`,
    missingProduct: "Ya no está en el catálogo",
    removeToSave: "Quítalo para guardar esta sección.",
    noPriceYet: "Sin precio todavía. Los visitantes no lo verán.",
    noPrice: "Sin precio",
    atMostFeatured: (max) => `Como máximo ${max} productos destacados.`,
    noProducts: "Aún no hay productos. Importa primero el catálogo del proveedor.",
    productWord: "producto",
    moveUp: (name) => `Subir ${name}`,
    moveDown: (name) => `Bajar ${name}`,
    removeNamed: (name) => `Quitar ${name}`,
    keepBadges: (min) => `Deja al menos ${min} sellos.`,
    maxBadges: (max) => `Como máximo ${max} sellos.`,
    removeBadge: (number) => `Quitar sello ${number}`,
    addBadge: "Agregar sello",
    trustIcons: {
      "cash-on-delivery": "Pago contra entrega",
      shipping: "Envío",
      returns: "Cambios",
      support: "Soporte",
      secure: "Pago seguro",
      quality: "Calidad",
    },
  },
});

const NAMED_FIELDS = ["storeName", "headline", "subheadline", "ctaText", "title", "text", "contact"] as const;

function isNamedField(field: string): field is (typeof NAMED_FIELDS)[number] {
  return (NAMED_FIELDS as readonly string[]).includes(field);
}

// The name of a field as the merchant reads it. Lists are numbered from one, as on screen.
export function fieldLabel(field: string, language: Language = "en"): string {
  const copy = SECTION_FORM_COPY[language];
  if (isNamedField(field)) return copy.fields[field];
  const link = /^links\.(\d+)\.label$/.exec(field);
  if (link?.[1] !== undefined) return copy.linkText(Number(link[1]) + 1);
  if (/^layers\..+\.text$/.test(field)) return copy.layerText;
  const badge = /^badges\.(\d+)\.text$/.exec(field);
  if (badge?.[1] !== undefined) return copy.badgeText(Number(badge[1]) + 1);
  return field;
}
