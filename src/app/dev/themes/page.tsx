import type { Metadata } from "next";
import { ASSET_MANIFEST, BODY_FONTS, HEADING_FONTS, PALETTES, RADII, SCALES, type Theme } from "@/contract";
import { AssetImage, type AssetImageProps } from "@/features/assets";
import { StoreThemeScope } from "@/features/theme";
import { assertDevSamplesAvailable } from "../dev-guard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Store themes",
  robots: { index: false, follow: false },
};

// Each palette gets a different font pairing, scale and radius so the sample shows the range of the theme.
function themeFor(index: number, paletteId: Theme["paletteId"]): Theme {
  return {
    paletteId,
    headingFont: HEADING_FONTS[index % HEADING_FONTS.length] ?? "Playfair Display",
    bodyFont: BODY_FONTS[index % BODY_FONTS.length] ?? "Inter",
    scale: SCALES[index % SCALES.length] ?? "md",
    radius: RADII[index % RADII.length] ?? "md",
  };
}

const CARD_IMAGE_SIZES = "(min-width: 640px) 40vw, 90vw";
const BANK_IMAGE_SIZES = "(min-width: 1024px) 20vw, (min-width: 640px) 30vw, 45vw";

function StoreCard({ theme, title, image }: { theme: Theme; title: string; image: Omit<AssetImageProps, "sizes"> }) {
  return (
    <StoreThemeScope theme={theme}>
      <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-6">
        <div className="flex flex-col gap-3">
          <h3 style={{ fontFamily: "var(--store-heading-font)", fontSize: "var(--store-size-h2)", lineHeight: 1.15 }}>
            {title}
          </h3>
          <p style={{ fontSize: "var(--store-size-lead)" }}>Fresh picks, delivered to your door.</p>
          <p
            style={{
              color: "var(--store-text-muted)",
              fontSize: "var(--store-size-small)",
              borderTop: "1px solid var(--store-divider)",
              paddingTop: "0.75rem",
            }}
          >
            Muted note: free returns within 30 days.
          </p>
          <p style={{ color: "var(--store-primary-text)", fontWeight: 700 }}>Featured this week</p>
          <div>
            <button
              type="button"
              style={{
                backgroundColor: "var(--store-primary)",
                color: "var(--store-on-primary)",
                borderRadius: "var(--store-radius-control)",
                padding: "0.6rem 1.1rem",
                fontWeight: 700,
                fontSize: "var(--store-size-body)",
              }}
            >
              Shop now
            </button>
          </div>
        </div>
        <div className="overflow-hidden" style={{ borderRadius: "var(--store-radius-image)" }}>
          <AssetImage {...image} sizes={CARD_IMAGE_SIZES} />
        </div>
      </div>
    </StoreThemeScope>
  );
}

export default function ThemesSamplePage() {
  assertDevSamplesAvailable();

  return (
    <main id="main" className="mx-auto flex max-w-6xl flex-col gap-12 px-4 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">Store themes</h1>
        <p className="text-fg-muted">Every palette as a storefront card, then the full image bank.</p>
      </header>

      <div className="flex flex-col gap-10">
        {PALETTES.map((palette, index) => {
          const asset = ASSET_MANIFEST[index % ASSET_MANIFEST.length];
          if (!asset) return null;
          return (
            <section key={palette.id} aria-labelledby={`palette-${palette.id}`} className="flex flex-col gap-3">
              <h2 id={`palette-${palette.id}`} className="text-xl font-semibold">
                {palette.name}
              </h2>
              <div className="overflow-hidden rounded-card border border-border">
                <StoreCard
                  theme={themeFor(index, palette.id)}
                  title={`${palette.name} store`}
                  image={{
                    assetId: asset.assetId,
                    aspectRatio: `${asset.width} / ${asset.height}`,
                  }}
                />
              </div>
            </section>
          );
        })}
      </div>

      <section aria-labelledby="image-bank" className="flex flex-col gap-4">
        <h2 id="image-bank" className="text-xl font-semibold">
          Image bank
        </h2>
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {ASSET_MANIFEST.map((asset) => (
            <li key={asset.assetId}>
              <figure className="flex flex-col gap-2">
                <div className="overflow-hidden rounded-card">
                  <AssetImage
                    assetId={asset.assetId}
                    sizes={BANK_IMAGE_SIZES}
                    aspectRatio={`${asset.width} / ${asset.height}`}
                  />
                </div>
                <figcaption className="flex flex-col gap-1 text-sm">
                  <code className="break-all font-mono text-xs text-fg-muted">{asset.assetId}</code>
                  <span>{asset.alt}</span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
