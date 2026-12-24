"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { Button, Field, Notice, Textarea } from "@/components/ui";
import { LIMITS, type Currency, type Product, type StoreSnapshot } from "@/contract";
import { featuredProblems } from "@/features/blocks/stored-snapshot";
import { useLanguage } from "@/i18n/language-context";
import type { BuildOutcome, Operation } from "./editor-state";
import { ASSISTANT_COPY } from "./assistant-copy";
import { secondsUntil } from "./failure-copy";
import { BuildFailure } from "./build-failure";
import { BuildPlan, BuildTimer } from "./build-progress";
import { FeaturedNotice } from "./featured-notice";
import { chosenProducts } from "@/features/profit/chosen-products";
import { profitSummary } from "@/features/profit/profit-summary";
import { ResultCard } from "./result-card";
import type { PromptBox } from "./prompt-draft";
import { promptProblem, REQUEST_EXAMPLES, type PromptProblem } from "./prompt-rules";
import { useClock } from "./use-clock";

export interface AssistantPanelProps {
  readonly className: string;
  readonly box: PromptBox;
  readonly operation: Operation;
  readonly outcome: BuildOutcome | null;
  readonly history: readonly string[];
  readonly products: readonly Product[];
  readonly currency: Currency;
  readonly snapshot: StoreSnapshot;
  readonly importing: boolean;
  readonly onImport: () => void;
  readonly onSubmit: (text: string) => void;
  // A restore or a publication is running, so a new build has to wait for it.
  readonly blocked: boolean;
  readonly onLoadLatest: () => void;
  // The draft moved somewhere else while this editor holds unsaved changes, so the user has to choose.
  readonly changedElsewhere: boolean;
  readonly onKeepChanges: () => void;
}

