"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { Button, Field, Notice, Textarea } from "@/components/ui";
import { LIMITS, type Currency, type Product, type StoreSnapshot } from "@/contract";
import { featuredProblems } from "@/features/blocks/stored-snapshot";
import type { BuildOutcome, Operation } from "./editor-state";
import { secondsUntil } from "./failure-copy";
import { BuildFailure } from "./build-failure";
import { BuildPlan, BuildTimer } from "./build-progress";
import { FeaturedNotice } from "./featured-notice";
import { chosenProducts, profitSummary } from "@/features/profit/profit-summary";
import { ResultCard } from "./result-card";
import { promptProblem, REQUEST_EXAMPLES, type PromptProblem } from "./prompt-rules";
import { useClock } from "./use-clock";

const PROBLEM_TEXT: Record<PromptProblem, string> = {
  "too-short": `Write at least ${LIMITS.prompt.min} characters so the assistant has something to build from.`,
  "too-long": `Keep it to ${LIMITS.prompt.max} characters or fewer.`,
};

export interface AssistantPanelProps {
  readonly className: string;
  readonly prompt: string;
  readonly onPromptChange: (text: string) => void;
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
  const { className, prompt, onPromptChange, operation, outcome, history, products, currency, snapshot } = props;
  const [problem, setProblem] = useState<PromptProblem | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  const generating = operation.kind === "generating";
  const failure = operation.kind === "failed" ? operation.failure : null;
  const retryUntil = operation.kind === "failed" ? operation.retryUntil : null;
  const now = useClock(retryUntil !== null);
  const secondsLeft = secondsUntil(retryUntil, now);
  const waiting = secondsLeft > 0;
  const hasBuilt = outcome !== null;
  const profit = profitSummary(chosenProducts(snapshot, products));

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
    onPromptChange(text);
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
      title="The store changed in another tab"
      action={
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={props.onLoadLatest}>
            Load the latest version
          </Button>
          <Button variant="ghost" size="sm" onClick={props.onKeepChanges}>
            Keep my changes
          </Button>
        </div>
      }
    >
      Loading it sets your unsaved changes aside, and you can recover them.
    </Notice>
  ) : null;

  const catalogue =
    props.products.length === 0 ? (
      <Notice
        tone="info"
        title="Your store has no products yet"
        action={
          <Button variant="secondary" size="sm" loading={props.importing} onClick={props.onImport}>
            Import supplier catalogue
          </Button>
        }
      >
        The assistant chooses from your products, so give it some to choose from.
      </Notice>
    ) : null;

  const featured = <FeaturedNotice {...featuredProblems(snapshot, products)} />;

  // The last request is already shown with its result.
  const earlier = history.filter((request) => request !== outcome?.prompt);
  const suggestions = (
    <>
      {/* Examples help to start. After the first build they would only push the result out of view. */}
      {hasBuilt ? null : (
        <RequestList id="examples-title" title="Try an example" items={REQUEST_EXAMPLES.map((example) => example.text)} disabled={generating} onPick={fill} boxed />
      )}
      {earlier.length > 0 ? <RequestList id="history-title" title="Earlier requests" items={earlier} disabled={generating} onPick={fill} /> : null}
    </>
  );

  const send = (
    <Button size={hasBuilt ? "md" : "lg"} loading={generating} disabled={generating || waiting || props.blocked} onClick={() => submit(prompt)}>
      {hasBuilt ? "Apply changes" : "Build my store"}
    </Button>
  );

  return (
    <section
      aria-label="Assistant"
      className={`flex min-h-0 flex-col bg-surface ${hasBuilt ? "overflow-hidden" : "overflow-y-auto"} ${className}`}
    >
      {outcome !== null ? (
        // A new result starts again at the top.
        <div key={`results-${outcome.sequence}`} className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
          <ResultCard outcome={outcome} profit={profit} currency={currency} onTryAgain={() => submit(outcome.prompt)} />
          {featured}
          {catalogue}
          {suggestions}
        </div>
      ) : null}

      <div
        key="composer"
        className={hasBuilt ? "flex max-h-[70%] shrink-0 flex-col gap-2 overflow-y-auto border-t border-border px-4 py-2" : "flex flex-col gap-3 p-4 sm:p-6 sm:pb-5"}
      >
        {elsewhere}
        {hasBuilt ? null : featured}
        {/* A failure goes above the box, where it is in view on the shortest screens. */}
        {status ??
          (hasBuilt ? null : (
            <p className="text-sm text-fg-muted">
              Describe what you sell. The assistant chooses among tested blocks, approved images and your store&apos;s own products.
            </p>
          ))}
        <Field
          label="Describe your store"
          counter
          maxLength={LIMITS.prompt.max}
          error={problem === null ? undefined : PROBLEM_TEXT[problem]}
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
            placeholder={hasBuilt ? "Describe the change you want" : "A dark shop for perfumes, elegant and calm"}
            onChange={(event) => {
              setProblem(null);
              onPromptChange(event.target.value);
            }}
            onKeyDown={sendFromKeyboard}
          />
        </Field>
        {hasBuilt ? null : (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {send}
            {operation.kind === "generating" ? <BuildTimer startedAt={operation.startedAt} /> : <p className="text-sm text-fg-subtle">Ctrl + Enter or Cmd + Enter sends.</p>}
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
