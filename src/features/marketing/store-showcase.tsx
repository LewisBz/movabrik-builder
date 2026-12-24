import type { ReactNode } from "react";
import { ExampleSwitcher } from "./example-switcher";
import { EXAMPLE_STORES } from "./examples";
import { BrowserBar, FramedStore } from "./framed-store";

// Builds the three example stores on the server, so their data and the renderer are not sent as code.
export function StoreShowcase({ intro }: { readonly intro: ReactNode }) {
  const examples = EXAMPLE_STORES.map((example) => ({
    key: example.key,
    label: example.label,
    request: example.request,
    preview: (
      <figure
        aria-label={`Preview of ${example.store.name}, an example store`}
        className="overflow-hidden rounded-card border border-border-strong bg-surface lg:rounded-r-none lg:border-r-0"
      >
        <BrowserBar />
        <FramedStore example={example} className="h-[30rem] md:h-[34rem] lg:h-[clamp(34rem,calc(100svh-7.25rem),50rem)]" />
      </figure>
    ),
  }));

  return <ExampleSwitcher intro={intro} examples={examples} />;
}
