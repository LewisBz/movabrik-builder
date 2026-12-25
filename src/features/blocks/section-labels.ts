import { defineCopy } from "@/i18n/copy";

// The names of the section types as the merchant sees them. The keys are the type names of the contract.
// The registry keeps its own `label` for the code; the editor reads these instead.
export const SECTION_LABELS = defineCopy({
  en: {
    Navbar: "Header",
    HeroBanner: "Main banner",
    Composition: "Free design",
    ProductGrid: "Product grid",
    TrustBadges: "Trust badges",
    Footer: "Footer",
  },
  es: {
    Navbar: "Encabezado",
    HeroBanner: "Banner principal",
    Composition: "Diseño libre",
    ProductGrid: "Productos",
    TrustBadges: "Sellos de confianza",
    Footer: "Pie de página",
  },
});
