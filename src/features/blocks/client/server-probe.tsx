import { isValidElement, Suspense, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

// Renders a section once on its own, so that an error thrown by any element nested in it is caught here instead of
// failing the whole page. The markup is thrown away: the page renders the section again, in place.
export function rendersOnServer(node: ReactNode, sectionId: string): boolean {
  try {
    load(node);
    renderToStaticMarkup(<>{node}</>);
    return true;
  } catch (error) {
    // Something is still on its way: the page's own render waits for it and asks again.
    if (isThenable(error)) throw error;
    console.error(`The block "${sectionId}" failed to render on the server.`, error);
    return false;
  }
}

// Parts made by server components arrive in pieces, as lazy values. The trial render cannot wait for them, so they
// are read first: a pending one throws its promise, and one that failed throws its error.
function load(node: unknown): void {
  if (typeof node !== "object" || node === null) return;
  if (isLazy(node)) return load(node._init(node._payload));
  if (Array.isArray(node)) return node.forEach(load);
  // What sits inside a Suspense boundary is already contained by it, so it must not fail the section.
  if (!isValidElement(node) || node.type === Suspense) return;
  // A client component that is still loading is a lazy type, which the element types do not describe.
  const type: unknown = node.type;
  if (typeof type === "object" && type !== null && isLazy(type)) type._init(type._payload);
  if (typeof node.props === "object" && node.props !== null) Object.values(node.props).forEach(load);
}

interface Lazy {
  readonly _init: (payload: unknown) => unknown;
  readonly _payload: unknown;
}

function isLazy(value: object): value is Lazy {
  return "$$typeof" in value && value.$$typeof === Symbol.for("react.lazy");
}

function isThenable(value: unknown): boolean {
  return typeof value === "object" && value !== null && "then" in value && typeof value.then === "function";
}
