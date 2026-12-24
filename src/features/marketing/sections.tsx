import { Badge, ButtonLink } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { LandingDemoButton } from "@/features/auth/landing-demo-button";
import { localPath } from "@/i18n/paths";
import type { Language } from "@/i18n/language";
import { exampleStores, profitExample } from "./examples";
import { formatCop, formatPercent, profitRows } from "./profit";
import { SECTIONS_COPY } from "./sections-copy";
import { StoreShowcase } from "./store-showcase";

// The first screen: the pitch beside a real example store that bleeds to the right edge of the window.
export function Hero({ language }: { readonly language: Language }) {
  const copy = SECTIONS_COPY[language].hero;
  const intro = (
    <div className="flex flex-col gap-4 lg:gap-5 lg:pt-10">
      <h1 id="hero-title" className="font-display text-3xl font-semibold text-balance text-fg sm:text-5xl">
        {copy.title}
      </h1>
      <p className="max-w-xl text-base text-fg-muted sm:text-lg">{copy.text}</p>
      <LandingDemoButton size="lg" note={copy.noSignUp} />
    </div>
  );
  return (
    <section
      id="example"
      aria-labelledby="hero-title"
      className="w-full pt-8 pb-12 [--hero-gutter:max(1.5rem,calc((100vw-72rem)/2+1.5rem))] lg:pt-6 lg:pb-16"
    >
      <StoreShowcase intro={intro} language={language} />
    </section>
  );
}

