import type { AssetId } from "@/contract";

// Where the subject of each picture sits, as CSS object-position percentages. A frame of another shape crops
// around this point. The record covers every AssetId, so a new asset without a point is a type error.
export interface FocalPoint {
  readonly x: number;
  readonly y: number;
}

export const FOCAL_POINTS: Readonly<Record<AssetId, FocalPoint>> = {
  "perfume-dark-01": { x: 88, y: 50 },
  "perfume-light-01": { x: 100, y: 50 },
  "perfume-gold-02": { x: 96, y: 41 },
  "perfume-flatlay-03": { x: 100, y: 50 },
  "fashion-linen-01": { x: 84, y: 50 },
  "fashion-denim-02": { x: 52, y: 35 },
  "fashion-street-03": { x: 88, y: 50 },
  "fashion-leather-04": { x: 49, y: 47 },
  "home-living-01": { x: 95, y: 50 },
  "home-kitchen-02": { x: 45, y: 75 },
  "home-lamp-03": { x: 80, y: 27 },
  "tech-desk-01": { x: 87, y: 50 },
  "tech-phone-02": { x: 50, y: 34 },
  "tech-circuit-03": { x: 93, y: 50 },
  "tech-speaker-04": { x: 50, y: 50 },
  "neutral-texture-01": { x: 96, y: 50 },
};
