import type { ReactNode } from "react";
import { MarketingFrame } from "@/features/marketing/marketing-frame";
import { AppFonts } from "../../app-fonts";

// One day. Without a time, Amplify Hosting answers a link with the whole HTML page (see navigation-data.test.ts).
export const revalidate = 86400;

export default function MarketingLayoutEs({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <AppFonts>
      <MarketingFrame language="es">{children}</MarketingFrame>
    </AppFonts>
  );
}
