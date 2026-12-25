"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { Button, Field, Notice, Textarea } from "@/components/ui";
import { LIMITS, type Currency, type Product, type StoreSnapshot } from "@/contract";
import { featuredProblems } from "@/features/blocks/stored-snapshot";
import { useLanguage } from "@/i18n/language-context";
import { isAssistantBusy, type AssistantAnswer, type AssistantTask, type BuildOutcome, type Operation } from "./editor-state";
import { AnswerCard } from "./answer-card";
import { ASSISTANT_COPY } from "./assistant-copy";
import { secondsUntil } from "./failure-copy";
import { BuildFailure } from "./build-failure";
import { BuildPlan, BuildTimer } from "./build-progress";
import { FeaturedNotice } from "./featured-notice";
import { chosenProducts } from "@/features/profit/chosen-products";
import { profitSummary } from "@/features/profit/profit-summary";
import { ProfitTable } from "./profit-table";
import { ResultCard } from "./result-card";
import type { PromptBox } from "./prompt-draft";
import { changeExamples, promptProblem, REQUEST_EXAMPLES, type PromptProblem } from "./prompt-rules";
import { useClock } from "./use-clock";

export interface AssistantPanelProps {
  readonly className: string;
  readonly box: PromptBox;
  readonly operation: Operation;
  readonly outcome: BuildOutcome | null;
  readonly answer: AssistantAnswer | null;
  // The store is still the template that every store starts with, so there is nothing to change yet.
  readonly fresh: boolean;
  // The name of what is chosen on the preview, which is what "this" means in a request.
  readonly chosen: string | null;
  readonly history: readonly string[];
  readonly products: readonly Product[];
  readonly currency: Currency;
  readonly snapshot: StoreSnapshot;
  readonly importing: boolean;
  readonly onImport: () => void;
  readonly onSubmit: (text: string, task: AssistantTask) => void;
  readonly onUndo: (() => void) | null;
  // A restore or a publication is running, so a new request has to wait for it.
  readonly blocked: boolean;
  readonly onLoadLatest: () => void;
  // The draft moved somewhere else while this editor holds unsaved changes, so the user has to choose.
  readonly changedElsewhere: boolean;
  readonly onKeepChanges: () => void;
}

