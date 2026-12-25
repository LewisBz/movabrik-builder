import { AssetImage } from "@/features/assets";
import type { BlockProps, PropsOf } from "../block-context";
import { CONTENT, GUTTER } from "./styles";
import type { CSSProperties, ReactNode } from "react";

type HeroProps = PropsOf<"HeroBanner">;

// Headlines longer than this use the smaller heading size, so an 80 character headline still reads well.
export const LONG_HEADLINE = 48;

const CTA_STYLE: CSSProperties = {
  backgroundColor: "var(--store-primary)",
  color: "var(--store-on-primary)",
  borderRadius: "var(--store-radius-control)",
  padding: "0.85rem 1.5rem",
  fontWeight: 700,
  fontSize: "var(--store-size-body)",
};

export function HeroBanner({ props, ctx }: BlockProps<HeroProps>) {
  const headlineSize = props.headline.length > LONG_HEADLINE ? "var(--store-size-h2)" : "var(--store-size-h1)";
  const Heading = ctx.isPageHeading ? "h1" : "h2";
  const cta =
    ctx.catalogueId === null ? null : (
      <a href={`#${ctx.catalogueId}`} className="inline-block no-underline forced-colors:border" style={CTA_STYLE}>
        {props.ctaText}
      </a>
    );

  const copy: ReactNode = (
    <>
      <Heading
        className="text-balance wrap-anywhere"
        style={{ fontFamily: "var(--store-heading-font)", fontSize: headlineSize, lineHeight: 1.05 }}
      >
        {props.headline}
      </Heading>
      <p className="text-pretty" style={{ fontSize: "var(--store-size-lead)", lineHeight: 1.5 }}>
        {props.subheadline}
      </p>
      {cta}
    </>
  );

  if (props.alignment === "center") {
    return (
      <section className="@container">
        <div className={`mx-auto flex max-w-[44rem] flex-col items-center gap-5 text-center ${GUTTER} pt-[clamp(3rem,9cqi,6rem)]`}>
          {copy}
        </div>
        <div className={`${CONTENT} ${GUTTER} pb-[clamp(1rem,5cqi,3.5rem)] pt-[clamp(2rem,6cqi,3.5rem)]`}>
          <div className="relative overflow-hidden" style={{ borderRadius: "var(--store-radius-image)" }}>
            <AssetImage
              assetId={props.assetId}
              sizes="(min-width: 1280px) 1168px, 100vw"
              priority
              decorative
              aspectRatio="16 / 9"
            />
          </div>
        </div>
      </section>
    );
  }

  // Split hero: the text sits on the store background and nothing ever covers the picture. Wide containers put them
  // side by side, the picture running to the right edge; narrow ones put the text first and the picture below it.
  return (
    <section className="@container">
      {/* Side by side, the text starts and the picture ends at the same edges as the other blocks. */}
      <div className={`grid ${CONTENT} @min-[48rem]:min-h-[clamp(28rem,44cqi,40rem)] @min-[48rem]:grid-cols-[45fr_55fr]`}>
        <div
          className={`@container flex min-w-0 flex-col items-start justify-center gap-5 ${GUTTER} py-[clamp(2.5rem,8cqi,5rem)]`}
        >
          {copy}
        </div>
        <div className="aspect-[4/3] min-w-0 @min-[48rem]:aspect-auto @min-[48rem]:py-[clamp(1rem,3cqi,2rem)] @min-[48rem]:pr-[clamp(1rem,5cqi,3.5rem)]">
          <AssetImage
            assetId={props.assetId}
            sizes="(min-width: 1280px) 960px, (min-width: 768px) 80vw, 135vw"
            priority
            decorative
            aspectRatio="auto"
            className="h-full @min-[48rem]:rounded-(--store-radius-image)"
          />
        </div>
      </div>
    </section>
  );
}
