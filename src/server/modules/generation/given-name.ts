import type { StoreEdit } from "@/contract";

// Words that come right before the name of a business, in the two languages of the product.
const INTRODUCTION = /(?:llam\p{L}*|nombre|marca|called|named?|brand)\P{L}+(?:(?:es|is)\P{L}+)?$/iu;

// The owner chose a name when the store was made. A model that writes a store likes to replace it with what the store
// sells, so it only gets a new one from a request that gives it.
export function keepOwnName(edits: readonly StoreEdit[], prompt: string): StoreEdit[] {
  return edits.flatMap((edit) => {
    if (edit.op !== "setHeader" || edit.props.storeName === undefined || givesName(prompt, edit.props.storeName)) return [edit];
    const props = { ...edit.props };
    delete props.storeName;
    return Object.keys(props).length > 0 ? [{ ...edit, props }] : [];
  });
}

function givesName(prompt: string, name: string): boolean {
  const start = prompt.toLowerCase().indexOf(name.toLowerCase());
  if (start < 0) return false;
  if (INTRODUCTION.test(prompt.slice(0, start))) return true;
  // Without an introduction, only capitals tell a name from what the store sells. The first one of a request tells nothing.
  return prompt.startsWith(name, start) && /\p{Lu}/u.test(start === 0 ? name.slice(1) : name);
}
