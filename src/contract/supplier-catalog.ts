import type { AssetId, Niche } from "./catalogs";

// Shared by the simulated gateway and the server. Not exported from the contract's index, because it holds
// supplier costs and screens must not load them.

// Generic supplier catalogue, without brands. Costs are in Colombian pesos.
export interface SupplierItem {
  readonly supplierRef: string;
  readonly title: string;
  readonly category: string;
  readonly cost: number;
  readonly assetId: AssetId;
  readonly niche: Niche;
}

export const SUPPLIER_CATALOG: readonly SupplierItem[] = [
  { supplierRef: "SUP-0001", title: "Amber oud 50 ml", category: "Perfume", cost: 92000, assetId: "perfume-dark-01", niche: "perfume" },
  { supplierRef: "SUP-0002", title: "Citrus veil 50 ml", category: "Perfume", cost: 71000, assetId: "perfume-light-01", niche: "perfume" },
  { supplierRef: "SUP-0003", title: "Velvet rose 100 ml", category: "Perfume", cost: 118000, assetId: "perfume-gold-02", niche: "perfume" },
  { supplierRef: "SUP-0004", title: "Linen shirt", category: "Shirts", cost: 58000, assetId: "fashion-linen-01", niche: "fashion" },
  { supplierRef: "SUP-0005", title: "Denim jacket", category: "Outerwear", cost: 96000, assetId: "fashion-denim-02", niche: "fashion" },
  { supplierRef: "SUP-0006", title: "Leather handbag", category: "Accessories", cost: 135000, assetId: "fashion-leather-04", niche: "fashion" },
  { supplierRef: "SUP-0007", title: "Ceramic dish set", category: "Kitchen", cost: 64000, assetId: "home-kitchen-02", niche: "home" },
  { supplierRef: "SUP-0008", title: "Brass floor lamp", category: "Lighting", cost: 124000, assetId: "home-lamp-03", niche: "home" },
  { supplierRef: "SUP-0009", title: "Linen cushion set", category: "Textiles", cost: 45000, assetId: "home-living-01", niche: "home" },
  { supplierRef: "SUP-0010", title: "Wireless headphones", category: "Audio", cost: 105000, assetId: "tech-desk-01", niche: "tech" },
  { supplierRef: "SUP-0011", title: "Smartphone 128 GB", category: "Phones", cost: 620000, assetId: "tech-phone-02", niche: "tech" },
  { supplierRef: "SUP-0012", title: "Wireless speaker", category: "Audio", cost: 88000, assetId: "tech-speaker-04", niche: "tech" },
];

// Suggested price: 60 percent margin on cost, rounded to 100 minor units.
export function suggestPrice(cost: number): number {
  return Math.max(100, Math.round((cost * 1.6) / 100) * 100);
}
