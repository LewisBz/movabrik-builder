export const PALETTES = [
  { id: "midnight-gold", name: "Midnight gold", primary: "#C9A227", background: "#0B0B0F", text: "#F5F3EE" },
  { id: "ivory-ink", name: "Ivory ink", primary: "#1F3A5F", background: "#FAF8F3", text: "#1A1A1A" },
  { id: "ember-red", name: "Ember red", primary: "#FF3000", background: "#0F0F10", text: "#FFFFFF" },
  { id: "sage-cream", name: "Sage cream", primary: "#5B7B5E", background: "#F4F1E8", text: "#23302A" },
  { id: "ocean-breeze", name: "Ocean breeze", primary: "#0E7490", background: "#F0FAFB", text: "#0B2A33" },
  { id: "rose-noir", name: "Rose noir", primary: "#B5476A", background: "#1C1218", text: "#F8EEF2" },
  { id: "graphite-mint", name: "Graphite mint", primary: "#2DD4BF", background: "#111418", text: "#E6EDF3" },
  { id: "blush-paper", name: "Blush paper", primary: "#9D174D", background: "#FFF7F9", text: "#2B1420" },
] as const;

export type Palette = (typeof PALETTES)[number];
export const PALETTE_IDS = PALETTES.map((palette) => palette.id) as [Palette["id"], ...Palette["id"][]];

export const HEADING_FONTS = ["Playfair Display", "Cormorant Garamond", "Montserrat", "Oswald", "Poppins"] as const;
export const BODY_FONTS = ["Inter", "Lato", "Open Sans", "Roboto"] as const;

export const SCALES = ["sm", "md", "lg"] as const;
export const RADII = ["none", "sm", "md", "lg"] as const;

export const TRUST_ICONS = ["cash-on-delivery", "shipping", "returns", "support", "secure", "quality"] as const;

export const CURRENCIES = ["COP", "MXN", "PEN", "CLP", "USD"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const NICHES = ["perfume", "fashion", "home", "tech", "neutral"] as const;
export type Niche = (typeof NICHES)[number];

export interface AssetEntry {
  readonly assetId: string;
  readonly alt: string;
  readonly width: number;
  readonly height: number;
  readonly niches: readonly Niche[];
}

export const ASSET_MANIFEST = [
  { assetId: "perfume-dark-01", alt: "Dark glass perfume bottle on black stone", width: 1600, height: 900, niches: ["perfume"] },
  { assetId: "perfume-light-01", alt: "Perfume bottles on white marble", width: 1600, height: 900, niches: ["perfume"] },
  { assetId: "perfume-gold-02", alt: "Gold-capped perfume bottle beside a flower", width: 1200, height: 1200, niches: ["perfume"] },
  { assetId: "perfume-flatlay-03", alt: "Flat lay of perfume bottles and dried petals", width: 1600, height: 1000, niches: ["perfume"] },
  { assetId: "fashion-linen-01", alt: "Folded linen shirts in neutral tones", width: 1600, height: 900, niches: ["fashion"] },
  { assetId: "fashion-denim-02", alt: "Denim jacket hanging on a wooden hanger", width: 1200, height: 1200, niches: ["fashion"] },
  { assetId: "fashion-street-03", alt: "Model in a long coat on a city street", width: 1600, height: 1000, niches: ["fashion"] },
  { assetId: "fashion-leather-04", alt: "Leather handbag on a cream background", width: 1200, height: 1200, niches: ["fashion"] },
  { assetId: "home-living-01", alt: "Sofa and cushions in a bright living room", width: 1600, height: 900, niches: ["home"] },
  { assetId: "home-kitchen-02", alt: "Ceramic dishes on an open wooden shelf", width: 1200, height: 1200, niches: ["home"] },
  { assetId: "home-lamp-03", alt: "Brass floor lamp beside a reading chair", width: 1200, height: 1600, niches: ["home"] },
  { assetId: "tech-desk-01", alt: "Laptop and headphones on a clean desk", width: 1600, height: 900, niches: ["tech"] },
  { assetId: "tech-phone-02", alt: "Smartphone on a soft gradient background", width: 1200, height: 1200, niches: ["tech"] },
  { assetId: "tech-circuit-03", alt: "Close view of a printed circuit board", width: 1600, height: 900, niches: ["tech"] },
  { assetId: "tech-speaker-04", alt: "Minimal wireless speaker on a shelf", width: 1200, height: 1200, niches: ["tech"] },
  { assetId: "neutral-texture-01", alt: "Plain neutral paper texture", width: 1600, height: 1000, niches: ["neutral"] },
] as const satisfies readonly AssetEntry[];

export const ASSET_IDS = ASSET_MANIFEST.map((asset) => asset.assetId) as [
  (typeof ASSET_MANIFEST)[number]["assetId"],
  ...(typeof ASSET_MANIFEST)[number]["assetId"][],
];

export type AssetId = (typeof ASSET_MANIFEST)[number]["assetId"];
