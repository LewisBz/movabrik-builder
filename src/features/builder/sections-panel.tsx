"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDownIcon, ArrowUpIcon, Button, ChevronDownIcon, ErrorState, GripIcon, IconButton, Notice, PencilIcon, PlusIcon, Skeleton, TrashIcon } from "@/components/ui";
import { describeError } from "@/config/errors";
import { BLOCK_REGISTRY } from "@/features/blocks/block-registry";
import { SECTION_LABELS } from "@/features/blocks/section-labels";
import { MAX_SECTIONS, SECTION_TYPES, type Product, type Section, type SectionType, type StoreSnapshot } from "@/contract";
import { useLateCode } from "@/features/late-code/late-code";
import { useLanguage } from "@/i18n/language-context";
import type { Language } from "@/i18n/language";
import { LAYERS_COPY } from "./layers/layers-copy";
import type { LayerTools } from "./layers/layer-tools";
import { layerEditor } from "./layers/late-layer-editor";
import { SectionForm, type FormContext } from "./section-form";
import { fieldLabel } from "./section-form-copy";
import { MANUAL_EDITS_COPY } from "./manual-edits-copy";
import { SECTIONS_COPY } from "./sections-copy";
import {
  addBlockedReason,
  addSection,
  movableRange,
  moveBlockedReason,
  moveSection,
  moveSectionTo,
  nextSectionId,
  sectionHint,
  type Direction,
} from "./manual-edits";
import { useSectionDrag } from "./use-section-drag";
import { fieldProblemText, type InvalidDraft } from "./field-rules";

export interface SectionsPanelProps extends Omit<FormContext, "snapshot" | "products" | "currency"> {
  readonly snapshot: StoreSnapshot;
  readonly products: readonly Product[];
  readonly currency: FormContext["currency"];
  readonly selectedId: string | null;
  readonly onSelect: (id: string | null) => void;
  readonly onRemove: (id: string) => void;
  // The tools of the open section when it is made of layers.
  readonly layers: LayerTools | null;
  // Turns a banner into layers.
  readonly onCustomize: (id: string) => void;
}

// A message about the last action. It is kept as what happened, and written in the language of the screen when shown.
type Say = (language: Language) => string;

