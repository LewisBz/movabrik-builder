import { Badge, ButtonLink } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { LandingDemoButton } from "@/features/auth/landing-demo-button";
import { PROFIT_EXAMPLE } from "./examples";
import { formatCop, formatPercent, profitRows } from "./profit";
import { StoreShowcase } from "./store-showcase";

// The first screen: the pitch beside a real example store that bleeds to the right edge of the window.
export function Hero() {
  const intro = (
    <div className="flex flex-col gap-4 lg:gap-5 lg:pt-10">
      <h1 id="hero-title" className="font-display text-3xl font-semibold text-balance text-fg sm:text-5xl">
        From an idea to a store that sells, without anything breaking
      </h1>
      <p className="max-w-xl text-base text-fg-muted sm:text-lg">
        Describe what you sell. Movabrik Builder turns it into a complete online store with cash on delivery and
        WhatsApp orders.
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <LandingDemoButton size="lg" />
        <p className="text-sm text-fg-muted">No sign-up needed</p>
      </div>
    </div>
  );
  return (
    <section
      id="example"
      aria-labelledby="hero-title"
      className="w-full pt-8 pb-12 [--hero-gutter:max(1.5rem,calc((100vw-72rem)/2+1.5rem))] lg:pt-6 lg:pb-16"
    >
      <StoreShowcase intro={intro} />
    </section>
  );
}

