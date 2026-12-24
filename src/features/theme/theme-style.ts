import type { Theme } from "@/contract";
import { PALETTES } from "@/contract";
import { isDarkColour } from "./color";
import { deriveColours } from "./derive";
import { fontStack } from "./font-stacks";
import { RADIUS_TOKENS, TYPE_SCALES, fluidSize } from "./tokens";

export type StoreCssVariable = `--store-${string}`;
export type StoreStyle = Readonly<Record<StoreCssVariable, string>>;

function paletteOf(paletteId: Theme["paletteId"]) {
  const palette = PALETTES.find((candidate) => candidate.id === paletteId);
  if (!palette) throw new Error(`Unknown palette "${paletteId}"`);
  return palette;
}

// Converts a validated theme into the --store-* custom properties used by store components.
// Pure and deterministic: the same theme always yields the same object, key order included.
export function themeToStyle(theme: Theme): StoreStyle {
  const colours = deriveColours(paletteOf(theme.paletteId));
  const type = TYPE_SCALES[theme.scale];
  const radius = RADIUS_TOKENS[theme.radius];

  return {
    "--store-background": colours.background,
    "--store-surface": colours.surface,
    "--store-text": colours.text,
    "--store-text-muted": colours.textMuted,
    "--store-border": colours.border,
    "--store-divider": colours.divider,
    "--store-primary": colours.primary,
    "--store-on-primary": colours.onPrimary,
    "--store-primary-text": colours.primaryText,
    "--store-focus": colours.focus,
    "--store-heading-font": fontStack(theme.headingFont),
    "--store-body-font": fontStack(theme.bodyFont),
    "--store-size-small": fluidSize(type.small),
    "--store-size-body": fluidSize(type.body),
    "--store-size-lead": fluidSize(type.lead),
    "--store-size-h3": fluidSize(type.h3),
    "--store-size-h2": fluidSize(type.h2),
    "--store-size-h1": fluidSize(type.h1),
    "--store-radius-control": radius.control,
    "--store-radius-card": radius.card,
    "--store-radius-image": radius.image,
  };
}

// The colour scheme follows the palette background, so native form controls and scrollbars match the store.
export function colourSchemeOf(theme: Theme): "light" | "dark" {
  return isDarkColour(paletteOf(theme.paletteId).background) ? "dark" : "light";
}