// The left panel. Before the first result it reads from the top: the request box, then help to fill it. Once there
// is a result it leads with what changed and the profit, and the request box stays at the bottom. The box keeps
// its place in the tree in both arrangements, so typing and focus survive the change.
export function AssistantPanel(props: AssistantPanelProps) {
  const { className, box, operation, outcome, history, products, currency, snapshot } = props;
  const language = useLanguage();
  const copy = ASSISTANT_COPY[language];
  const prompt = useSyncExternalStore(box.subscribe, box.read, box.read);
  const [problem, setProblem] = useState<PromptProblem | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  const generating = operation.kind === "generating";
  const failure = operation.kind === "failed" ? operation.failure : null;
  const retryUntil = operation.kind === "failed" ? operation.retryUntil : null;
  const now = useClock(retryUntil !== null);
  const secondsLeft = secondsUntil(retryUntil, now);
  const waiting = secondsLeft > 0;
  const hasBuilt = outcome !== null;
  // Read once for each store, not for each letter of a request.
  const profit = useMemo(() => profitSummary(chosenProducts(snapshot, products)), [snapshot, products]);
  const missing = useMemo(() => featuredProblems(snapshot, products), [snapshot, products]);

  // A build moves and disables the controls it was started from, which drops the focus at the top of the page. When
  // it ends, the focus goes to what there is to read, or back to the box, unless the user has gone elsewhere.
  const panel = useRef<HTMLElement>(null);
  const wasGenerating = useRef(false);
  useEffect(() => {
    if (generating) {
      wasGenerating.current = true;
      return;
    }
    if (!wasGenerating.current) return;
    wasGenerating.current = false;
    const active = document.activeElement;
    if (active !== document.body && !panel.current?.contains(active)) return;
    const result = failure === null ? panel.current?.querySelector<HTMLElement>("#result-title") : null;
    (result ?? field.current)?.focus();
  }, [generating, failure]);

  // A new result is read from its top, also when the panel was scrolled to the button that asked for it, and also
  // when it is first looked at later, as on a narrow screen, which shows the preview first.
  const readFrom = useRef<number | null>(null);
  useEffect(() => {
    const element = panel.current;
    if (!outcome || !element || element.clientHeight === 0 || readFrom.current === outcome.sequence) return;
    readFrom.current = outcome.sequence;
    element.scrollTop = 0;
  });

  function submit(text: string) {
    const found = promptProblem(text);
    setProblem(found);
    if (found !== null) {
      field.current?.focus();
      return;
    }
    props.onSubmit(text.trim());
  }

  function fill(text: string) {
    setProblem(null);
    box.write(text);
    field.current?.focus();
  }

  function sendFromKeyboard(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    if (!generating && !waiting && !props.blocked) submit(prompt);
  }

  const status =
    failure !== null && !generating ? (
      <BuildFailure failure={failure} secondsLeft={secondsLeft} onRetry={() => submit(prompt)} onLoadLatest={props.onLoadLatest} />
    ) : null;

  const elsewhere = props.changedElsewhere ? (
    <Notice
      tone="warning"
      title={copy.changedElsewhere}
      action={
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={props.onLoadLatest}>
            {copy.loadLatest}
          </Button>
          <Button variant="ghost" size="sm" onClick={props.onKeepChanges}>
            {copy.keepMine}
          </Button>
        </div>
      }
    >
      {copy.changedElsewhereText}
    </Notice>
  ) : null;

  const catalogue =
    props.products.length === 0 ? (
      <Notice
        tone="info"
        title={copy.noProducts}
        action={
          <Button variant="secondary" size="sm" loading={props.importing} onClick={props.onImport}>
            {copy.importCatalogue}
          </Button>
        }
      >
        {copy.noProductsText}
      </Notice>
    ) : null;

  const featured = <FeaturedNotice {...missing} />;

  // The last request is already shown with its result.
  const earlier = history.filter((request) => request !== outcome?.prompt);
  const suggestions = (
    <>
      {/* Examples help to start. After the first build they would only push the result out of view. */}
      {hasBuilt ? null : (
        <RequestList
          id="examples-title"
          title={copy.tryExample}
          items={REQUEST_EXAMPLES[language].map((example) => example.text)}
          disabled={generating}
          onPick={fill}
          boxed
        />
      )}
      {earlier.length > 0 ? <RequestList id="history-title" title={copy.earlier} items={earlier} disabled={generating} onPick={fill} /> : null}
    </>
  );

  const send = (
    // While building it is loading, not disabled: a disabled button loses the focus.
    <Button size={hasBuilt ? "md" : "lg"} loading={generating} disabled={!generating && (waiting || props.blocked)} onClick={() => submit(prompt)}>
      {hasBuilt ? copy.apply : copy.build}
    </Button>
  );

  return (
    <section
      ref={panel}
      aria-label={copy.panel}
      // On a very short screen, such as one zoomed to 200%, the whole panel scrolls as one: two areas that scroll
      // on their own would leave a few lines for the result.
      className={`flex min-h-0 flex-col bg-surface ${hasBuilt ? "overflow-hidden [@media(max-height:30rem)]:overflow-y-auto" : "overflow-y-auto"} ${className}`}
    >
      {outcome !== null ? (
        // A new result starts again at the top.
        <div key={`results-${outcome.sequence}`} className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4 [@media(max-height:30rem)]:flex-none [@media(max-height:30rem)]:overflow-visible">
          <ResultCard outcome={outcome} profit={profit} currency={currency} onTryAgain={() => submit(outcome.prompt)} />
          {featured}
          {catalogue}
          {suggestions}
        </div>
      ) : null}

      <div
        key="composer"
        className={hasBuilt ? "flex max-h-[70%] shrink-0 flex-col gap-2 overflow-y-auto border-t border-border px-4 py-2 [@media(max-height:30rem)]:max-h-none [@media(max-height:30rem)]:overflow-visible" : "flex flex-col gap-3 p-4 sm:p-6 sm:pb-5"}
      >
        {elsewhere}
        {hasBuilt ? null : featured}
        {/* A failure goes above the box, where it is in view on the shortest screens. */}
        {status ??
          (hasBuilt ? null : (
            <p className="text-sm text-fg-muted">
              {copy.describeHint}
            </p>
          ))}
        <Field
          label={copy.describeLabel}
          counter
          maxLength={LIMITS.prompt.max}
          error={problem === null ? undefined : problem === "too-short" ? copy.tooShort(LIMITS.prompt.min) : copy.tooLong(LIMITS.prompt.max)}
          className={hasBuilt ? "gap-2" : "gap-1"}
          // Under a result the box sits at the bottom, chat-like: its button shares the counter's row.
          hideLabel={hasBuilt}
          footer={
            hasBuilt ? (
              <div className="flex items-center gap-3">
                {send}
                {operation.kind === "generating" ? <BuildTimer startedAt={operation.startedAt} /> : null}
              </div>
            ) : undefined
          }
        >
          <Textarea
            ref={field}
            rows={hasBuilt ? 2 : 4}
            className={hasBuilt ? "min-h-16!" : undefined}
            value={prompt}
            disabled={generating}
            placeholder={hasBuilt ? copy.placeholderChange : copy.placeholderNew}
            onChange={(event) => {
              setProblem(null);
              box.write(event.target.value);
            }}
            onKeyDown={sendFromKeyboard}
          />
        </Field>
        {hasBuilt ? null : (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {send}
            {operation.kind === "generating" ? <BuildTimer startedAt={operation.startedAt} /> : <p className="text-sm text-fg-subtle">{copy.sendsHint}</p>}
          </div>
        )}
      </div>

      {outcome === null ? (
        <div key="help" className="flex flex-col gap-5 px-4 pb-4 sm:px-6 sm:pb-6">
          {generating ? <BuildPlan /> : null}
          {catalogue}
          {suggestions}
        </div>
      ) : null}
    </section>
  );
}

function RequestList({
  id,
  title,
  items,
  disabled,
  onPick,
  boxed = false,
}: {
  readonly id: string;
  readonly title: string;
  readonly items: readonly string[];
  readonly disabled: boolean;
  readonly onPick: (text: string) => void;
  readonly boxed?: boolean;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="text-sm font-semibold text-fg">
        {title}
      </h2>
      <ul className={`flex flex-col gap-2 ${boxed ? "" : "-mx-3"}`}>
        {items.map((item) => (
          <li key={item}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(item)}
              className={`w-full rounded-control px-3 py-2 text-left text-sm transition-colors duration-fast ease-out hover:bg-surface-sunken disabled:opacity-50 pointer-coarse:min-h-11 ${
                boxed ? "border border-border bg-surface text-fg" : "text-fg-muted hover:text-fg"
              }`}
            >
              {item}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