// The ordered blocks: select, move, remove and add. Choosing a block shows its form in place of the list, so the
// two are never far apart. Everything here goes through the same edit function as the forms.
export function SectionsPanel(props: SectionsPanelProps) {
  const { snapshot, selectedId, onSelect, onRemove, products, drafts, locked } = props;
  const language = useLanguage();
  const copy = SECTIONS_COPY[language];
  const names = SECTION_LABELS[language];
  const [announcement, setAnnouncement] = useState<Say | null>(null);
  // Why the last move did nothing, shown as well as announced.
  const [refusal, setRefusal] = useState<Say | null>(null);
  const [adding, setAdding] = useState(false);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const heading = useRef<HTMLHeadingElement>(null);
  // After a move the focus goes back to the same button of the moved block, which sits in a new place.
  const pendingFocus = useRef<string | null>(null);
  const shownId = useRef(selectedId);
  const { code: editor, failed: editorFailed } = useLateCode(layerEditor, selectedId !== null);

  useEffect(() => {
    const key = pendingFocus.current;
    if (key === null) return;
    pendingFocus.current = null;
    buttons.current.get(key)?.focus();
  });

  // Focus follows the switch between the list and a form: to the form that opened, or back to its row.
  useEffect(() => {
    const previous = shownId.current;
    if (previous === selectedId) return;
    shownId.current = selectedId;
    if (selectedId !== null) heading.current?.focus();
    else if (previous !== null) buttons.current.get(`${previous}:open`)?.focus();
  }, [selectedId]);

  const productIds = products.map((product) => product.id);
  const selectedIndex = snapshot.sections.findIndex((section) => section.id === selectedId);
  const selected = snapshot.sections[selectedIndex] ?? null;
  const invalid = Object.values(drafts);
  const only = snapshot.sections.length <= 1;
  // The open form already shows its own wrong fields, so the summary names only the others.
  const elsewhere = invalid.filter((draft) => draft.sectionId !== selected?.id);

  function move(section: Section, direction: Direction) {
    const index = snapshot.sections.findIndex((item) => item.id === section.id);
    const result = props.edit((current) => moveSection(current, section.id, direction, productIds, language));
    if (!result.ok) {
      refuse((lang) => moveBlockedReason(snapshot, section.id, direction, lang) ?? MANUAL_EDITS_COPY[lang].notAllowed);
      return;
    }
    setRefusal(null);
    pendingFocus.current = `${section.id}:${direction < 0 ? "up" : "down"}`;
    announce((lang) => SECTIONS_COPY[lang].moved(SECTION_LABELS[lang][section.type], index + direction + 1, snapshot.sections.length));
  }

  // Dropped where the pointer left it. The arrows do the same one place at a time, without a pointer.
  function drop(id: string, place: number) {
    const section = snapshot.sections.find((item) => item.id === id);
    if (section === undefined) return;
    const result = props.edit((current) => moveSectionTo(current, id, place, productIds, language));
    if (!result.ok) {
      refuse(() => result.reason);
      return;
    }
    setRefusal(null);
    announce((lang) => SECTIONS_COPY[lang].moved(SECTION_LABELS[lang][section.type], place + 1, snapshot.sections.length));
  }

  const drag = useSectionDrag({
    ids: snapshot.sections.map((section) => section.id),
    range: movableRange(snapshot),
    enabled: !locked,
    onDrop: drop,
  });

  function refuse(say: Say) {
    setRefusal(() => say);
    announce(say);
  }

  function announce(say: Say) {
    setAnnouncement(() => say);
  }

  function add(type: SectionType) {
    const id = nextSectionId(type, snapshot.sections);
    const result = props.edit((current) => addSection(current, type, productIds, language));
    if (!result.ok) {
      refuse((lang) => addBlockedReason(snapshot, type, lang) ?? MANUAL_EDITS_COPY[lang].notAllowed);
      return;
    }
    setRefusal(null);
    setAdding(false);
    onSelect(id);
    const position = addedPosition(type, snapshot.sections.length);
    announce((lang) => SECTIONS_COPY[lang].added(SECTION_LABELS[lang][type], position));
  }

  function addedPosition(type: SectionType, count: number): number {
    const footer = snapshot.sections.findIndex((section) => section.type === "Footer");
    if (type === "Navbar") return 1;
    if (BLOCK_REGISTRY[type].placement === "any" && footer !== -1) return footer + 1;
    return count + 1;
  }

  const formContext: FormContext = {
    snapshot,
    products,
    currency: props.currency,
    drafts,
    setDraft: props.setDraft,
    clearDraft: props.clearDraft,
    removeItemDrafts: props.removeItemDrafts,
    edit: props.edit,
    locked,
  };

  return (
    // Keyed by view, so a form and the list each start at the top.
    <div key={selected?.id ?? "list"} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
      {selected === null ? null : (
        <div>
          <Button variant="ghost" size="sm" className="-ml-2" onClick={() => onSelect(null)}>
            <ChevronDownIcon className="size-4 rotate-90" />
            {copy.backToSections}
          </Button>
        </div>
      )}

      {elsewhere.length > 0 ? (
        <Notice tone="warning" title={elsewhere.length === 1 ? copy.oneFieldNeedsFix : copy.fieldsNeedFix(elsewhere.length)}>
          <p className="text-fg-muted">{copy.keepsLastValid}</p>
          <ul className="mt-2 flex flex-col items-start gap-1">
            {elsewhere.map((draft) => (
              <li key={draft.key}>
                <button type="button" className="text-left underline underline-offset-2" onClick={() => onSelect(draft.sectionId)}>
                  {invalidSummary(snapshot, draft, language)}
                </button>
              </li>
            ))}
          </ul>
        </Notice>
      ) : null}

      {selected === null ? (
        <>
          <section aria-labelledby="sections-heading" className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <h2 id="sections-heading" className="text-base font-semibold text-fg">
                {copy.sectionsInStore}
              </h2>
              <p className="text-sm text-fg-muted">{copy.chooseHint}</p>
            </div>
            <ol className="flex flex-col gap-2">
              {snapshot.sections.map((section, index) => {
                const label = names[section.type];
                // The Navbar and the Footer never move, so they offer no arrows at all.
                const fixed = BLOCK_REGISTRY[section.type].placement !== "any";
                const hint = sectionHint(section).trim();
                const needsFix = invalid.some((draft) => draft.sectionId === section.id);
                return (
                  <li
                    key={section.id}
                    ref={drag.row(section.id)}
                    style={drag.styleOf(index)}
                    className={`flex items-center gap-1 rounded-card border bg-surface p-1 ${
                      drag.draggedId === section.id ? "relative z-10 border-ink shadow-float" : "border-border hover:border-border-strong"
                    }`}
                  >
                    {/* For the pointer only: the arrows beside it are what a keyboard and a screen reader use. */}
                    {fixed ? (
                      <span className="w-6 shrink-0" />
                    ) : (
                      <span
                        aria-hidden="true"
                        title={copy.drag}
                        {...drag.handle(section.id)}
                        className={`flex min-h-11 w-6 shrink-0 touch-none items-center justify-center rounded-control text-fg-subtle select-none pointer-coarse:w-8 ${
                          locked ? "opacity-35" : drag.draggedId === null ? "cursor-grab hover:text-fg" : "cursor-grabbing text-fg"
                        }`}
                      >
                        <GripIcon className="size-4" />
                      </span>
                    )}
                    <button
                      ref={(element) => setButton(buttons.current, `${section.id}:open`, element)}
                      type="button"
                      onClick={() => onSelect(section.id)}
                      className="flex min-h-11 min-w-0 flex-1 flex-col items-start justify-center rounded-control px-1 py-1 text-left"
                    >
                      <span className="text-sm font-medium text-fg">{label}</span>
                      <span className={`line-clamp-2 w-full text-sm break-words ${needsFix ? "text-warning-text" : "text-fg-muted"}`}>
                        {needsFix ? copy.needsFix : hint === "" ? copy.noTextYet : hint}
                      </span>
                    </button>
                    <div className="flex shrink-0 items-center">
                      {fixed ? null : (
                        <>
                          {([-1, 1] as const).map((direction) => {
                            const word = direction < 0 ? "up" : "down";
                            const blocked = moveBlockedReason(snapshot, section.id, direction, language);
                            const Arrow = direction < 0 ? ArrowUpIcon : ArrowDownIcon;
                            return (
                              <IconButton
                                key={word}
                                ref={(element) => setButton(buttons.current, `${section.id}:${word}`, element)}
                                label={direction < 0 ? copy.moveUp(label) : copy.moveDown(label)}
                                icon={<Arrow className="size-4" />}
                                aria-disabled={blocked !== null || locked || undefined}
                                title={blocked ?? undefined}
                                className="aria-disabled:cursor-not-allowed aria-disabled:opacity-35 aria-disabled:hover:bg-transparent"
                                onClick={() => {
                                  if (blocked !== null) {
                                    refuse((lang) => moveBlockedReason(snapshot, section.id, direction, lang) ?? MANUAL_EDITS_COPY[lang].notAllowed);
                                  } else if (!locked) {
                                    move(section, direction);
                                  }
                                }}
                              />
                            );
                          })}
                        </>
                      )}
                      <IconButton
                        label={copy.removeNamed(label)}
                        icon={<TrashIcon className="size-4" />}
                        disabled={locked || only}
                        title={only ? copy.atLeastOne : undefined}
                        onClick={() => {
                          setRefusal(null);
                          onRemove(section.id);
                        }}
                      />
                    </div>
                  </li>
                );
              })}
            </ol>
            {refusal === null ? null : <p className="text-sm text-fg">{refusal(language)}</p>}
            {only ? <p className="text-sm text-fg-muted">{copy.onlyOneCannotRemove}</p> : null}
            {snapshot.sections.some((section) => BLOCK_REGISTRY[section.type].placement !== "any") ? (
              <p className="text-xs text-fg-subtle">{copy.fixedRule}</p>
            ) : null}
          </section>

          <section aria-labelledby="add-heading" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <h2 id="add-heading" className="text-base font-semibold text-fg">
                {copy.addHeading}
              </h2>
              <Button variant="secondary" size="sm" aria-expanded={adding} disabled={locked} onClick={() => setAdding((open) => !open)}>
                <PlusIcon className="size-4" aria-hidden="true" />
                {copy.addButton}
              </Button>
            </div>
            {snapshot.sections.length >= MAX_SECTIONS ? <p className="text-sm text-fg-muted">{copy.maxSections(MAX_SECTIONS)}</p> : null}
            {adding ? (
              <ul className="flex flex-col gap-2">
                {SECTION_TYPES.map((type) => {
                  const blocked = addBlockedReason(snapshot, type, language);
                  return (
                    <li key={type}>
                      <button
                        type="button"
                        aria-disabled={blocked !== null || locked || undefined}
                        onClick={() => {
                          if (blocked !== null) announce((lang) => addBlockedReason(snapshot, type, lang) ?? "");
                          else if (!locked) add(type);
                        }}
                        className="flex min-h-11 w-full flex-col items-start gap-0.5 rounded-card border border-border bg-surface p-3 text-left hover:border-border-strong aria-disabled:cursor-not-allowed aria-disabled:opacity-60 aria-disabled:hover:border-border"
                      >
                        <span className="text-sm font-medium text-fg">{names[type]}</span>
                        <span className="text-sm text-fg-muted">{blocked ?? copy.descriptions[type]}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </section>
        </>
      ) : (
        <section aria-labelledby="edit-heading" className="flex flex-col gap-4">
          <div>
            <h2 id="edit-heading" ref={heading} tabIndex={-1} className="text-base font-semibold text-fg">
              {copy.editHeading(names[selected.type])}
            </h2>
            <p className="text-sm text-fg-muted">{copy.sectionOf(selectedIndex + 1, snapshot.sections.length)}</p>
          </div>
          {selected.type === "HeroBanner" ? (
            <div className="flex flex-col items-start gap-2 rounded-card border border-border bg-surface-sunken p-3">
              <Button
                variant="secondary"
                size="sm"
                disabled={locked}
                onClick={() => {
                  props.onCustomize(selected.id);
                  heading.current?.focus();
                }}
              >
                <PencilIcon className="size-4" aria-hidden="true" />
                {LAYERS_COPY[language].customize}
              </Button>
              <p className="text-sm text-fg-muted">{LAYERS_COPY[language].customizeHint}</p>
            </div>
          ) : null}
          {selected.type !== "Composition" ? (
            <SectionForm key={selected.id} ctx={formContext} section={selected} />
          ) : props.layers === null ? null : editor === null ? (
            <LateForm failed={editorFailed} onRetry={layerEditor.ask} />
          ) : (
            <editor.LayersForm key={selected.id} ctx={formContext} section={selected} tools={props.layers} />
          )}
        </section>
      )}

      <p role="status" aria-live="polite" className="sr-only">
        {announcement === null ? "" : announcement(language)}
      </p>
    </div>
  );
}

// Where the form of the layers goes while its code is on the way.
function LateForm({ failed, onRetry }: { readonly failed: boolean; readonly onRetry: () => void }) {
  const language = useLanguage();
  if (failed) {
    const problem = describeError({ code: "NETWORK" }, language);
    return <ErrorState title={problem.title} text={problem.action} onRetry={onRetry} headingLevel={3} />;
  }
  return (
    <div role="status" aria-label={LAYERS_COPY[language].loading} className="flex flex-col gap-2">
      <Skeleton className="h-14" />
      <Skeleton className="h-14" />
      <Skeleton className="h-14" />
    </div>
  );
}

function setButton(map: Map<string, HTMLButtonElement>, key: string, element: HTMLButtonElement | null) {
  if (element) map.set(key, element);
  else map.delete(key);
}

// "Header: Store name. Needs a fix" style line for a field that is still wrong, in the language of the screen.
function invalidSummary(snapshot: StoreSnapshot, draft: InvalidDraft, language: Language): string {
  const section = snapshot.sections.find((item) => item.id === draft.sectionId);
  const name = section === undefined ? SECTIONS_COPY[language].removedSection : SECTION_LABELS[language][section.type];
  return `${name}: ${fieldLabel(draft.field, language)}. ${fieldProblemText(draft.problem, language)}`;
}
