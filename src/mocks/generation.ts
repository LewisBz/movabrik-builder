import {
  ASSET_MANIFEST,
  isPhotoId,
  type AssetId,
  type AssetRef,
  type Niche,
  type Product,
  type StoreSnapshot,
  type Theme,
  type TrustBadge,
} from "@/contract";

type Language = "es" | "en";

interface NicheProfile {
  readonly light: Theme["paletteId"];
  readonly dark: Theme["paletteId"];
  readonly headingFont: Theme["headingFont"];
  readonly bodyFont: Theme["bodyFont"];
  readonly radius: Theme["radius"];
  readonly keywords: readonly string[];
}

const PROFILES: Record<Niche, NicheProfile> = {
  perfume: {
    light: "ivory-ink",
    dark: "midnight-gold",
    headingFont: "Playfair Display",
    bodyFont: "Inter",
    radius: "sm",
    keywords: ["perfume", "perfumes", "fragancia", "fragancias", "fragrance", "fragrances"],
  },
  fashion: {
    light: "blush-paper",
    dark: "rose-noir",
    headingFont: "Cormorant Garamond",
    bodyFont: "Lato",
    radius: "none",
    keywords: ["ropa", "moda", "fashion", "clothing", "clothes", "apparel"],
  },
  home: {
    light: "sage-cream",
    dark: "ember-red",
    headingFont: "Montserrat",
    bodyFont: "Open Sans",
    radius: "lg",
    keywords: ["hogar", "decoracion", "muebles", "home", "decor", "furniture"],
  },
  tech: {
    light: "ocean-breeze",
    dark: "graphite-mint",
    headingFont: "Oswald",
    bodyFont: "Roboto",
    radius: "md",
    keywords: ["tecnologia", "tech", "gadgets", "electronica", "electronics"],
  },
  neutral: {
    light: "ivory-ink",
    dark: "midnight-gold",
    headingFont: "Montserrat",
    bodyFont: "Inter",
    radius: "md",
    keywords: [],
  },
};

interface Copy {
  readonly headline: string;
  readonly subheadline: string;
  readonly productsTitle: string;
  readonly footer: string;
}

const COPY: Record<Niche, Record<Language, Copy>> = {
  perfume: {
    es: {
      headline: "Fragancias que te definen",
      subheadline: "Aromas duraderos, entregados en tu puerta",
      productsTitle: "Nuestros perfumes",
      footer: "Perfumería fina a tu medida",
    },
    en: {
      headline: "Fragrances that define you",
      subheadline: "Long-lasting scents, delivered to your door",
      productsTitle: "Our perfumes",
      footer: "Fine fragrances, made for you",
    },
  },
  fashion: {
    es: {
      headline: "Ropa con estilo para cada día",
      subheadline: "Prendas cómodas y actuales",
      productsTitle: "Lo más nuevo",
      footer: "Moda urbana para todos los días",
    },
    en: {
      headline: "Everyday style, made to last",
      subheadline: "Comfortable, current pieces",
      productsTitle: "Latest pieces",
      footer: "Urban fashion for every day",
    },
  },
  home: {
    es: {
      headline: "Hogar cálido y funcional",
      subheadline: "Muebles y accesorios para cada espacio",
      productsTitle: "Para tu hogar",
      footer: "Decoración práctica para tu casa",
    },
    en: {
      headline: "A warm, functional home",
      subheadline: "Furniture and accessories for every space",
      productsTitle: "For your home",
      footer: "Practical décor for your home",
    },
  },
  tech: {
    es: {
      headline: "Tecnología que simplifica tu día",
      subheadline: "Equipos y accesorios seleccionados",
      productsTitle: "Productos destacados",
      footer: "Tecnología confiable para ti",
    },
    en: {
      headline: "Technology that simplifies your day",
      subheadline: "Carefully selected devices and accessories",
      productsTitle: "Featured products",
      footer: "Reliable technology for you",
    },
  },
  neutral: {
    es: {
      headline: "Bienvenido a nuestra tienda",
      subheadline: "Productos seleccionados para ti",
      productsTitle: "Nuestros productos",
      footer: "Gracias por comprar con nosotros",
    },
    en: {
      headline: "Welcome to our store",
      subheadline: "Carefully chosen products for you",
      productsTitle: "Our products",
      footer: "Thanks for shopping with us",
    },
  },
};

// Words that give a language away: the small ones of any sentence, and some of what people sell.
const LANGUAGE_MARKERS: Record<Language, RegExp> = {
  es: /\b(de|del|el|los|las|la|un|una|unos|unas|en|y|con|para|por|que|se|mi|mis|quiero|vendo|vendemos|vender|elegantes?|estilo|oscur[oa]s?|tienda|hogar|ropa|zapatos|tecnologia|muebles|decoracion|fragancias?|moda)\b/g,
  en: /\b(the|of|and|with|for|in|to|an?|i|we|my|our|is|that|want|sell|selling|store|shop|style|called)\b/g,
};

const BADGES: Record<Language, TrustBadge[]> = {
  es: [
    { icon: "cash-on-delivery", text: "Pago contra entrega" },
    { icon: "shipping", text: "Envío a domicilio" },
    { icon: "returns", text: "Cambios fáciles" },
  ],
  en: [
    { icon: "cash-on-delivery", text: "Cash on delivery" },
    { icon: "shipping", text: "Home delivery" },
    { icon: "returns", text: "Easy returns" },
  ],
};

