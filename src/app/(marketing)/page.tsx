import type { Metadata } from "next";
import { BRAND_NAME } from "@/config/brand";
import { Hero, HowItWorks, MadeForRegion, Plans, ProfitInView, WhyItCannotBreak } from "@/features/marketing/sections";

const TITLE = "Movabrik Builder: a store that sells, without anything breaking";
const DESCRIPTION =
  "Describe what you sell and get a complete online store, built from tested blocks. Cash on delivery and WhatsApp orders. No sign-up needed to try it.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: "website",
    url: "/",
    siteName: BRAND_NAME,
    locale: "en_US",
  },
};

export default function HomePage() {
  return (
    <main id="main" className="flex flex-1 flex-col">
      <Hero />
      <HowItWorks />
      <WhyItCannotBreak />
      <ProfitInView />
      <MadeForRegion />
      <Plans />
    </main>
  );
}
