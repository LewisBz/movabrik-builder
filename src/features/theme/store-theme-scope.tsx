import type { CSSProperties, ReactNode } from "react";
import type { Theme } from "@/contract";
import { storeFontClassNames } from "./fonts";
import { colourSchemeOf, themeToStyle } from "./theme-style";

interface StoreThemeScopeProps {
  readonly theme: Theme;
  readonly children: ReactNode;
  readonly className?: string;
}

// Wraps one store. The --store-* variables live only on this element, so the builder's tokens do not
// reach the store and the store's tokens do not reach the builder. The container query unit (cqi) lets
// the type scale follow this element's width, so a narrow preview looks like the published store.
export function StoreThemeScope({ theme, children, className }: StoreThemeScopeProps) {
  const variables = themeToStyle(theme);
  const style = {
    ...variables,
    containerType: "inline-size",
    colorScheme: colourSchemeOf(theme),
    backgroundColor: "var(--store-background)",
    color: "var(--store-text)",
    fontFamily: "var(--store-body-font)",
  } as CSSProperties;

  // A long word breaks instead of running out of the store, also inside flex and grid items.
  const classes = [storeFontClassNames(theme), "store-theme wrap-anywhere", className].filter(Boolean).join(" ");

  return (
    <div className={classes} style={style}>
      {/* cqi resolves against an ancestor container, so the body size sits one level inside it. */}
      <div style={{ fontSize: "var(--store-size-body)" }}>{children}</div>
    </div>
  );
}
