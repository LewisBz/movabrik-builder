import { RADII, SCALES } from "@/contract";

export type Scale = (typeof SCALES)[number];
export type Radius = (typeof RADII)[number];

// Fluid sizes: clamp(minimum px, preferred cqi of the store container, maximum px).
// Each scale sets its own range; the container is the store wrapper, so narrow previews scale too.
export interface FluidSize {
  readonly min: number;
  readonly max: number;
  readonly vw: number;
}

export interface TypeScale {
  readonly small: FluidSize;
  readonly body: FluidSize;
  readonly lead: FluidSize;
  readonly h3: FluidSize;
  readonly h2: FluidSize;
  readonly h1: FluidSize;
}

export const TYPE_SCALES: Record<Scale, TypeScale> = {
  sm: {
    small: { min: 13, max: 15, vw: 2.8 },
    body: { min: 14, max: 16, vw: 3.2 },
    lead: { min: 16, max: 18, vw: 3.6 },
    h3: { min: 18, max: 22, vw: 4.6 },
    h2: { min: 22, max: 30, vw: 6.2 },
    h1: { min: 28, max: 40, vw: 8.4 },
  },
  md: {
    small: { min: 13, max: 16, vw: 3 },
    body: { min: 15, max: 18, vw: 3.6 },
    lead: { min: 17, max: 21, vw: 4.2 },
    h3: { min: 20, max: 26, vw: 5.2 },
    h2: { min: 26, max: 36, vw: 7.2 },
    h1: { min: 32, max: 52, vw: 10 },
  },
  lg: {
    small: { min: 14, max: 17, vw: 3.2 },
    body: { min: 16, max: 20, vw: 4 },
    lead: { min: 19, max: 24, vw: 4.8 },
    h3: { min: 24, max: 32, vw: 6.2 },
    h2: { min: 32, max: 46, vw: 9 },
    h1: { min: 40, max: 64, vw: 12.5 },
  },
};

export interface RadiusTokens {
  readonly control: string;
  readonly card: string;
  readonly image: string;
}

export const RADIUS_TOKENS: Record<Radius, RadiusTokens> = {
  none: { control: "0px", card: "0px", image: "0px" },
  sm: { control: "4px", card: "6px", image: "4px" },
  md: { control: "8px", card: "14px", image: "10px" },
  lg: { control: "9999px", card: "20px", image: "16px" },
};

export function fluidSize({ min, max, vw }: FluidSize): string {
  return `clamp(${min}px, ${vw}cqi, ${max}px)`;
}
