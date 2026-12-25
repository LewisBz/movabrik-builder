"use client";

import { useState, type ReactNode } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  Button,
  Field,
  IconButton,
  Input,
  Money,
  PlusIcon,
  Select,
  Switch,
  Textarea,
  TrashIcon,
} from "@/components/ui";
import { AssetImage } from "@/features/assets";
import {
  ASSET_MANIFEST,
  type AssetRef,
  LIMITS,
  MAX_FEATURED_PRODUCTS,
  MAX_NAV_LINKS,
  TRUST_BADGES_RANGE,
  TRUST_ICONS,
  type Currency,
  type Product,
  type Section,
  type SectionType,
  type StoreSnapshot,
  type TrustBadge,
} from "@/contract";
import { PhotoLibrary } from "@/features/photos";
import { useCurrentStore } from "@/features/shell/current-store";
import type { PropsOf } from "@/features/blocks/block-context";
import { LOCALES } from "@/i18n/language";
import { useLanguage } from "@/i18n/language-context";
import { ChoiceGroup } from "./choice-group";
import { checkField, fieldProblemText, fieldKey, type InvalidDraft } from "./field-rules";
import { fieldLabel, SECTION_FORM_COPY } from "./section-form-copy";
import { linkTargets, setSectionProps, type EditResult } from "./manual-edits";

export interface FormContext {
  readonly snapshot: StoreSnapshot;
  readonly products: readonly Product[];
  readonly currency: Currency;
  readonly drafts: Readonly<Record<string, InvalidDraft>>;
  readonly setDraft: (draft: InvalidDraft) => void;
  readonly clearDraft: (key: string) => void;
  // Forgets the wrong texts of one removed item of a list and renumbers the rest.
  readonly removeItemDrafts: (list: string, index: number) => void;
  readonly edit: (compute: (snapshot: StoreSnapshot) => EditResult) => EditResult;
  readonly locked: boolean;
}

const COLUMN_CHOICES = [2, 3, 4] as const;

// The texts of the forms in the language of the screen.
function useFormText() {
  const language = useLanguage();
  return { language, copy: SECTION_FORM_COPY[language] };
}

// A group label that names a set of options. The options carry their own accessible name.
function Group({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium text-fg" aria-hidden="true">
        {label}
      </p>
      {children}
    </div>
  );
}

// Saves the props of one block. The snapshot is checked by the editor before it is kept.
function saveProps<T extends SectionType>(ctx: FormContext, section: { readonly id: string }, type: T, props: PropsOf<T>): EditResult {
  return ctx.edit((snapshot) => setSectionProps(snapshot, section.id, type, props, productIdsOf(ctx)));
}

function productIdsOf(ctx: FormContext): readonly string[] {
  return ctx.products.map((product) => product.id);
}

// One text field. The text is kept here while it is wrong; only a value that passes the rules reaches the snapshot.
export function TextField({
  ctx,
  sectionId,
  field,
  range,
  value,
  multiline = false,
  hint,
  softLimit = true,
  commit,
}: {
  readonly ctx: FormContext;
  readonly sectionId: string;
  readonly field: string;
  readonly range: { readonly min: number; readonly max: number };
  readonly value: string;
  readonly multiline?: boolean;
  readonly hint?: ReactNode;
  readonly softLimit?: boolean;
  readonly commit: (text: string) => EditResult;
}) {
  const { language } = useFormText();
  const label = fieldLabel(field, language);
  const key = fieldKey(sectionId, field);
  const draft = ctx.drafts[key];
  const [text, setText] = useState(value);
  // A wrong text is shown from its draft. Otherwise the typed text, spaces included, is kept only while it
  // still stands for the stored value, so undo, discard and recovery show up at once.
  const shown = draft?.text ?? (text.trim() === value ? text : value);

  function change(next: string) {
    setText(next);
    const checked = checkField(range, next);
    if (!checked.ok) {
      ctx.setDraft({ key, sectionId, field, text: next, problem: checked.problem });
      return;
    }
    ctx.clearDraft(key);
    if (checked.value === value) return;
    const result = commit(checked.value);
    if (!result.ok) ctx.setDraft({ key, sectionId, field, text: next, problem: { kind: "rejected" } });
  }

  const common = {
    value: shown,
    disabled: ctx.locked,
    onChange: (event: { target: { value: string } }) => change(event.target.value),
  };

  return (
    <Field
      label={label}
      counter
      maxLength={range.max}
      softLimit={softLimit}
      error={draft === undefined ? undefined : fieldProblemText(draft.problem, language)}
      hint={hint}
    >
      {multiline ? <Textarea rows={3} {...common} /> : <Input {...common} />}
    </Field>
  );
}

