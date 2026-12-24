import * as React from "react";
import { cloneElement, Fragment, isValidElement, Suspense, type ReactNode } from "react";

// Server components are only run later, by React itself, where no try can reach them: one that throws then turns the
// whole cached store page into a 500, even if something further down hides the block. So on the server they are run
// here, inside the renderer's try. Elsewhere, where hooks exist, components are left for React to run.
export function runServerParts(node: ReactNode): ReactNode {
  return "useState" in React ? node : runParts(node);
}

export function runParts(node: ReactNode): ReactNode {
  if (Array.isArray(node)) return node.map(runParts);
  // What sits inside a Suspense boundary is already contained by it.
  if (!isValidElement<Record<string, unknown>>(node) || node.type === Suspense) return node;

  const type: unknown = node.type;
  if (typeof type === "function" && !isClientComponent(type)) {
    const component = type as (props: Record<string, unknown>) => ReactNode;
    return <Fragment key={node.key}>{runParts(component(node.props))}</Fragment>;
  }

  const changed: Record<string, ReactNode> = {};
  for (const [name, value] of Object.entries(node.props)) {
    if (name !== "children" && (isValidElement(value) || Array.isArray(value))) changed[name] = runParts(value as ReactNode);
  }
  const children = node.props.children as ReactNode;
  if (children === undefined) return cloneElement(node, changed);
  // Static children are passed one by one, as they were written, so React asks them for no keys.
  return Array.isArray(children)
    ? cloneElement(node, changed, ...children.map(runParts))
    : cloneElement(node, changed, runParts(children));
}

// A component from a "use client" file is only a reference on the server, and calling it is an error.
function isClientComponent(type: object): boolean {
  return "$$typeof" in type && type.$$typeof === Symbol.for("react.client.reference");
}
