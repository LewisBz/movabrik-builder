"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDownIcon, ArrowUpIcon, Button, ChevronDownIcon, IconButton, Notice, PlusIcon, TrashIcon } from "@/components/ui";
import { BLOCK_REGISTRY } from "@/features/blocks/block-registry";
import { MAX_SECTIONS, SECTION_TYPES, type Product, type Section, type SectionType, type StoreSnapshot } from "@/contract";
import { SectionForm, type FormContext } from "./section-form";
import { addBlockedReason, addSection, moveBlockedReason, moveSection, nextSectionId, sectionHint, type Direction } from "./manual-edits";
import type { InvalidDraft } from "./field-rules";

export interface SectionsPanelProps extends Omit<FormContext, "snapshot" | "products" | "currency"> {
  readonly snapshot: StoreSnapshot;
  readonly products: readonly Product[];
  readonly currency: FormContext["currency"];
  readonly selectedId: string | null;
  readonly onSelect: (id: string | null) => void;
  readonly onRemove: (id: string) => void;
}

// The ordered blocks: select, move, remove and add. Choosing a block shows its form in place of the list, so the
// two are never far apart. Everything here goes through the same edit function as the forms.
export function SectionsPanel(props: SectionsPanelProps) {
  const { snapshot, selectedId, onSelect, onRemove, products, drafts, locked } = props;
  const [announcement, setAnnouncement] = useState("");
  // Why the last move did nothing, shown as well as announced.
  const [refusal, setRefusal] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const heading = useRef<HTMLHeadingElement>(null);
  // After a move the focus goes back to the same button of the moved block, which sits in a new place.
  const pendingFocus = useRef<string | null>(null);
  const shownId = useRef(selectedId);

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
    const result = props.edit((current) => moveSection(current, section.id, direction, productIds));
    if (!result.ok) {
      refuse(result.reason);
      return;
    }
    setRefusal(null);
    pendingFocus.current = `${section.id}:${direction < 0 ? "up" : "down"}`;
    const label = BLOCK_REGISTRY[section.type].label;
    setAnnouncement(`${label} moved to position ${index + direction + 1} of ${snapshot.sections.length}.`);
  }

  function refuse(reason: string) {
    setRefusal(reason);
    setAnnouncement(reason);
  }

  function add(type: SectionType) {
    const id = nextSectionId(type, snapshot.sections);
    const result = props.edit((current) => addSection(current, type, productIds));
    if (!result.ok) {
      refuse(result.reason);
      return;
    }
    setRefusal(null);
    setAdding(false);
    onSelect(id);
    setAnnouncement(`${BLOCK_REGISTRY[type].label} added at position ${addedPosition(type, snapshot.sections.length)}. Its form is open.`);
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
            Back to sections
          </Button>
        </div>
      )}

      {elsewhere.length > 0 ? (
        <Notice tone="warning" title={elsewhere.length === 1 ? "One field needs a fix" : `${elsewhere.length} fields need a fix`}>
          <p className="text-fg-muted">The store keeps the last valid text.</p>
          <ul className="mt-2 flex flex-col items-start gap-1">
            {elsewhere.map((draft) => (
              <li key={draft.key}>
                <button type="button" className="text-left underline underline-offset-2" onClick={() => onSelect(draft.sectionId)}>
                  {sectionLabel(snapshot, draft)}: {draft.label}. {draft.message}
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
                Blocks in your store
              </h2>
              <p className="text-sm text-fg-muted">Choose a block here or click it in the preview to edit it.</p>
            </div>
            <ol className="flex flex-col gap-2">
              {snapshot.sections.map((section, index) => {
                const label = BLOCK_REGISTRY[section.type].label;
                // The Navbar and the Footer never move, so they offer no arrows at all.
                const fixed = BLOCK_REGISTRY[section.type].placement !== "any";
                const hint = sectionHint(section).trim();
                const needsFix = invalid.some((draft) => draft.sectionId === section.id);
                return (
                  <li key={section.id} className="flex items-center gap-1 rounded-card border border-border bg-surface p-1 hover:border-border-strong">
                    <button
                      ref={(element) => setButton(buttons.current, `${section.id}:open`, element)}
                      type="button"
                      onClick={() => onSelect(section.id)}
                      className="flex min-h-11 min-w-0 flex-1 flex-col items-start justify-center rounded-control px-2 py-1 text-left"
                    >
                      <span className="text-sm font-medium text-fg">
                        {index + 1}. {label}
                      </span>
                      <span className={`line-clamp-2 w-full text-sm break-words ${needsFix ? "text-warning-text" : "text-fg-muted"}`}>
                        {needsFix ? "Needs a fix" : hint === "" ? "No text yet" : hint}
                      </span>
                    </button>
                    <div className="flex shrink-0 items-center">
                      {fixed ? null : (
                        <>
                          {([-1, 1] as const).map((direction) => {
                            const word = direction < 0 ? "up" : "down";
                            const blocked = moveBlockedReason(snapshot, section.id, direction);
                            const Arrow = direction < 0 ? ArrowUpIcon : ArrowDownIcon;
                            return (
                              <IconButton
                                key={word}
                                ref={(element) => setButton(buttons.current, `${section.id}:${word}`, element)}
                                label={`Move ${label} ${word}`}
                                icon={<Arrow className="size-4" />}
                                aria-disabled={blocked !== null || locked || undefined}
                                title={blocked ?? undefined}
                                className="aria-disabled:cursor-not-allowed aria-disabled:opacity-35 aria-disabled:hover:bg-transparent"
                                onClick={() => {
                                  if (blocked !== null) refuse(blocked);
                                  else if (!locked) move(section, direction);
                                }}
                              />
                            );
                          })}
                        </>
                      )}
                      <IconButton
                        label={`Remove ${label}`}
                        icon={<TrashIcon className="size-4" />}
                        disabled={locked || only}
                        title={only ? "A store needs at least one block." : undefined}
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
            {refusal === null ? null : <p className="text-sm text-fg">{refusal}</p>}
            {only ? <p className="text-sm text-fg-muted">A store needs at least one block, so this one cannot be removed.</p> : null}
            {snapshot.sections.some((section) => BLOCK_REGISTRY[section.type].placement !== "any") ? (
              <p className="text-xs text-fg-subtle">The Navbar always stays first and the Footer always stays last.</p>
            ) : null}
          </section>

          <section aria-labelledby="add-heading" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <h2 id="add-heading" className="text-base font-semibold text-fg">
                Add a block
              </h2>
              <Button variant="secondary" size="sm" aria-expanded={adding} disabled={locked} onClick={() => setAdding((open) => !open)}>
                <PlusIcon className="size-4" aria-hidden="true" />
                Add section
              </Button>
            </div>
            {snapshot.sections.length >= MAX_SECTIONS ? (
              <p className="text-sm text-fg-muted">A store can have at most {MAX_SECTIONS} blocks. Remove one to add another.</p>
            ) : null}
            {adding ? (
              <ul className="flex flex-col gap-2">
                {SECTION_TYPES.map((type) => {
                  const blocked = addBlockedReason(snapshot, type);
                  return (
                    <li key={type}>
                      <button
                        type="button"
                        aria-disabled={blocked !== null || locked || undefined}
                        onClick={() => {
                          if (blocked !== null) setAnnouncement(blocked);
                          else if (!locked) add(type);
                        }}
                        className="flex min-h-11 w-full flex-col items-start gap-0.5 rounded-card border border-border bg-surface p-3 text-left hover:border-border-strong aria-disabled:cursor-not-allowed aria-disabled:opacity-60 aria-disabled:hover:border-border"
                      >
                        <span className="text-sm font-medium text-fg">{BLOCK_REGISTRY[type].label}</span>
                        <span className="text-sm text-fg-muted">{blocked ?? BLOCK_REGISTRY[type].description}</span>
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
              Edit {BLOCK_REGISTRY[selected.type].label}
            </h2>
            <p className="text-sm text-fg-muted">
              Block {selectedIndex + 1} of {snapshot.sections.length}
            </p>
          </div>
          <SectionForm key={selected.id} ctx={formContext} section={selected} />
        </section>
      )}

      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}

function setButton(map: Map<string, HTMLButtonElement>, key: string, element: HTMLButtonElement | null) {
  if (element) map.set(key, element);
  else map.delete(key);
}

function sectionLabel(snapshot: StoreSnapshot, draft: InvalidDraft): string {
  const section = snapshot.sections.find((item) => item.id === draft.sectionId);
  return section === undefined ? "Removed block" : BLOCK_REGISTRY[section.type].label;
}