const NICHE_ORDER: readonly Niche[] = ["perfume", "fashion", "home", "tech"];

// Lower-cases, strips accents and collapses spaces, so "Tecnología" and "tecnologia" match alike.
export function normalisePrompt(prompt: string): string {
  return prompt
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// The niche whose keyword appears first in the prompt wins. Unknown prompts are neutral.
export function matchNiche(normalised: string): Niche {
  let best: { niche: Niche; index: number } | null = null;
  for (const niche of NICHE_ORDER) {
    for (const keyword of PROFILES[niche].keywords) {
      const match = new RegExp(`\\b${keyword}\\b`).exec(normalised);
      if (match && (best === null || match.index < best.index)) best = { niche, index: match.index };
    }
  }
  return best?.niche ?? "neutral";
}

export function isDarkRequest(normalised: string): boolean {
  return /\b(oscur[oa]s?|dark|negr[oa]s?|black)\b/.test(normalised);
}

// The palette of the same kind of store with the other tone, or null when the palette already has it.
export function oppositePalette(paletteId: Theme["paletteId"], wanted: "dark" | "light"): Theme["paletteId"] | null {
  const profiles = Object.values(PROFILES);
  if (profiles.some((profile) => profile[wanted] === paletteId)) return null;
  const other = wanted === "dark" ? "light" : "dark";
  return (profiles.find((profile) => profile[other] === paletteId) ?? PROFILES.neutral)[wanted];
}

export function detectLanguage(normalised: string): Language {
  const count = (language: Language) => normalised.match(LANGUAGE_MARKERS[language])?.length ?? 0;
  return count("es") > count("en") ? "es" : "en";
}

function nicheOfAsset(assetId: AssetRef): readonly Niche[] {
  return ASSET_MANIFEST.find((asset) => asset.assetId === assetId)?.niches ?? [];
}

export interface GenerationInput {
  readonly prompt: string;
  readonly storeName: string;
  readonly products: readonly Product[];
}

// Deterministic: the same prompt and catalogue always produce the same snapshot.
export function generateSnapshot(input: GenerationInput): StoreSnapshot {
  const normalised = normalisePrompt(input.prompt);
  const niche = matchNiche(normalised);
  const profile = PROFILES[niche];
  const language = detectLanguage(normalised);
  const copy = COPY[niche][language];
  const heroAsset = ASSET_MANIFEST.find((asset) => nicheOfAsset(asset.assetId).includes(niche));
  const featured = input.products
    // A photo says nothing about the niche, and a product with one is a product the merchant cares about.
    .filter((product) => isPhotoId(product.assetId) || nicheOfAsset(product.assetId).includes(niche))
    .slice(0, 12)
    .map((product) => product.id);

  return buildSnapshot({
    storeName: input.storeName,
    paletteId: isDarkRequest(normalised) ? profile.dark : profile.light,
    headingFont: profile.headingFont,
    bodyFont: profile.bodyFont,
    radius: profile.radius,
    copy,
    language,
    assetId: heroAsset?.assetId ?? "neutral-texture-01",
    featuredProductIds: featured,
  });
}

interface BuildOptions {
  readonly storeName: string;
  readonly paletteId: Theme["paletteId"];
  readonly headingFont: Theme["headingFont"];
  readonly bodyFont: Theme["bodyFont"];
  readonly radius: Theme["radius"];
  readonly copy: Copy;
  readonly language: Language;
  readonly assetId: AssetId;
  readonly featuredProductIds: readonly string[];
}

function buildSnapshot(options: BuildOptions): StoreSnapshot {
  const featured = options.featuredProductIds.length > 0;
  const links = {
    products: options.language === "es" ? "Productos" : "Products",
    trust: options.language === "es" ? "Por qué elegirnos" : "Why us",
  };
  return {
    schemaVersion: "1.0",
    language: options.language,
    theme: {
      paletteId: options.paletteId,
      headingFont: options.headingFont,
      bodyFont: options.bodyFont,
      scale: "md",
      radius: options.radius,
    },
    sections: [
      {
        id: "nav",
        type: "Navbar",
        props: {
          storeName: options.storeName,
          links: [
            { label: links.products, targetSectionId: "products" },
            { label: links.trust, targetSectionId: "trust" },
          ],
          showCart: true,
        },
      },
      {
        id: "hero",
        type: "HeroBanner",
        props: {
          headline: options.copy.headline,
          subheadline: options.copy.subheadline,
          ctaText: options.language === "es" ? "Ver colección" : "Shop now",
          assetId: options.assetId,
          alignment: "left",
        },
      },
      {
        id: "products",
        type: "ProductGrid",
        props: {
          title: options.copy.productsTitle,
          columns: 3,
          showPrice: true,
          filter: featured ? "featured" : "all",
          featuredProductIds: [...options.featuredProductIds],
        },
      },
      { id: "trust", type: "TrustBadges", props: { badges: BADGES[options.language] } },
      {
        id: "footer",
        type: "Footer",
        props: {
          text: options.copy.footer,
          contact: options.language === "es" ? "Escríbenos por WhatsApp" : "Write to us on WhatsApp",
          links: [{ label: links.products, targetSectionId: "products" }],
        },
      },
    ],
  };
}
