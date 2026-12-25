import { Money } from "@/components/ui/money";
import { AssetImage, resolveAsset } from "@/features/assets";
import type { BlockProps, PropsOf } from "../block-context";
import { STORE_COPY } from "../copy";
import { selectProducts } from "../products";
import { CONTENT, GUTTER, SECTION_SPACE } from "./styles";

type GridProps = PropsOf<"ProductGrid">;

type Columns = 1 | 2 | 3 | 4;

// The merchant's columns are the most a wide store shows. Fewer products than columns, or three products in two
// columns, take as many columns as there are products, so no row is left with a hole.
function columnsFor(count: number, columns: GridProps["columns"]): Columns {
  if (count >= columns && !(count === 3 && columns === 2)) return columns;
  return count <= 1 ? 1 : count === 2 ? 2 : count === 3 ? 3 : 4;
}

// Two columns on narrow stores, stepping up with the container. Four products skip the step of three, which would
// leave one alone on the second row.
function columnsClass(columns: Columns, count: number): string {
  if (columns === 1) return "grid-cols-1";
  if (columns === 2) return "grid-cols-2";
  if (columns === 3) return "grid-cols-2 @min-[40rem]:grid-cols-3";
  if (count === 4) return "grid-cols-2 @min-[56rem]:grid-cols-4";
  return "grid-cols-2 @min-[40rem]:grid-cols-3 @min-[56rem]:grid-cols-4";
}

// Cards in a row share three tracks, so prices and controls line up whatever the title length. A single product
// fills the row with its picture beside its details, instead of one huge card.
const CARD_IN_ROW = "row-span-3 mb-12 grid min-w-0 grid-rows-subgrid gap-y-0";
const CARD_ALONE = "mb-12 grid min-w-0 gap-x-10 @min-[40rem]:grid-cols-2 @min-[40rem]:content-center";

// A square frame shows only part of a wide picture, so the browser must fetch a file wider than the card.
function cardSizes(assetId: string, columns: Columns): string {
  const asset = resolveAsset(assetId);
  // A photo of the store can have any shape. Most cameras take 4 to 3.
  const cover = asset?.width && asset.height ? Math.max(1, asset.width / asset.height) : 4 / 3;
  const share = { 1: 90, 2: 45, 3: 30, 4: 23 }[columns];
  const largest = { 1: 560, 2: 564, 3: 368, 4: 270 }[columns];
  const narrow = columns === 1 ? 90 : 45;
  const wide = columns === 1 ? 45 : share;
  return `(min-width: 1280px) ${Math.ceil(largest * cover)}px, (min-width: 768px) ${Math.ceil(wide * cover)}vw, ${Math.ceil(narrow * cover)}vw`;
}

export function ProductGrid({ props, ctx }: BlockProps<GridProps>) {
  const copy = STORE_COPY[ctx.language];
  const items = selectProducts(props, ctx.products);

  // An empty catalogue shows a note while editing, and nothing at all on the published store.
  if (items.length === 0 && ctx.mode === "live") return null;

  const columns = columnsFor(items.length, props.columns);
  const alone = columns === 1;

  return (
    <section aria-label={props.title} className={`@container ${CONTENT} ${GUTTER} ${SECTION_SPACE}`}>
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
        <ul className={`-mb-12 mt-10 grid gap-x-4 @min-[40rem]:gap-x-6 ${columnsClass(columns, items.length)}`}>
          {items.map((item) => {
            const details = (
              <>
                <div className={`flex min-w-0 flex-col gap-1 ${alone ? "mt-4 @min-[40rem]:mt-0" : "mt-4"}`}>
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
                    style={{ fontSize: alone ? "var(--store-size-h3)" : "var(--store-size-body)", fontWeight: 700, lineHeight: 1.3 }}
                  >
                    {item.title}
                  </h3>
                </div>
                <div className={`flex min-w-0 flex-col items-start gap-4 ${alone ? "mt-4" : "mt-1"}`}>
                  {props.showPrice ? (
                    <p style={{ fontSize: "var(--store-size-body)" }}>
                      <Money amount={item.price} currency={ctx.store.currency} locale={copy.locale} />
                    </p>
                  ) : null}
                  {ctx.slots.addToCart ? ctx.slots.addToCart(item) : null}
                </div>
              </>
            );
            return (
              <li key={item.id} className={alone ? CARD_ALONE : CARD_IN_ROW}>
                <AssetImage
                  assetId={item.assetId}
                  sizes={cardSizes(item.assetId, columns)}
                  decorative
                  aspectRatio="1 / 1"
                  className="rounded-(--store-radius-image)"
                />
                {alone ? <div className="flex min-w-0 flex-col justify-center">{details}</div> : details}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