function ToggleField({ label, hint, checked, disabled, onChange }: { label: string; hint?: string; checked: boolean; disabled: boolean; onChange: (checked: boolean) => void }) {
  return (
    <Switch
      label={label}
      hint={hint}
      checked={checked}
      disabled={disabled}
      onChange={(event) => onChange(event.target.checked)}
    />
  );
}

export function SectionForm({ ctx, section }: { readonly ctx: FormContext; readonly section: Section }) {
  switch (section.type) {
    case "Navbar":
      return <NavbarForm ctx={ctx} section={section} />;
    case "HeroBanner":
      return <HeroForm ctx={ctx} section={section} />;
    case "Composition":
      return <CompositionNote />;
    case "ProductGrid":
      return <ProductGridForm ctx={ctx} section={section} />;
    case "TrustBadges":
      return <TrustForm ctx={ctx} section={section} />;
    case "Footer":
      return <FooterForm ctx={ctx} section={section} />;
  }
}

type Typed<T extends SectionType> = Extract<Section, { readonly type: T }>;

function NavbarForm({ ctx, section }: { readonly ctx: FormContext; readonly section: Typed<"Navbar"> }) {
  const { copy } = useFormText();
  const props = section.props;
  return (
    <div className="flex flex-col gap-5">
      <TextField
        ctx={ctx}
        sectionId={section.id}
        field="storeName"
        range={LIMITS.storeName}
        value={props.storeName}
        hint={copy.storeNameHint}
        commit={(text) => saveProps(ctx, section, "Navbar", { ...props, storeName: text })}
      />
      <ToggleField
        label={copy.showCart}
        checked={props.showCart}
        disabled={ctx.locked}
        onChange={(checked) => saveProps(ctx, section, "Navbar", { ...props, showCart: checked })}
      />
      <LinksEditor ctx={ctx} section={section} links={props.links} onSave={(links) => saveProps(ctx, section, "Navbar", { ...props, links })} />
    </div>
  );
}

// The layers are edited on the preview, not in a form.
function CompositionNote() {
  const { copy } = useFormText();
  return <p className="text-sm text-fg-muted">{copy.layersSoon}</p>;
}

function FooterForm({ ctx, section }: { readonly ctx: FormContext; readonly section: Typed<"Footer"> }) {
  const { copy } = useFormText();
  const props = section.props;
  return (
    <div className="flex flex-col gap-5">
      <TextField
        ctx={ctx}
        sectionId={section.id}
        field="text"
        range={LIMITS.footerText}
        value={props.text}
        multiline
        commit={(text) => saveProps(ctx, section, "Footer", { ...props, text })}
      />
      <TextField
        ctx={ctx}
        sectionId={section.id}
        field="contact"
        range={LIMITS.contact}
        value={props.contact}
        hint={copy.contactHint}
        commit={(text) => saveProps(ctx, section, "Footer", { ...props, contact: text })}
      />
      <LinksEditor ctx={ctx} section={section} links={props.links} onSave={(links) => saveProps(ctx, section, "Footer", { ...props, links })} />
    </div>
  );
}

