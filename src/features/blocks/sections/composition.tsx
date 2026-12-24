import type { CSSProperties, ReactNode } from "react";
import { isLayerVisible, SCREENS, type CompositionProps, type GroundColor, type LayerOf, type Theme } from "@/contract";
import { AssetImage } from "@/features/assets";
import type { BlockContext, BlockProps } from "../block-context";
import { fontSize, paint, SIDE_PADDING, type TextLayer } from "../composition/layer-style";
import { layoutComposition, type CompositionLayout, type PlacedLayer, type Spot } from "../composition/layout";
import { isText } from "../composition/text-rows";
import { CONTENT, GUTTER } from "./styles";

// Every layer is a cell of one grid. The grid has two designs, one below 40rem of block width and one above it, and the
// stylesheet picks one: each value that changes travels as a pair of custom properties, --x and --wide-x.
const PLACE = "[grid-area:var(--area)] @min-[40rem]:[grid-area:var(--wide-area)]";
const WORDS =
  "min-w-0 self-start whitespace-pre-line wrap-anywhere text-[length:var(--size)] text-[color:var(--ink)] @min-[40rem]:text-[length:var(--wide-size)] @min-[40rem]:text-[color:var(--wide-ink)]";
const FILL = "bg-(--fill) @min-[40rem]:bg-(--wide-fill)";
// Behind each line of a text, as wide as the line.
const PLATE = `${FILL} box-decoration-clone rounded-(--store-radius-control) px-(--plate) @min-[40rem]:px-(--wide-plate)`;
const ALIGN = {
  start: "justify-self-start text-start",
  center: "justify-self-center text-center",
  end: "justify-self-end text-end",
} as const;
// The halo keeps the focus ring visible on a picture and on the main colour.
const FOCUS = "focus-visible:shadow-[0_0_0_4px_var(--store-background)]";
// text-rows.ts counts with the 3cqi.
const WIDE_ROW = "minmax(clamp(1.25rem, 3cqi, 2.25rem), auto)";

export type LayerStyle = CSSProperties & Record<`--${string}`, string>;

// A title can be the h1 of the page only when nobody misses it.
function pageHeadingOf({ layers }: CompositionProps): LayerOf<"text"> | undefined {
  return layers.find(
    (layer): layer is LayerOf<"text"> =>
      layer.kind === "text" && layer.style === "heading" && SCREENS.every((screen) => isLayerVisible(layer, screen)),
  );
}

export function hasPageHeading(props: CompositionProps): boolean {
  return pageHeadingOf(props) !== undefined;
}

export function Composition({ props, ctx }: BlockProps<CompositionProps>) {
  const layout = layoutComposition(props);
  const { layers } = layout;
  const shown = layers.filter(({ layer }) => layer.kind !== "button" || ctx.catalogueId !== null);
  if (shown.length === 0) return null;
  const main = pageHeadingOf(props);

  return (
    <section className="@container" style={{ backgroundColor: `var(--store-${props.background})` }}>
      <div className={`${CONTENT} ${GUTTER} py-8 @min-[40rem]:py-0`}>
        <div data-layer-grid className="isolate grid grid-cols-12 grid-rows-(--rows) @min-[40rem]:grid-rows-(--wide-rows)" style={gridStyle(props, layout)}>
          {shown.map((placed) => (
            <LayerView key={placed.layer.id} placed={placed} ctx={ctx} block={props.background} isMainHeading={placed.layer === main} />
          ))}
        </div>
      </div>
    </section>
  );
}

interface LayerViewProps {
  readonly placed: PlacedLayer;
  readonly ctx: BlockContext;
  readonly block: GroundColor;
  readonly isMainHeading: boolean;
}

