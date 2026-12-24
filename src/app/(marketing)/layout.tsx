import type { ReactNode } from "react";
import { SiteFooter } from "@/features/marketing/site-footer";
import { SiteHeader } from "@/features/marketing/site-header";
import { EarlyPressScript } from "@/features/early-press/early-press-script";
import { AppFonts } from "../app-fonts";

// One day. Without a time, Amplify Hosting answers a link with the whole HTML page (see navigation-data.test.ts).
export const revalidate = 86400;

export default function MarketingLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <AppFonts>
      <EarlyPressScript />
      <div className="flex min-h-full flex-1 flex-col">
        <SiteHeader />
        {children}
        <SiteFooter />
      </div>
    </AppFonts>
  );
}
