import type { ReactNode } from "react";
import { fontClassNames } from "./fonts";

// The two fonts of the app, for the pages of the app only. In the root layout they were also downloaded first by the
// public stores, which have fonts of their own. Error pages use the fonts of the device.
export function AppFonts({ children }: Readonly<{ children: ReactNode }>) {
  return <div className={`${fontClassNames} contents font-sans`}>{children}</div>;
}
