import type { Language } from "./language";

// The same texts with the same names, whatever the words: a missing or misspelled one does not compile.
export type CopyShape<T> = T extends string
  ? string
  : T extends (...args: infer Args) => infer Result
    ? (...args: Args) => CopyShape<Result>
    : { readonly [Key in keyof T]: CopyShape<T[Key]> };

export type Copy<Shape> = Readonly<Record<Language, Shape>>;

// Every feature keeps its texts next to its screens, in a copy.ts file:
//   export const CART = defineCopy({ en: { title: "Cart" }, es: { title: "Carrito" } });
// A client component reads them with useCopy(CART), and a server component with CART[language].
export function defineCopy<const T extends object>(copy: { readonly en: T; readonly es: CopyShape<T> }): Copy<CopyShape<T>> {
  return copy as unknown as Copy<CopyShape<T>>;
}