export function HowItWorks({ language }: { readonly language: Language }) {
  const copy = SECTIONS_COPY[language].steps;
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="mx-auto w-full max-w-6xl px-6 py-12">
      <h2 id="how-title" className="font-display text-3xl font-semibold text-fg">
        {copy.title}
      </h2>
      <ol className="mt-8 grid gap-10 md:grid-cols-3">
        {copy.items.map((step, position) => (
          <li key={step.title} className="flex flex-col gap-3 border-t-2 border-fg pt-6">
            <span aria-hidden="true" className="font-display text-4xl font-semibold tabular-nums text-fg-subtle">
              {position + 1}
            </span>
            <h3 className="font-display text-xl font-semibold text-fg">{step.title}</h3>
            <p className="text-fg-muted">{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function WhyItCannotBreak({ language }: { readonly language: Language }) {
  const copy = SECTIONS_COPY[language].why;
  return (
    <section id="why" aria-labelledby="why-title" className="bg-surface-sunken">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:py-24">
        <div className="flex flex-col gap-4">
          <h2 id="why-title" className="font-display text-3xl font-semibold text-fg">
            {copy.title}
          </h2>
          <p className="max-w-md text-fg-muted">{copy.lead}</p>
          <VersionExample language={language} />
        </div>
        <dl className="self-start divide-y divide-border-strong border-y border-border-strong">
          {copy.reasons.map((reason) => (
            <div key={reason.term} className="grid gap-2 py-6 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-6">
              <dt className="font-medium text-fg">{reason.term}</dt>
              <dd className="text-fg-muted">{reason.text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

// Static markup of a version history, with entries written for the page and labelled as an example.
function VersionExample({ language }: { readonly language: Language }) {
  const copy = SECTIONS_COPY[language].why;
  const versions = [
    { author: copy.authorAi, ...copy.versions[0], published: false },
    { author: copy.authorManual, ...copy.versions[1], published: true },
    { author: copy.authorAi, ...copy.versions[2], published: false },
  ];
  return (
    <figure className="mt-2 flex flex-col gap-2">
      <ul aria-label={copy.historyLabel} className="divide-y divide-border rounded-card border border-border bg-surface">
        {versions.map((version) => (
          <li key={version.summary} className="flex items-center gap-3 px-4 py-3">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="text-sm font-medium text-fg">{version.summary}</p>
              <p className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
                <Badge tone="neutral">{version.author}</Badge>
                {version.detail}
              </p>
            </div>
            {version.published ? (
              <span className="shrink-0 rounded-pill bg-accent px-3 py-1 text-xs font-medium text-on-accent">{copy.published}</span>
            ) : (
              <span className="shrink-0 rounded-control border border-border-strong px-3 py-1 text-sm font-medium text-fg">{copy.restore}</span>
            )}
          </li>
        ))}
      </ul>
      <figcaption className="text-sm text-fg-muted">{copy.historyCaption}</figcaption>
    </figure>
  );
}

export function ProfitInView({ language }: { readonly language: Language }) {
  const copy = SECTIONS_COPY[language].profit;
  const rows = profitRows(profitExample(language));
  return (
    <section id="profit" aria-labelledby="profit-title" className="mx-auto w-full max-w-6xl px-6 py-12">
      <div className="flex max-w-2xl flex-col gap-3">
        <h2 id="profit-title" className="font-display text-3xl font-semibold text-fg">
          {copy.title}
        </h2>
        <p className="text-fg-muted">{copy.lead}</p>
      </div>
      <div className="mt-8 overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm sm:min-w-[640px] sm:text-base">
          <caption className="sr-only">{copy.caption}</caption>
          <thead>
            <tr className="border-b border-border-strong text-sm text-fg-muted">
              <th scope="col" className="py-3 pr-4 font-medium">{copy.product}</th>
              <th scope="col" className="hidden py-3 pr-4 text-right font-medium sm:table-cell">{copy.cost}</th>
              <th scope="col" className="hidden py-3 pr-4 text-right font-medium sm:table-cell">{copy.suggested}</th>
              <th scope="col" className="py-3 pr-4 text-right font-medium">{copy.profit}</th>
              <th scope="col" className="py-3 text-right font-medium">{copy.margin}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-border">
                <th scope="row" className="py-4 pr-4 font-medium text-fg">{row.title}</th>
                <td className="hidden py-4 pr-4 text-right tabular-nums text-fg-muted sm:table-cell">{formatCop(row.cost, language)}</td>
                <td className="hidden py-4 pr-4 text-right tabular-nums text-fg sm:table-cell">{formatCop(row.price, language)}</td>
                <td className="py-4 pr-4 text-right tabular-nums font-medium text-success-text">{formatCop(row.profit, language)}</td>
                <td className="py-4 text-right tabular-nums font-medium text-success-text">{formatPercent(row.margin, language)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-sm text-fg-muted">{copy.footnote}</p>
    </section>
  );
}

export function MadeForRegion({ language }: { readonly language: Language }) {
  const copy = SECTIONS_COPY[language].region;
  return (
    <section id="region" aria-labelledby="region-title" className="border-y border-border bg-surface">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 md:grid-cols-2 md:py-24">
        <div className="flex flex-col gap-8">
          <h2 id="region-title" className="font-display text-3xl font-semibold text-fg">
            {copy.title}
          </h2>
          <div className="flex flex-col gap-2">
            <h3 className="text-lg font-medium text-fg">{copy.cashTitle}</h3>
            <p className="text-fg-muted">{copy.cashText}</p>
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="text-lg font-medium text-fg">{copy.whatsappTitle}</h3>
            <p className="text-fg-muted">{copy.whatsappText}</p>
          </div>
        </div>
        <OrderMessageExample language={language} />
      </div>
    </section>
  );
}

// The message a customer of the perfume example would send, with its prices. Static, and labelled as an example.
function OrderMessageExample({ language }: { readonly language: Language }) {
  const copy = SECTIONS_COPY[language].region;
  const lines = profitExample(language).slice(0, 2);
  const total = lines.reduce((sum, item) => sum + item.price, 0);
  const store = exampleStores(language)[0]?.store.name ?? "";
  return (
    <figure className="flex w-full max-w-md flex-col gap-2 md:justify-self-end">
      <div className="rounded-card border border-border-strong bg-surface-sunken p-4">
        <p className="border-b border-border-strong pb-2 text-sm font-medium text-fg">{copy.chat(store)}</p>
        <div className="mt-4 ml-auto flex max-w-[92%] flex-col gap-3 rounded-card border border-border bg-surface p-4 text-sm text-fg">
          <p>{copy.hello}</p>
          <ul className="flex flex-col gap-1">
            {lines.map((item) => (
              <li key={item.id} className="flex justify-between gap-4">
                <span>{copy.lineItem(item.title)}</span>
                <span className="tabular-nums">{formatCop(item.price, language)}</span>
              </li>
            ))}
          </ul>
          <p className="flex justify-between gap-4 border-t border-border pt-2 font-medium">
            <span>{copy.total}</span>
            <span className="tabular-nums">{formatCop(total, language)}</span>
          </p>
          <p>
            {copy.name}
            <br />
            {copy.address}
          </p>
        </div>
      </div>
      <figcaption className="text-sm text-fg-muted">{copy.caption}</figcaption>
    </figure>
  );
}

export function Plans({ language }: { readonly language: Language }) {
  const copy = SECTIONS_COPY[language].plans;
  return (
    <section id="plans" aria-labelledby="plans-title" className="mx-auto w-full max-w-6xl px-6 py-12">
      <div className="flex max-w-2xl flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="plans-title" className="font-display text-3xl font-semibold text-fg">
            {copy.title}
          </h2>
          <Badge tone="neutral">{copy.planned}</Badge>
        </div>
        <p className="text-fg-muted">{copy.lead}</p>
      </div>
      <div className="mt-8 grid gap-10 md:grid-cols-2 md:gap-0">
        <article aria-labelledby="plan-free" className="flex flex-col gap-4 border-t-2 border-fg py-6 md:pr-10">
          <h3 id="plan-free" className="font-display text-2xl font-semibold text-fg">{copy.freeTitle}</h3>
          <ul className="flex list-disc flex-col gap-2 pl-5 text-fg-muted">
            {copy.freeItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </article>
        <article aria-labelledby="plan-paid" className="flex flex-col gap-4 border-t-2 border-fg py-6 md:border-l md:border-border md:pl-10">
          <h3 id="plan-paid" className="font-display text-2xl font-semibold text-fg">{copy.paidTitle}</h3>
          <ul className="flex list-disc flex-col gap-2 pl-5 text-fg-muted">
            {copy.paidItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </article>
      </div>
      <div className="mt-6">
        <ButtonLink href={localPath(ROUTES.signup, language)} variant="secondary">
          {copy.cta}
        </ButtonLink>
      </div>
    </section>
  );
}