// The left panel. For a new store it reads from the top: the request box, then help to fill it. After that it leads with
// what changed and the profit, and the request box stays at the bottom, for one change at a time. Building the whole store
// again is a button of its own, so nobody loses a store by asking for a detail. The box keeps its place in the tree in
// both arrangements, so typing and focus survive the change.
export function AssistantPanel(props: AssistantPanelProps) {
  const { className, box, operation, outcome, answer, fresh, history, products, currency, snapshot } = props;
  const language = useLanguage();
  const copy = ASSISTANT_COPY[language];
  const prompt = useSyncExternalStore(box.subscribe, box.read, box.read);
  const [problem, setProblem] = useState<PromptProblem | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  const working = isAssistantBusy(operation);
  const main: AssistantTask = fresh ? "build" : "change";
  const failure = operation.kind === "failed" ? operation.failure : null;
  const retryUntil = operation.kind === "failed" ? operation.retryUntil : null;
  const now = useClock(retryUntil !== null);
  const secondsLeft = secondsUntil(retryUntil, now);
  const waiting = secondsLeft > 0;
  // Read once for each store, not for each letter of a request.
  const profit = useMemo(() => profitSummary(chosenProducts(snapshot, products)), [snapshot, products]);
  const missing = useMemo(() => featuredProblems(snapshot, products), [snapshot, products]);

  // A request moves and disables the controls it was started from, which drops the focus at the top of the page. When
  // it ends, the focus goes to what there is to read, or back to the box, unless the user has gone elsewhere.
  const panel = useRef<HTMLElement>(null);
  const wasWorking = useRef(false);
  useEffect(() => {
    if (working) {
      wasWorking.current = true;
      return;
    }
    if (!wasWorking.current) return;
    wasWorking.current = false;
    // Safari does not focus a button that is clicked: it focuses what is around it, and that is not going elsewhere.
    const active = document.activeElement;
    if (active !== null && !active.contains(panel.current) && !panel.current?.contains(active)) return;
    const result = failure === null ? panel.current?.querySelector<HTMLElement>("#result-title") : null;
    (result ?? field.current)?.focus();
  }, [working, failure]);

  // A new result is read from its top, also when the panel was scrolled to the button that asked for it, and also
  // when it is first looked at later, as on a narrow screen, which shows the preview first.
  const result = answer !== null ? `answer:${answer.sequence}` : outcome !== null ? `build:${outcome.sequence}` : null;
  const readFrom = useRef<string | null>(null);
  useEffect(() => {
    const element = panel.current;
    if (result === null || !element || element.clientHeight === 0 || readFrom.current === result) return;
    readFrom.current = result;
    element.scrollTop = 0;
  });

  function submit(text: string, task: AssistantTask) {
    const found = promptProblem(text);
    setProblem(found);
    if (found !== null) {
      field.current?.focus();
      return;
    }
    props.onSubmit(text.trim(), task);
  }

  function fill(text: string) {
    setProblem(null);
    box.write(text);
    field.current?.focus();
  }

  function sendFromKeyboard(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    if (!working && !waiting && !props.blocked) submit(prompt, main);
  }

  const status =
    operation.kind === "failed" ? (
      <BuildFailure
        failure={operation.failure}
        secondsLeft={secondsLeft}
        onRetry={() => submit(prompt, operation.task)}
        onLoadLatest={props.onLoadLatest}
      />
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
  const last = (answer ?? outcome)?.prompt;
  const earlier = history.filter((request) => request !== last);
  const examples = fresh ? REQUEST_EXAMPLES[language].map((example) => example.text) : changeExamples(language, snapshot.theme.paletteId).filter((text) => text !== last);
  const suggestions = (
    <>
      <RequestList id="examples-title" title={fresh ? copy.tryExample : copy.tryChange} items={examples} disabled={working} onPick={fill} boxed />
      {earlier.length > 0 ? <RequestList id="history-title" title={copy.earlier} items={earlier} disabled={working} onPick={fill} /> : null}
    </>
  );

  const send = (
    // While working it is loading, not disabled: a disabled button loses the focus.
    // Beside "Rebuild store" and the counter it has to fit in the 360 px of the panel, also in Spanish.
    <Button size={fresh ? "lg" : "md"} className={fresh ? undefined : "px-3! text-sm!"} loading={working} disabled={!working && (waiting || props.blocked)} onClick={() => submit(prompt, main)}>
      {fresh ? copy.build : copy.apply}
    </Button>
  );

  const timer =
    operation.kind === "generating" ? (
      <BuildTimer key="build" startedAt={operation.startedAt} />
    ) : operation.kind === "changing" ? (
      <BuildTimer key="change" label={copy.workingOnChange} />
    ) : null;

  return (
    <section
      ref={panel}
      aria-label={copy.panel}
      // On a very short screen, such as one zoomed to 200%, the whole panel scrolls as one: two areas that scroll
      // on their own would leave a few lines for the result.
      className={`flex min-h-0 flex-col bg-surface ${fresh ? "overflow-y-auto" : "overflow-hidden [@media(max-height:30rem)]:overflow-y-auto"} ${className}`}
    >
      {fresh ? null : (
        // A new result starts again at the top.
        <div key={`results-${result ?? "none"}`} className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4 [@media(max-height:30rem)]:flex-none [@media(max-height:30rem)]:overflow-visible">
          {answer !== null ? (
            <>
              <AnswerCard answer={answer} snapshot={snapshot} onUndo={props.onUndo} />
              <ProfitTable profit={profit} currency={currency} />
            </>
          ) : outcome !== null ? (
            <ResultCard outcome={outcome} profit={profit} currency={currency} onTryAgain={() => submit(outcome.prompt, "build")} />
          ) : null}
          {featured}
          {catalogue}
          {suggestions}
        </div>
      )}

      <div
        key="composer"
        className={!fresh ? "flex max-h-[70%] shrink-0 flex-col gap-2 overflow-y-auto border-t border-border px-4 py-2 [@media(max-height:30rem)]:max-h-none [@media(max-height:30rem)]:overflow-visible" : "flex flex-col gap-3 p-4 sm:p-6 sm:pb-5"}
      >
        {elsewhere}
        {fresh ? featured : null}
        {/* A failure goes above the box, where it is in view on the shortest screens. */}
        {status ??
          (fresh ? <p className="text-sm text-fg-muted">{copy.describeHint}</p> : null)}
        {props.chosen === null || fresh ? null : <p className="truncate text-sm text-fg-muted">{copy.chosen(props.chosen)}</p>}
        <Field
          label={fresh ? copy.describeLabel : copy.changeLabel}
          counter
          maxLength={LIMITS.prompt.max}
          error={problem === null ? undefined : problem === "too-short" ? copy.tooShort(LIMITS.prompt.min) : copy.tooLong(LIMITS.prompt.max)}
          className={fresh ? "gap-1" : "gap-2"}
          // Under a result the box sits at the bottom, chat-like: its button shares the counter's row.
          hideLabel={!fresh}
          footer={
            fresh ? undefined : (
              <div className="flex flex-wrap items-center gap-x-1 gap-y-2">
                {send}
                {timer ?? (
                  <Button variant="ghost" size="sm" className="px-2!" disabled={waiting || props.blocked} onClick={() => submit(prompt, "build")}>
                    {copy.rebuild}
                  </Button>
                )}
              </div>
            )
          }
        >
          <Textarea
            ref={field}
            rows={fresh ? 4 : 2}
            className={fresh ? undefined : "min-h-16!"}
            value={prompt}
            disabled={working}
            placeholder={fresh ? copy.placeholderNew : copy.placeholderChange}
            onChange={(event) => {
              setProblem(null);
              box.write(event.target.value);
            }}
            onKeyDown={sendFromKeyboard}
          />
        </Field>
        {fresh ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {send}
            {timer ?? <p className="text-sm text-fg-subtle">{copy.sendsHint}</p>}
          </div>
        ) : null}
      </div>

      {fresh ? (
        <div key="help" className="flex flex-col gap-5 px-4 pb-4 sm:px-6 sm:pb-6">
          {working ? <BuildPlan /> : null}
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
