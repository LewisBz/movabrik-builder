export interface Range {
  readonly min: number;
  readonly max: number;
}

export const LIMITS = {
  storeName: { min: 2, max: 60 },
  headline: { min: 1, max: 80 },
  subheadline: { min: 1, max: 160 },
  ctaText: { min: 1, max: 30 },
  layerText: { min: 1, max: 160 },
  sectionTitle: { min: 1, max: 60 },
  linkLabel: { min: 1, max: 30 },
  trustText: { min: 1, max: 40 },
  footerText: { min: 1, max: 200 },
  contact: { min: 1, max: 120 },
  productTitle: { min: 1, max: 120 },
  category: { min: 1, max: 60 },
  supplierRef: { min: 1, max: 60 },
  revisionMessage: { min: 1, max: 120 },
  diffSummary: { min: 1, max: 200 },
  prompt: { min: 3, max: 500 },
  reply: { min: 1, max: 300 },
  email: { min: 3, max: 254 },
  password: { min: 8, max: 72 },
  customerName: { min: 2, max: 80 },
  customerPhone: { min: 6, max: 20 },
  address: { min: 5, max: 160 },
  city: { min: 2, max: 80 },
  notes: { min: 0, max: 300 },
  slug: { min: 3, max: 60 },
} as const satisfies Record<string, Range>;

export const MAX_SECTIONS = 10;
export const MIN_SECTIONS = 1;
export const MAX_NAV_LINKS = 4;
export const TRUST_BADGES_RANGE: Range = { min: 2, max: 4 };
export const MAX_FEATURED_PRODUCTS = 12;
export const MAX_ORDER_LINES = 50;
export const QUANTITY_RANGE: Range = { min: 1, max: 99 };
export const MONEY_MAX_MINOR = 1_000_000_000;
