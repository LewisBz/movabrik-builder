import { Money } from "@/components/ui/money";
import { AssetImage, resolveAsset } from "@/features/assets";
import type { BlockProps, PropsOf } from "../block-context";
import { STORE_COPY } from "../copy";
import { selectProducts } from "../products";
import { GUTTER, SECTION_SPACE } from "./styles";

type GridProps = PropsOf<"ProductGrid">;

// Two columns on every width, stepping up with the container. A 4 column grid never shows fewer than two columns.
function columnsClass(columns: GridProps["columns"]): string {
  if (columns === 2) return "grid-cols-2";
  if (columns === 3) return "grid-cols-2 @min-[40rem]:grid-cols-3";
  return "grid-cols-2 @min-[40rem]:grid-cols-3 @min-[56rem]:grid-cols-4";
}

// A square frame shows only part of a wide picture, so the browser must fetch a file wider than the card.
function cardSizes(assetId: string, columns: GridProps["columns"]): string {
  const asset = resolveAsset(assetId);
  const cover = asset ? Math.max(1, asset.width / asset.height) : 1;
  const wide = { 2: 45, 3: 30, 4: 23 }[columns];
  return `(min-width: 768px) ${Math.ceil(wide * cover)}vw, ${Math.ceil(45 * cover)}vw`;
}

export function ProductGrid({ props, ctx }: BlockProps<GridProps>) {
  const copy = STORE_COPY[ctx.language];
  const items = selectProducts(props, ctx.products);

  // An empty catalogue shows a note while editing, and nothing at all on the published store.
  if (items.length === 0 && ctx.mode === "live") return null;

  return (
    <section aria-label={props.title} className={`@container ${GUTTER} ${SECTION_SPACE}`}>
      <h2
        className="text-balance"
        style={{ fontFamily: "var(--store-heading-font)", fontSize: "var(--store-size-h2)", lineHeight: 1.15 }}
      >
        {props.title}
      </h2>

      {items.length === 0 ? (
        <p className="mt-6" style={{ fontSize: "var(--store-size-body)", color: "var(--store-text-muted)" }}>
          {copy.emptyCatalogue}
        </p>
      ) : (
        /* Cards in a row share three tracks, so prices and controls line up whatever the title length. */
        <ul className={`-mb-12 mt-10 grid gap-x-4 @min-[40rem]:gap-x-6 ${columnsClass(props.columns)}`}>
          {items.map((item) => (
            <li key={item.id} className="row-span-3 mb-12 grid min-w-0 grid-rows-subgrid gap-y-0">
              <AssetImage
                assetId={item.assetId}
                sizes={cardSizes(item.assetId, props.columns)}
                decorative
                aspectRatio="1 / 1"
                className="rounded-(--store-radius-image)"
              />
              <div className="mt-4 flex min-w-0 flex-col gap-1">
                <p
                  title={item.category}
                  className="line-clamp-1"
                  style={{ fontSize: "var(--store-size-small)", color: "var(--store-text-muted)" }}
                >
                  {item.category}
                </p>
                <h3
                  title={item.title}
                  className="line-clamp-2"
                  style={{ fontSize: "var(--store-size-body)", fontWeight: 700, lineHeight: 1.3 }}
                >
                  {item.title}
                </h3>
              </div>
              <div className="mt-1 flex min-w-0 flex-col items-start gap-4">
                {props.showPrice ? (
                  <p style={{ fontSize: "var(--store-size-body)" }}>
                    <Money amount={item.price} currency={ctx.store.currency} locale={copy.locale} />
                  </p>
                ) : null}
                {ctx.slots.addToCart ? ctx.slots.addToCart(item) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
