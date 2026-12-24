import type { ReactNode } from "react";
import type { Language } from "@/i18n/language";
import { ExampleSwitcher } from "./example-switcher";
import { CHROME_COPY } from "./copy";
import { exampleStores } from "./examples";
import { BrowserBar, FramedStore } from "./framed-store";

// Builds the three example stores of the language on the server, so their data and the renderer are not sent as code.
export function StoreShowcase({ intro, language }: { readonly intro: ReactNode; readonly language: Language }) {
  const copy = CHROME_COPY[language].example;
  const examples = exampleStores(language).map((example) => ({
    key: example.key,
    label: example.label,
    request: example.request,
    preview: (
      <figure
        aria-label={copy.preview(example.store.name)}
        className="overflow-hidden rounded-card border border-border-strong bg-surface lg:rounded-r-none lg:border-r-0"
      >
        <BrowserBar label={copy.browser} />
        <FramedStore example={example} className="h-[30rem] md:h-[34rem] lg:h-[clamp(34rem,calc(100svh-7.25rem),50rem)]" />
      </figure>
    ),
  }));

  return <ExampleSwitcher intro={intro} examples={examples} />;
}