function LayerView({ placed, ctx, block, isMainHeading }: LayerViewProps): ReactNode {
  const { layer, carries } = placed;
  const style = layerStyle(placed, block, ctx.theme);
  const place = `${PLACE} ${visibilityOf(placed)}`;

  switch (layer.kind) {
    case "text": {
      const Heading = !isMainHeading ? "h3" : ctx.isPageHeading ? "h1" : "h2";
      const Tag = layer.style === "heading" ? Heading : "p";
      const look = layer.style === "body" ? "leading-normal text-pretty" : "leading-[1.1] text-balance";
      return (
        <Tag
          data-layer={layer.id}
          className={`${place} ${WORDS} ${ALIGN[layer.align]} ${look}`}
          style={{ ...style, ...(layer.style === "heading" ? { fontFamily: "var(--store-heading-font)" } : {}) }}
        >
          {hasPlate(placed) ? (
            <span className={PLATE}>
              {/* Above the plate of the next line, which would cover the tails of the letters. */}
              <span className="relative">{layer.text}</span>
            </span>
          ) : (
            layer.text
          )}
        </Tag>
      );
    }
    case "button":
      return (
        <a
          data-layer={layer.id}
          href={`#${ctx.catalogueId}`}
          className={`${place} ${WORDS} ${FILL} ${ALIGN[layer.align]} ${FOCUS} inline-flex min-h-11 items-center rounded-(--store-radius-control) py-[0.6em] leading-tight font-bold no-underline forced-colors:border`}
          style={{ ...style, paddingInline: `${SIDE_PADDING.button}em` }}
        >
          {layer.text}
        </a>
      );
    case "badge":
      return (
        <p
          data-layer={layer.id}
          className={`${place} ${WORDS} ${FILL} ${ALIGN[layer.align]} rounded-(--store-radius-control) py-[0.3em] leading-tight font-bold forced-colors:border`}
          style={{ ...style, paddingInline: `${SIDE_PADDING.badge}em` }}
        >
          {layer.text}
        </p>
      );
    case "image":
      return (
        <div data-layer={layer.id} className={place} style={style}>
          <AssetImage
            assetId={layer.assetId}
            sizes={sizesOf(layer)}
            priority={ctx.isPageHeading}
            // Below a text it is the ground of that text and says nothing by itself.
            decorative={carries}
            aspectRatio="auto"
            className="h-full rounded-(--store-radius-image)"
            language={ctx.language}
          />
        </div>
      );
    case "shape":
      return (
        <div
          data-layer={layer.id}
          aria-hidden="true"
          // On a phone, what an ellipse carries is as wide as the ellipse, so it becomes a box.
          className={`${place} ${layer.form === "box" || carries ? "rounded-(--store-radius-card)" : "rounded-[50%]"} ${layer.form === "ellipse" ? "@min-[40rem]:rounded-[50%]" : ""}`}
          style={{ ...style, backgroundColor: `var(--store-${layer.color})` }}
        />
      );
  }
}

function hasPlate({ phone, wide }: PlacedLayer): boolean {
  return phone?.ground === "mixed" || wide?.ground === "mixed";
}

function visibilityOf({ phone, wide }: PlacedLayer): string {
  if (phone === null) return "@max-[40rem]:hidden";
  return wide === null ? "@min-[40rem]:hidden" : "";
}

function areaOf(spot: Spot | null): string {
  return spot === null ? "auto" : `${spot.at.row} / ${spot.at.col} / span ${spot.at.h} / span ${spot.at.w}`;
}

// The rows of both designs. The editor writes them too, and what follows, while a layer is being dragged.
export function gridStyle({ rows }: CompositionProps, { phoneRows }: CompositionLayout): LayerStyle {
  return { "--rows": phoneRows.join(" "), "--wide-rows": `repeat(${rows}, ${WIDE_ROW})` };
}

// Everything that depends on where a layer is.
export function layerStyle(placed: PlacedLayer, block: GroundColor, theme: Theme): LayerStyle {
  return isText(placed.layer) ? wordStyle(placed, placed.layer, block, theme) : placeStyle(placed);
}

function placeStyle({ depth, phone, wide }: PlacedLayer): LayerStyle {
  return { zIndex: depth, "--area": areaOf(phone), "--wide-area": areaOf(wide) };
}

function wordStyle(placed: PlacedLayer, layer: TextLayer, block: GroundColor, theme: Theme): LayerStyle {
  const { phone, wide } = placed;
  return { ...placeStyle(placed), ...wordsOn("--", phone, "phone"), ...wordsOn("--wide-", wide, "wide") };

  function wordsOn(prefix: "--" | "--wide-", spot: Spot | null, screen: "phone" | "wide") {
    if (spot === null) return {};
    const { ink, fill } = paint(layer, spot.ground, block);
    const plate = layer.kind === "text" && fill !== null;
    return {
      [`${prefix}size`]: fontSize(layer, { width: spot.at.w, screen, plate }, theme),
      [`${prefix}ink`]: ink,
      [`${prefix}fill`]: fill ?? "transparent",
      [`${prefix}plate`]: plate ? `${SIDE_PADDING.plate}em` : "0px",
    };
  }
}

// A picture is cut to its cell, so the file is a third wider than the cell.
function sizesOf({ at }: LayerOf<"image">): string {
  const share = (at.w / 12) * 1.33;
  return `(min-width: 1280px) ${Math.round(share * 1152)}px, (min-width: 640px) ${Math.round(share * 100)}vw, 133vw`;
}
