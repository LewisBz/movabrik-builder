// Shared layout classes. Spacing follows the store container (cqi), never the viewport.
export const GUTTER = "px-[clamp(1rem,5cqi,3.5rem)]";
export const SECTION_SPACE = "py-[clamp(3rem,9cqi,6rem)]";
export const LINK = "text-(--store-text) underline-offset-4 hover:underline";
// One content width for every block, gutters included, so their edges line up and nothing grows without limit on a
// large screen. Backgrounds still run the whole width.
export const CONTENT = "mx-auto w-full max-w-[calc(72rem+2*clamp(1rem,5cqi,3.5rem))]";