export function HowItWorks() {
  const steps = [
    { title: "Describe", text: "Write what you sell and who buys it. The assistant builds the first draft of your store from it." },
    { title: "Adjust", text: "Change the colours, the fonts, the texts and the order of the sections. Each change is kept." },
    { title: "Publish", text: "Publish when it looks right. Your store gets its own link, ready to share on WhatsApp." },
  ];
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="mx-auto w-full max-w-6xl px-6 py-12">
      <h2 id="how-title" className="font-display text-3xl font-semibold text-fg">
        How it works
      </h2>
      <ol className="mt-8 grid gap-10 md:grid-cols-3">
        {steps.map((step, position) => (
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

export function WhyItCannotBreak() {
  const reasons = [
    { term: "Tested blocks only", text: "The assistant picks from blocks that are already tested. It never writes HTML, CSS or code." },
    { term: "Every change is a version", text: "Each change is saved with a short note of what it did." },
    { term: "One click back", text: "Go back to any earlier version. Nothing you published is lost." },
  ];
  return (
    <section id="why" aria-labelledby="why-title" className="bg-surface-sunken">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:py-24">
        <div className="flex flex-col gap-4">
          <h2 id="why-title" className="font-display text-3xl font-semibold text-fg">
            Why it cannot break
          </h2>
          <p className="max-w-md text-fg-muted">A store that works on the first day should still work after the next change.</p>
          <VersionExample />
        </div>
        <dl className="self-start divide-y divide-border-strong border-y border-border-strong">
          {reasons.map((reason) => (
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
function VersionExample() {
  const versions = [
    { author: "AI", summary: "Changed the colours to midnight and gold", detail: "Theme: palette", published: false },
    { author: "Manual", summary: "Rewrote the headline", detail: "Hero: headline", published: true },
    { author: "AI", summary: "First draft from the request", detail: "Five sections added", published: false },
  ];
  return (
    <figure className="mt-2 flex flex-col gap-2">
      <ul aria-label="Example version history" className="divide-y divide-border rounded-card border border-border bg-surface">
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
              <span className="shrink-0 rounded-pill bg-accent px-3 py-1 text-xs font-medium text-on-accent">Published</span>
            ) : (
              <span className="shrink-0 rounded-control border border-border-strong px-3 py-1 text-sm font-medium text-fg">
                Restore
              </span>
            )}
          </li>
        ))}
      </ul>
      <figcaption className="text-sm text-fg-muted">An example history. The newest change is on top.</figcaption>
    </figure>
  );
}

export function ProfitInView() {
  const rows = profitRows(PROFIT_EXAMPLE);
  return (
    <section id="profit" aria-labelledby="profit-title" className="mx-auto w-full max-w-6xl px-6 py-12">
      <div className="flex max-w-2xl flex-col gap-3">
        <h2 id="profit-title" className="font-display text-3xl font-semibold text-fg">
          Profit in view
        </h2>
        <p className="text-fg-muted">The margin of each product is on screen before you publish anything.</p>
      </div>
      <div className="mt-8 overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm sm:min-w-[640px] sm:text-base">
          <caption className="sr-only">Example products with cost, suggested price, profit and margin</caption>
          <thead>
            <tr className="border-b border-border-strong text-sm text-fg-muted">
              <th scope="col" className="py-3 pr-4 font-medium">Product</th>
              <th scope="col" className="hidden py-3 pr-4 text-right font-medium sm:table-cell">Cost</th>
              <th scope="col" className="hidden py-3 pr-4 text-right font-medium sm:table-cell">Suggested price</th>
              <th scope="col" className="py-3 pr-4 text-right font-medium">Profit</th>
              <th scope="col" className="py-3 text-right font-medium">Margin</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-border">
                <th scope="row" className="py-4 pr-4 font-medium text-fg">{row.title}</th>
                <td className="hidden py-4 pr-4 text-right tabular-nums text-fg-muted sm:table-cell">{formatCop(row.cost)}</td>
                <td className="hidden py-4 pr-4 text-right tabular-nums text-fg sm:table-cell">{formatCop(row.price)}</td>
                <td className="py-4 pr-4 text-right tabular-nums font-medium text-success-text">{formatCop(row.profit)}</td>
                <td className="py-4 text-right tabular-nums font-medium text-success-text">{formatPercent(row.margin)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-sm text-fg-muted">Costs and margins are yours alone. Visitors only see the price.</p>
    </section>
  );
}

export function MadeForRegion() {
  return (
    <section id="region" aria-labelledby="region-title" className="border-y border-border bg-surface">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 md:grid-cols-2 md:py-24">
        <div className="flex flex-col gap-8">
          <h2 id="region-title" className="font-display text-3xl font-semibold text-fg">
            Made for the region
          </h2>
          <div className="flex flex-col gap-2">
            <h3 className="text-lg font-medium text-fg">Cash on delivery</h3>
            <p className="text-fg-muted">Customers pay when the order arrives, which many people in the region prefer.</p>
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="text-lg font-medium text-fg">WhatsApp orders</h3>
            <p className="text-fg-muted">Customers send their order to the store on WhatsApp, with the details already filled in.</p>
          </div>
        </div>
        <OrderMessageExample />
      </div>
    </section>
  );
}

// The message a customer of the perfume example would send, with its prices. Static, and labelled as an example.
function OrderMessageExample() {
  const lines = PROFIT_EXAMPLE.slice(0, 2);
  const total = lines.reduce((sum, item) => sum + item.price, 0);
  return (
    <figure className="flex w-full max-w-md flex-col gap-2 md:justify-self-end">
      <div className="rounded-card border border-border-strong bg-surface-sunken p-4">
        <p className="border-b border-border-strong pb-2 text-sm font-medium text-fg">WhatsApp chat with Aroma Nocturno</p>
        <div className="mt-4 ml-auto flex max-w-[92%] flex-col gap-3 rounded-card border border-border bg-surface p-4 text-sm text-fg">
          <p>Hi, I would like to order:</p>
          <ul className="flex flex-col gap-1">
            {lines.map((item) => (
              <li key={item.id} className="flex justify-between gap-4">
                <span>1 x {item.title}</span>
                <span className="tabular-nums">{formatCop(item.price)}</span>
              </li>
            ))}
          </ul>
          <p className="flex justify-between gap-4 border-t border-border pt-2 font-medium">
            <span>Total, cash on delivery</span>
            <span className="tabular-nums">{formatCop(total)}</span>
          </p>
          <p>
            Name: Ana (example)
            <br />
            Address: your street and city
          </p>
        </div>
      </div>
      <figcaption className="text-sm text-fg-muted">An example order message.</figcaption>
    </figure>
  );
}

export function Plans() {
  return (
    <section id="plans" aria-labelledby="plans-title" className="mx-auto w-full max-w-6xl px-6 py-12">
      <div className="flex max-w-2xl flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="plans-title" className="font-display text-3xl font-semibold text-fg">
            Plans
          </h2>
          <Badge tone="neutral">Planned pricing</Badge>
        </div>
        <p className="text-fg-muted">These plans are planned, not for sale yet. No amounts are set.</p>
      </div>
      <div className="mt-8 grid gap-10 md:grid-cols-2 md:gap-0">
        <article aria-labelledby="plan-free" className="flex flex-col gap-4 border-t-2 border-fg py-6 md:pr-10">
          <h3 id="plan-free" className="font-display text-2xl font-semibold text-fg">Free</h3>
          <ul className="flex list-disc flex-col gap-2 pl-5 text-fg-muted">
            <li>One store</li>
            <li>A limited number of assistant prompts</li>
          </ul>
        </article>
        <article aria-labelledby="plan-paid" className="flex flex-col gap-4 border-t-2 border-fg py-6 md:border-l md:border-border md:pl-10">
          <h3 id="plan-paid" className="font-display text-2xl font-semibold text-fg">Paid, monthly</h3>
          <ul className="flex list-disc flex-col gap-2 pl-5 text-fg-muted">
            <li>More stores</li>
            <li>Your own domain</li>
            <li>More assistant prompts</li>
          </ul>
        </article>
      </div>
      <div className="mt-6">
        <ButtonLink href={`${ROUTES.signup}`} variant="secondary">
          Create a free account
        </ButtonLink>
      </div>
    </section>
  );
}
