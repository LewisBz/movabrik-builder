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

export const LANGUAGES = ["es", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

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
  { assetId: "perfume-dark-01", alt: "Dark glass perfume bottle on black stone", width: 1280, height: 720, niches: ["perfume"] },
  { assetId: "perfume-light-01", alt: "Illustration of two pale perfume bottles on a marble ledge", width: 1600, height: 900, niches: ["perfume"] },
  { assetId: "perfume-gold-02", alt: "Gold-capped perfume bottle beside a red rose", width: 1024, height: 1024, niches: ["perfume"] },
  { assetId: "perfume-flatlay-03", alt: "Illustration of small perfume bottles and petals seen from above", width: 1600, height: 900, niches: ["perfume"] },
  { assetId: "fashion-linen-01", alt: "Illustration of two folded linen shirts in white and sand", width: 1600, height: 900, niches: ["fashion"] },
  { assetId: "fashion-denim-02", alt: "Denim jacket hanging on a wooden hanger", width: 1024, height: 1024, niches: ["fashion"] },
  { assetId: "fashion-street-03", alt: "Illustration of a person in a long camel coat on a pavement", width: 1600, height: 900, niches: ["fashion"] },
  { assetId: "fashion-leather-04", alt: "Illustration of a tan leather handbag on a cream background", width: 1200, height: 1200, niches: ["fashion"] },
  { assetId: "home-living-01", alt: "Illustration of a green sofa with three cushions by a window", width: 1600, height: 900, niches: ["home"] },
  { assetId: "home-kitchen-02", alt: "Illustration of stacked ceramic plates and bowls on a wooden table", width: 1200, height: 1200, niches: ["home"] },
  { assetId: "home-lamp-03", alt: "Illustration of a brass floor lamp beside a reading chair", width: 1200, height: 1200, niches: ["home"] },
  { assetId: "tech-desk-01", alt: "Illustration of wireless headphones and a mug on a desk", width: 1600, height: 900, niches: ["tech"] },
  { assetId: "tech-phone-02", alt: "Illustration of a smartphone shown from the front and the back", width: 1200, height: 1200, niches: ["tech"] },
  { assetId: "tech-circuit-03", alt: "Illustration of a printed circuit board with chips and copper contacts", width: 1600, height: 900, niches: ["tech"] },
  { assetId: "tech-speaker-04", alt: "Illustration of a fabric-covered wireless speaker on a shelf", width: 1200, height: 1200, niches: ["tech"] },
  { assetId: "neutral-texture-01", alt: "Illustration of plain kraft cardboard boxes against a light wall", width: 1600, height: 900, niches: ["neutral"] },
] as const satisfies readonly AssetEntry[];

export const ASSET_IDS = ASSET_MANIFEST.map((asset) => asset.assetId) as [
  (typeof ASSET_MANIFEST)[number]["assetId"],
  ...(typeof ASSET_MANIFEST)[number]["assetId"][],
];

export type AssetId = (typeof ASSET_MANIFEST)[number]["assetId"];