function LinksEditor({
  ctx,
  section,
  links,
  onSave,
}: {
  readonly ctx: FormContext;
  readonly section: { readonly id: string };
  readonly links: PropsOf<"Navbar">["links"];
  readonly onSave: (links: PropsOf<"Navbar">["links"]) => EditResult;
}) {
  const { language, copy } = useFormText();
  const targets = linkTargets(ctx.snapshot, language);
  const full = links.length >= MAX_NAV_LINKS;
  const addBlocked = full ? copy.maxLinks(MAX_NAV_LINKS) : targets.length === 0 ? copy.noSectionsToLink : null;

  function addLink() {
    if (addBlocked !== null) return;
    const used = new Set(links.map((link) => link.targetSectionId));
    const target = targets.find((item) => !used.has(item.id)) ?? targets[0];
    if (target === undefined) return;
    onSave([...links, { label: target.label.slice(0, LIMITS.linkLabel.max), targetSectionId: target.id }]);
  }

  return (
    <fieldset className="flex flex-col gap-3" disabled={ctx.locked}>
      <legend className="mb-2 text-sm font-medium text-fg">{copy.links}</legend>
      {links.length === 0 ? <p className="text-sm text-fg-muted">{copy.noLinks}</p> : null}
      <ol className="flex flex-col gap-3">
        {links.map((link, index) => (
          <li key={index} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-card border border-border p-3">
            <div className="flex min-w-0 flex-col gap-3">
              <TextField
                ctx={ctx}
                sectionId={section.id}
                field={`links.${index}.label`}
                range={LIMITS.linkLabel}
                value={link.label}
                commit={(text) => onSave(links.map((item, position) => (position === index ? { ...item, label: text } : item)))}
              />
              <Field label={copy.linkGoesTo(index + 1)}>
                <Select
                  value={link.targetSectionId}
                  disabled={ctx.locked}
                  onChange={(event) =>
                    onSave(links.map((item, position) => (position === index ? { ...item, targetSectionId: event.target.value } : item)))
                  }
                >
                  {targets.map((target) => (
                    <option key={target.id} value={target.id}>
                      {target.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <IconButton
              label={copy.removeLink(index + 1)}
              icon={<TrashIcon className="size-4" />}
              disabled={ctx.locked}
              onClick={() => {
                ctx.removeItemDrafts(`${section.id}.links`, index);
                onSave(links.filter((_, position) => position !== index));
              }}
            />
          </li>
        ))}
      </ol>
      <div>
        <Button
          variant="secondary"
          size="sm"
          disabled={addBlocked !== null || ctx.locked}
          title={addBlocked ?? undefined}
          onClick={addLink}
        >
          <PlusIcon className="size-4" aria-hidden="true" />
          {copy.addLink}
        </Button>
        {addBlocked !== null ? <p className="mt-2 text-sm text-fg-muted">{addBlocked}</p> : null}
      </div>
    </fieldset>
  );
}

function HeroForm({ ctx, section }: { readonly ctx: FormContext; readonly section: Typed<"HeroBanner"> }) {
  const { copy } = useFormText();
  const props = section.props;
  return (
    <div className="flex flex-col gap-5">
      <TextField
        ctx={ctx}
        sectionId={section.id}
        field="headline"
        range={LIMITS.headline}
        value={props.headline}
        commit={(text) => saveProps(ctx, section, "HeroBanner", { ...props, headline: text })}
      />
      <TextField
        ctx={ctx}
        sectionId={section.id}
        field="subheadline"
        range={LIMITS.subheadline}
        value={props.subheadline}
        multiline
        commit={(text) => saveProps(ctx, section, "HeroBanner", { ...props, subheadline: text })}
      />
      <TextField
        ctx={ctx}
        sectionId={section.id}
        field="ctaText"
        range={LIMITS.ctaText}
        value={props.ctaText}
        commit={(text) => saveProps(ctx, section, "HeroBanner", { ...props, ctaText: text })}
      />
      <ImagePicker
        ctx={ctx}
        label={copy.picture}
        value={props.assetId}
        onChange={(assetId) => saveProps(ctx, section, "HeroBanner", { ...props, assetId })}
      />
      <Group label={copy.textAlignment}>
        <ChoiceGroup
          label={copy.textAlignment}
          columns={2}
          value={props.alignment}
          disabled={ctx.locked}
          options={[
            { value: "left", label: copy.left },
            { value: "center", label: copy.centre },
          ]}
          onChange={(alignment) => saveProps(ctx, section, "HeroBanner", { ...props, alignment })}
        />
      </Group>
    </div>
  );
}

// The photos of the store, then the image bank by niche. Only ids can be chosen: there is no address field.
export function ImagePicker({
  ctx,
  label,
  value,
  onChange,
}: {
  readonly ctx: FormContext;
  readonly label: string;
  readonly value: AssetRef;
  readonly onChange: (assetId: AssetRef) => EditResult;
}) {
  const { copy } = useFormText();
  const { store } = useCurrentStore();
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const matches = ASSET_MANIFEST.filter((asset) => {
    if (query === "") return true;
    return (
      asset.alt.toLowerCase().includes(query) ||
      asset.assetId.includes(query) ||
      copy.niches[asset.niches[0]].toLowerCase().includes(query)
    );
  });
  const options = matches.map((asset) => ({
    value: asset.assetId as AssetRef,
    label: <span className="text-xs">{copy.niches[asset.niches[0]]}</span>,
    sample: (
      <span className="flex w-full flex-col gap-1">
        {/* Decorative: the description beside it is the name of the option. */}
        <AssetImage assetId={asset.assetId} sizes="160px" decorative aspectRatio="3 / 2" className="w-full rounded-control" />
        <span className="text-xs text-fg-muted">{asset.alt}</span>
      </span>
    ),
  }));

  return (
    <Group label={label}>
      {store ? <PhotoLibrary storeId={store.id} value={value} onChange={onChange} disabled={ctx.locked} /> : null}
      <Field label={copy.searchPictures}>
        <Input type="search" value={search} placeholder={copy.searchPlaceholder} onChange={(event) => setSearch(event.target.value)} />
      </Field>
      <div className="max-h-72 overflow-y-auto pr-1">
        {options.length === 0 ? (
          <p className="text-sm text-fg-muted">{copy.noPicture}</p>
        ) : (
          <ChoiceGroup
            label={label}
            columns={2}
            value={value}
            disabled={ctx.locked}
            options={options}
            onChange={(assetId) => onChange(assetId)}
          />
        )}
      </div>
    </Group>
  );
}

function ProductGridForm({ ctx, section }: { readonly ctx: FormContext; readonly section: Typed<"ProductGrid"> }) {
  const { copy } = useFormText();
  const props = section.props;
  return (
    <div className="flex flex-col gap-5">
      <TextField
        ctx={ctx}
        sectionId={section.id}
        field="title"
        range={LIMITS.sectionTitle}
        value={props.title}
        commit={(text) => saveProps(ctx, section, "ProductGrid", { ...props, title: text })}
      />
      <Group label={copy.columns}>
        <ChoiceGroup
          label={copy.columns}
          columns={3}
          value={props.columns}
          disabled={ctx.locked}
          options={COLUMN_CHOICES.map((count) => ({
            value: count,
            // The group is named "Columns", so only the number is shown.
            label: (
              <span>
                {count}
                <span className="sr-only">{copy.columnWord}</span>
              </span>
            ),
          }))}
          onChange={(columns) => saveProps(ctx, section, "ProductGrid", { ...props, columns })}
        />
      </Group>
      <Group label={copy.productsToShow}>
        <ChoiceGroup
          label={copy.productsToShow}
          columns={2}
          value={props.filter}
          disabled={ctx.locked}
          options={[
            { value: "all", label: copy.allProducts },
            { value: "featured", label: copy.featuredOnly },
          ]}
          onChange={(filter) => saveProps(ctx, section, "ProductGrid", { ...props, filter })}
        />
      </Group>
      <ToggleField
        label={copy.showPrices}
        checked={props.showPrice}
        disabled={ctx.locked}
        onChange={(checked) => saveProps(ctx, section, "ProductGrid", { ...props, showPrice: checked })}
      />
      <FeaturedPicker ctx={ctx} section={section} />
    </div>
  );
}

// Featured products: the order matters, the first shows first. Products without a price are marked, and ids that
// no longer exist in the catalogue are listed so they can be removed.
function FeaturedPicker({ ctx, section }: { readonly ctx: FormContext; readonly section: Typed<"ProductGrid"> }) {
  const { language, copy } = useFormText();
  const props = section.props;
  const ids = props.featuredProductIds;
  const byId = new Map(ctx.products.map((product) => [product.id, product]));
  const full = ids.length >= MAX_FEATURED_PRODUCTS;

  function save(next: readonly string[]) {
    return saveProps(ctx, section, "ProductGrid", { ...props, featuredProductIds: [...next] });
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= ids.length) return;
    const next = [...ids];
    const [item] = next.splice(index, 1);
    if (item === undefined) return;
    next.splice(target, 0, item);
    save(next);
  }

  return (
    <fieldset className="flex flex-col gap-3" disabled={ctx.locked}>
      <legend className="mb-2 text-sm font-medium text-fg">{copy.featuredProducts}</legend>
      <p className="text-sm text-fg-muted">{copy.featuredHint(MAX_FEATURED_PRODUCTS)}</p>
      {ids.length > 0 ? (
        <ol className="flex flex-col gap-2">
          {ids.map((id, index) => {
            const product = byId.get(id);
            const missing = product === undefined;
            const unpriced = product !== undefined && product.price === 0;
            const name = missing ? copy.productWord : product.title;
            return (
              <li key={id} className="flex items-center gap-2 rounded-control border border-border p-2 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-medium text-fg">{missing ? copy.missingProduct : product.title}</span>
                  {missing ? <span className="text-xs text-danger-text">{copy.removeToSave}</span> : null}
                  {unpriced ? <span className="text-xs text-warning-text">{copy.noPriceYet}</span> : null}
                </span>
                <IconButton label={copy.moveUp(name)} icon={<ArrowUpIcon className="size-4" />} disabled={index === 0} onClick={() => move(index, -1)} />
                <IconButton
                  label={copy.moveDown(name)}
                  icon={<ArrowDownIcon className="size-4" />}
                  disabled={index === ids.length - 1}
                  onClick={() => move(index, 1)}
                />
                <IconButton label={copy.removeNamed(name)} icon={<TrashIcon className="size-4" />} onClick={() => save(ids.filter((item) => item !== id))} />
              </li>
            );
          })}
        </ol>
      ) : null}
      <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
        {ctx.products.map((product) => {
          const chosen = ids.includes(product.id);
          const blocked = !chosen && full;
          return (
            <li key={product.id}>
              <label className={`flex min-h-11 items-center gap-3 rounded-control px-2 text-sm ${blocked ? "text-fg-subtle" : "text-fg"}`}>
                <input
                  type="checkbox"
                  className="size-4 accent-ink"
                  checked={chosen}
                  disabled={blocked || ctx.locked}
                  onChange={(event) => save(event.target.checked ? [...ids, product.id] : ids.filter((item) => item !== product.id))}
                />
                <span className="min-w-0 flex-1 break-words">{product.title}</span>
                {product.price === 0 ? (
                  <span className="text-xs text-warning-text">{copy.noPrice}</span>
                ) : (
                  <Money amount={product.price} currency={ctx.currency} locale={LOCALES[language]} className="text-fg-muted" />
                )}
              </label>
              {blocked ? <span className="sr-only">{copy.atMostFeatured(MAX_FEATURED_PRODUCTS)}</span> : null}
            </li>
          );
        })}
      </ul>
      {ctx.products.length === 0 ? <p className="text-sm text-fg-muted">{copy.noProducts}</p> : null}
    </fieldset>
  );
}

function TrustForm({ ctx, section }: { readonly ctx: FormContext; readonly section: Typed<"TrustBadges"> }) {
  const { copy } = useFormText();
  const badges = section.props.badges;
  const { min, max } = TRUST_BADGES_RANGE;
  const removeBlocked = badges.length <= min ? copy.keepBadges(min) : null;
  const addBlocked = badges.length >= max ? copy.maxBadges(max) : null;

  function save(next: readonly TrustBadge[]) {
    return saveProps(ctx, section, "TrustBadges", { badges: [...next] });
  }

  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-col gap-3">
        {badges.map((badge, index) => (
          <li key={index} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-card border border-border p-3">
            <div className="flex min-w-0 flex-col gap-3">
              <Field label={copy.badgeIcon(index + 1)}>
                <Select
                  value={badge.icon}
                  disabled={ctx.locked}
                  onChange={(event) =>
                    save(badges.map((item, position) => (position === index ? { ...item, icon: event.target.value as TrustBadge["icon"] } : item)))
                  }
                >
                  {TRUST_ICONS.map((icon) => (
                    <option key={icon} value={icon}>
                      {copy.trustIcons[icon]}
                    </option>
                  ))}
                </Select>
              </Field>
              <TextField
                ctx={ctx}
                sectionId={section.id}
                field={`badges.${index}.text`}
                range={LIMITS.trustText}
                value={badge.text}
                commit={(text) => save(badges.map((item, position) => (position === index ? { ...item, text } : item)))}
              />
            </div>
            <IconButton
              label={copy.removeBadge(index + 1)}
              icon={<TrashIcon className="size-4" />}
              disabled={removeBlocked !== null || ctx.locked}
              title={removeBlocked ?? undefined}
              onClick={() => {
                ctx.removeItemDrafts(`${section.id}.badges`, index);
                save(badges.filter((_, position) => position !== index));
              }}
            />
          </li>
        ))}
      </ol>
      <div>
        <Button
          variant="secondary"
          size="sm"
          disabled={addBlocked !== null || ctx.locked}
          title={addBlocked ?? undefined}
          onClick={() => {
            if (addBlocked !== null) return;
            const used = new Set(badges.map((badge) => badge.icon));
            const icon = TRUST_ICONS.find((item) => !used.has(item)) ?? TRUST_ICONS[0];
            save([...badges, { icon, text: "New badge" }]);
          }}
        >
          <PlusIcon className="size-4" aria-hidden="true" />
          {copy.addBadge}
        </Button>
        {addBlocked !== null ? <p className="mt-2 text-sm text-fg-muted">{addBlocked}</p> : null}
        {removeBlocked !== null ? <p className="mt-2 text-sm text-fg-muted">{removeBlocked}</p> : null}
      </div>
    </div>
  );
}
