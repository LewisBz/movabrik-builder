import type { Language } from "@/i18n/language";
import { Hero, HowItWorks, MadeForRegion, Plans, ProfitInView, WhyItCannotBreak } from "./sections";

// The landing in one language. Each address renders it; the frame of the address sets the language of the page.
export function LandingPage({ language }: { readonly language: Language }) {
  return (
    <main id="main" className="flex flex-1 flex-col">
      <Hero language={language} />
      <HowItWorks language={language} />
      <WhyItCannotBreak language={language} />
      <ProfitInView language={language} />
      <MadeForRegion language={language} />
      <Plans language={language} />
    </main>
  );
}
