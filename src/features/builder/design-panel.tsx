"use client";

import { useState, type ReactNode } from "react";
import { PALETTES, BODY_FONTS, HEADING_FONTS, RADII, SCALES, type Language, type Palette, type StoreSnapshot, type Theme } from "@/contract";
import { fontStack } from "@/features/theme/font-stacks";
import { FONT_CLASS_NAMES } from "@/features/theme/fonts";
import { RADIUS_TOKENS } from "@/features/theme/tokens";
import { ChoiceGroup, type ChoiceOption } from "./choice-group";
import { setLanguage, setTheme, type EditResult } from "./manual-edits";

export interface DesignPanelProps {
  readonly snapshot: StoreSnapshot;
  readonly locked: boolean;
  readonly edit: (compute: (snapshot: StoreSnapshot) => EditResult) => EditResult;
  readonly productIds: readonly string[];
}

const SCALE_LABEL: Record<(typeof SCALES)[number], string> = { sm: "Small", md: "Medium", lg: "Large" };
const SCALE_SIZE: Record<(typeof SCALES)[number], string> = { sm: "0.875rem", md: "1rem", lg: "1.125rem" };
const RADIUS_LABEL: Record<(typeof RADII)[number], string> = { none: "Square", sm: "Slight", md: "Rounded", lg: "Pill" };
const LANGUAGE_LABEL: Record<Language, string> = { en: "English", es: "Español" };

// Dark text on light colours and light text on dark ones, so the button sample stays readable.
export function readableOn(hex: string): "#14201C" | "#FFFFFF" {
  const channel = (start: number) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  return luminance > 0.25 ? "#14201C" : "#FFFFFF";
}

function PaletteSample({ palette }: { readonly palette: Palette }) {
  return (
    <span className="flex w-full flex-col gap-1.5 rounded-control p-2" style={{ backgroundColor: palette.background, color: palette.text }}>
      <span className="text-xs font-semibold">Aa Heading</span>
      <span className="flex items-center gap-2 text-[11px]">
        <span
          className="rounded-control px-2 py-0.5 font-medium"
          style={{ backgroundColor: palette.primary, color: readableOn(palette.primary) }}
        >
          Button
        </span>
        <span className="opacity-80">Body text</span>
      </span>
    </span>
  );
}

// Fonts are fetched when an option is pointed at, focused or chosen, so opening the panel loads at most two.
export function DesignPanel({ snapshot, locked, edit, productIds }: DesignPanelProps) {
  const theme: Theme = snapshot.theme;
  const [shown, setShown] = useState<ReadonlySet<string>>(() => new Set([theme.headingFont, theme.bodyFont]));
  const reveal = (font: string) => setShown((current) => (current.has(font) ? current : new Set([...current, font])));
  const apply = (patch: Partial<Theme>) => {
    const result = edit((current) => setTheme(current, patch, productIds));
    return result;
  };

  const paletteOptions: ChoiceOption<Palette["id"]>[] = PALETTES.map((palette) => ({
    value: palette.id,
    label: palette.name,
    sample: <PaletteSample palette={palette} />,
  }));

  return (
    <div className="flex flex-col gap-6">
      <Group label="Colours">
        <ChoiceGroup
          label="Colours"
          columns={2}
          value={theme.paletteId}
          disabled={locked}
          options={paletteOptions}
          onChange={(paletteId) => apply({ paletteId })}
        />
      </Group>

      <Group label="Heading font">
        <ChoiceGroup
          label="Heading font"
          columns={2}
          value={theme.headingFont}
          disabled={locked}
          onHover={reveal}
          options={HEADING_FONTS.map((font) => fontOption(font, shown.has(font), "Aa Heading"))}
          onChange={(headingFont) => {
            reveal(headingFont);
            apply({ headingFont });
          }}
        />
      </Group>

      <Group label="Body font">
        <ChoiceGroup
          label="Body font"
          columns={2}
          value={theme.bodyFont}
          disabled={locked}
          onHover={reveal}
          options={BODY_FONTS.map((font) => fontOption(font, shown.has(font), "Body text in this font."))}
          onChange={(bodyFont) => {
            reveal(bodyFont);
            apply({ bodyFont });
          }}
        />
      </Group>

      <Group label="Text size">
        <ChoiceGroup
          label="Text size"
          columns={3}
          value={theme.scale}
          disabled={locked}
          options={SCALES.map((scale) => ({
            value: scale,
            label: SCALE_LABEL[scale],
            sample: <span className="leading-none" style={{ fontSize: SCALE_SIZE[scale] }}>Aa</span>,
          }))}
          onChange={(scale) => apply({ scale })}
        />
      </Group>

      <Group label="Corners">
        <ChoiceGroup
          label="Corners"
          columns={4}
          value={theme.radius}
          disabled={locked}
          options={RADII.map((radius) => ({
            value: radius,
            label: RADIUS_LABEL[radius],
            sample: (
              <span
                aria-hidden="true"
                className="block h-6 w-12 border-2 border-ink bg-surface-sunken"
                style={{ borderRadius: RADIUS_TOKENS[radius].control }}
              />
            ),
          }))}
          onChange={(radius) => apply({ radius })}
        />
      </Group>

      <Group label="Language">
        <ChoiceGroup
          label="Language"
          columns={2}
          value={snapshot.language}
          disabled={locked}
          options={(["en", "es"] as const).map((language) => ({ value: language, label: LANGUAGE_LABEL[language] }))}
          onChange={(language) => edit((current) => setLanguage(current, language, productIds))}
        />
      </Group>
    </div>
  );
}

function Group({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium text-fg" aria-hidden="true">
        {label}
      </p>
      {children}
    </div>
  );
}

// The name in its own typeface once that font has been asked for. Until then it stays in the interface font.
function fontOption<T extends keyof typeof FONT_CLASS_NAMES>(font: T, loaded: boolean, sample: string): ChoiceOption<T> {
  return {
    value: font,
    label: font,
    sample: (
      <span
        className={`${FONT_CLASS_NAMES[font]} block w-full truncate text-sm text-fg-muted`}
        style={loaded ? { fontFamily: fontStack(font) } : undefined}
      >
        {sample}
      </span>
    ),
  };
}
