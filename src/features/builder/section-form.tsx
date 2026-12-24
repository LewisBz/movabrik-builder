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
  type AssetId,
  LIMITS,
  MAX_FEATURED_PRODUCTS,
  MAX_NAV_LINKS,
  NICHES,
  TRUST_BADGES_RANGE,
  TRUST_ICONS,
  type Currency,
  type Product,
  type Section,
  type SectionType,
  type StoreSnapshot,
  type TrustBadge,
} from "@/contract";
import type { PropsOf } from "@/features/blocks/block-context";
import { ChoiceGroup } from "./choice-group";
import { checkText, fieldKey, type InvalidDraft } from "./field-rules";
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

const TRUST_LABEL: Record<(typeof TRUST_ICONS)[number], string> = {
  "cash-on-delivery": "Cash on delivery",
  shipping: "Shipping",
  returns: "Returns",
  support: "Support",
  secure: "Secure payment",
  quality: "Quality",
};

const NICHE_LABEL: Record<(typeof NICHES)[number], string> = {
  perfume: "Perfume",
  fashion: "Fashion",
  home: "Home",
  tech: "Tech",
  neutral: "Neutral",
};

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
  label,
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
  readonly label: string;
  readonly range: { readonly min: number; readonly max: number };
  readonly value: string;
  readonly multiline?: boolean;
  readonly hint?: ReactNode;
  readonly softLimit?: boolean;
  readonly commit: (text: string) => EditResult;
}) {
  const key = fieldKey(sectionId, field);
  const draft = ctx.drafts[key];
  const [text, setText] = useState(value);
  // A wrong text is shown from its draft. Otherwise the typed text, spaces included, is kept only while it
  // still stands for the stored value, so undo, discard and recovery show up at once.
  const shown = draft?.text ?? (text.trim() === value ? text : value);

  function change(next: string) {
    setText(next);
    const checked = checkText(range, next);
    if (!checked.ok) {
      ctx.setDraft({ key, sectionId, field, label, text: next, message: checked.message });
      return;
    }
    ctx.clearDraft(key);
    if (checked.value === value) return;
    const result = commit(checked.value);
    if (!result.ok) ctx.setDraft({ key, sectionId, field, label, text: next, message: result.reason });
  }

  const common = {
    value: shown,
    disabled: ctx.locked,
    onChange: (event: { target: { value: string } }) => change(event.target.value),
  };

  return (
    <Field label={label} counter maxLength={range.max} softLimit={softLimit} error={draft?.message} hint={hint}>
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
  const props = section.props;
  return (
    <div className="flex flex-col gap-5">
      <TextField
        ctx={ctx}
        sectionId={section.id}
        field="storeName"
        label="Store name"
        range={LIMITS.storeName}
        value={props.storeName}
        hint="Shown at the start of the Navbar."
        commit={(text) => saveProps(ctx, section, "Navbar", { ...props, storeName: text })}
      />
      <ToggleField
        label="Show the cart"
        checked={props.showCart}
        disabled={ctx.locked}
        onChange={(checked) => saveProps(ctx, section, "Navbar", { ...props, showCart: checked })}
      />
      <LinksEditor ctx={ctx} section={section} links={props.links} onSave={(links) => saveProps(ctx, section, "Navbar", { ...props, links })} />
    </div>
  );
}

function FooterForm({ ctx, section }: { readonly ctx: FormContext; readonly section: Typed<"Footer"> }) {
  const props = section.props;
  return (
    <div className="flex flex-col gap-5">
      <TextField
        ctx={ctx}
        sectionId={section.id}
        field="text"
        label="Closing text"
        range={LIMITS.footerText}
        value={props.text}
        multiline
        commit={(text) => saveProps(ctx, section, "Footer", { ...props, text })}
      />
      <TextField
        ctx={ctx}
        sectionId={section.id}
        field="contact"
        label="Contact"
        range={LIMITS.contact}
        value={props.contact}
        hint="For example a WhatsApp invitation."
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
  const targets = linkTargets(ctx.snapshot);
  const full = links.length >= MAX_NAV_LINKS;
  const addBlocked = full ? `At most ${MAX_NAV_LINKS} links.` : targets.length === 0 ? "No blocks to link to." : null;

  function addLink() {
    if (addBlocked !== null) return;
    const used = new Set(links.map((link) => link.targetSectionId));
    const target = targets.find((item) => !used.has(item.id)) ?? targets[0];
    if (target === undefined) return;
    onSave([...links, { label: target.label.slice(0, LIMITS.linkLabel.max), targetSectionId: target.id }]);
  }

  return (
    <fieldset className="flex flex-col gap-3" disabled={ctx.locked}>
      <legend className="mb-2 text-sm font-medium text-fg">Links</legend>
      {links.length === 0 ? <p className="text-sm text-fg-muted">No links yet. Add one to point visitors to a block.</p> : null}
      <ol className="flex flex-col gap-3">
        {links.map((link, index) => (
          <li key={index} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-card border border-border p-3">
            <div className="flex min-w-0 flex-col gap-3">
              <TextField
                ctx={ctx}
                sectionId={section.id}
                field={`links.${index}.label`}
                label={`Link ${index + 1} text`}
                range={LIMITS.linkLabel}
                value={link.label}
                commit={(text) => onSave(links.map((item, position) => (position === index ? { ...item, label: text } : item)))}
              />
              <Field label={`Link ${index + 1} goes to`}>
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
              label={`Remove link ${index + 1}`}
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
          Add link
        </Button>
        {addBlocked !== null ? <p className="mt-2 text-sm text-fg-muted">{addBlocked}</p> : null}
      </div>
    </fieldset>
  );
}

function HeroForm({ ctx, section }: { readonly ctx: FormContext; readonly section: Typed<"HeroBanner"> }) {
  const props = section.props;
  return (
    <div className="flex flex-col gap-5">
      <TextField
        ctx={ctx}
        sectionId={section.id}
        field="headline"
        label="Headline"
        range={LIMITS.headline}
        value={props.headline}
        commit={(text) => saveProps(ctx, section, "HeroBanner", { ...props, headline: text })}
      />
      <TextField
        ctx={ctx}
        sectionId={section.id}
        field="subheadline"
        label="Subheadline"
        range={LIMITS.subheadline}
        value={props.subheadline}
        multiline
        commit={(text) => saveProps(ctx, section, "HeroBanner", { ...props, subheadline: text })}
      />
      <TextField
        ctx={ctx}
        sectionId={section.id}
        field="ctaText"
        label="Button text"
        range={LIMITS.ctaText}
        value={props.ctaText}
        commit={(text) => saveProps(ctx, section, "HeroBanner", { ...props, ctaText: text })}
      />
      <ImagePicker
        ctx={ctx}
        label="Picture"
        value={props.assetId}
        onChange={(assetId) => saveProps(ctx, section, "HeroBanner", { ...props, assetId })}
      />
      <Group label="Text alignment">
        <ChoiceGroup
          label="Text alignment"
          columns={2}
          value={props.alignment}
          disabled={ctx.locked}
          options={[
            { value: "left", label: "Left" },
            { value: "center", label: "Centre" },
          ]}
          onChange={(alignment) => saveProps(ctx, section, "HeroBanner", { ...props, alignment })}
        />
      </Group>
    </div>
  );
}

// The approved pictures by niche. Only ids from the manifest can be chosen: there is no address field.
export function ImagePicker({
  ctx,
  label,
  value,
  onChange,
}: {
  readonly ctx: FormContext;
  readonly label: string;
  readonly value: AssetId;
  readonly onChange: (assetId: AssetId) => EditResult;
}) {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const matches = ASSET_MANIFEST.filter((asset) => {
    if (query === "") return true;
    return asset.alt.toLowerCase().includes(query) || asset.assetId.includes(query) || NICHE_LABEL[asset.niches[0]].toLowerCase().includes(query);
  });
  const options = matches.map((asset) => ({
    value: asset.assetId,
    label: <span className="text-xs">{NICHE_LABEL[asset.niches[0]]}</span>,
    sample: (
      <span className="flex w-full flex-col gap-1">
        {/* Decorative: the description beside it is the name of the option. */}
        <AssetImage assetId={asset.assetId} sizes="160px" decorative aspectRatio="4 / 3" className="w-full rounded-control" />
        <span className="line-clamp-2 text-xs text-fg-muted">{asset.alt}</span>
      </span>
    ),
  }));

  return (
    <Group label={label}>
      <Field label="Search pictures">
        <Input type="search" value={search} placeholder="Search by description or niche" onChange={(event) => setSearch(event.target.value)} />
      </Field>
      <div className="max-h-72 overflow-y-auto pr-1">
        {options.length === 0 ? (
          <p className="text-sm text-fg-muted">No picture matches that search.</p>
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
  const props = section.props;
  return (
    <div className="flex flex-col gap-5">
      <TextField
        ctx={ctx}
        sectionId={section.id}
        field="title"
        label="Title"
        range={LIMITS.sectionTitle}
        value={props.title}
        commit={(text) => saveProps(ctx, section, "ProductGrid", { ...props, title: text })}
      />
      <Group label="Columns">
        <ChoiceGroup
          label="Columns"
          columns={3}
          value={props.columns}
          disabled={ctx.locked}
          options={COLUMN_CHOICES.map((count) => ({
            value: count,
            // The group is named "Columns", so only the number is shown.
            label: (
              <span>
                {count}
                <span className="sr-only"> columns</span>
              </span>
            ),
          }))}
          onChange={(columns) => saveProps(ctx, section, "ProductGrid", { ...props, columns })}
        />
      </Group>
      <Group label="Products to show">
        <ChoiceGroup
          label="Products to show"
          columns={2}
          value={props.filter}
          disabled={ctx.locked}
          options={[
            { value: "all", label: "All products" },
            { value: "featured", label: "Featured only" },
          ]}
          onChange={(filter) => saveProps(ctx, section, "ProductGrid", { ...props, filter })}
        />
      </Group>
      <ToggleField
        label="Show prices"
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
      <legend className="mb-2 text-sm font-medium text-fg">Featured products</legend>
      <p className="text-sm text-fg-muted">
        Up to {MAX_FEATURED_PRODUCTS}. Used when only featured products are shown, in this order.
      </p>
      {ids.length > 0 ? (
        <ol className="flex flex-col gap-2">
          {ids.map((id, index) => {
            const product = byId.get(id);
            const missing = product === undefined;
            const unpriced = product !== undefined && product.price === 0;
            return (
              <li key={id} className="flex items-center gap-2 rounded-control border border-border p-2 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-fg">{missing ? "No longer in the catalogue" : product.title}</span>
                  {missing ? <span className="text-xs text-danger-text">Remove it to save this block.</span> : null}
                  {unpriced ? <span className="text-xs text-warning-text">No price yet. Visitors will not see it.</span> : null}
                </span>
                <IconButton label={`Move ${missing ? "product" : product.title} up`} icon={<ArrowUpIcon className="size-4" />} disabled={index === 0} onClick={() => move(index, -1)} />
                <IconButton
                  label={`Move ${missing ? "product" : product.title} down`}
                  icon={<ArrowDownIcon className="size-4" />}
                  disabled={index === ids.length - 1}
                  onClick={() => move(index, 1)}
                />
                <IconButton label={`Remove ${missing ? "product" : product.title}`} icon={<TrashIcon className="size-4" />} onClick={() => save(ids.filter((item) => item !== id))} />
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
                <span className="min-w-0 flex-1 truncate">{product.title}</span>
                {product.price === 0 ? <span className="text-xs text-warning-text">No price</span> : <Money amount={product.price} currency={ctx.currency} className="text-fg-muted" />}
              </label>
              {blocked ? <span className="sr-only">At most {MAX_FEATURED_PRODUCTS} featured products.</span> : null}
            </li>
          );
        })}
      </ul>
      {ctx.products.length === 0 ? <p className="text-sm text-fg-muted">No products yet. Import the supplier catalogue first.</p> : null}
    </fieldset>
  );
}

function TrustForm({ ctx, section }: { readonly ctx: FormContext; readonly section: Typed<"TrustBadges"> }) {
  const badges = section.props.badges;
  const { min, max } = TRUST_BADGES_RANGE;
  const removeBlocked = badges.length <= min ? `Keep at least ${min} badges.` : null;
  const addBlocked = badges.length >= max ? `At most ${max} badges.` : null;

  function save(next: readonly TrustBadge[]) {
    return saveProps(ctx, section, "TrustBadges", { badges: [...next] });
  }

  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-col gap-3">
        {badges.map((badge, index) => (
          <li key={index} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-card border border-border p-3">
            <div className="flex min-w-0 flex-col gap-3">
              <Field label={`Badge ${index + 1} icon`}>
                <Select
                  value={badge.icon}
                  disabled={ctx.locked}
                  onChange={(event) =>
                    save(badges.map((item, position) => (position === index ? { ...item, icon: event.target.value as TrustBadge["icon"] } : item)))
                  }
                >
                  {TRUST_ICONS.map((icon) => (
                    <option key={icon} value={icon}>
                      {TRUST_LABEL[icon]}
                    </option>
                  ))}
                </Select>
              </Field>
              <TextField
                ctx={ctx}
                sectionId={section.id}
                field={`badges.${index}.text`}
                label={`Badge ${index + 1} text`}
                range={LIMITS.trustText}
                value={badge.text}
                commit={(text) => save(badges.map((item, position) => (position === index ? { ...item, text } : item)))}
              />
            </div>
            <IconButton
              label={`Remove badge ${index + 1}`}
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
          Add badge
        </Button>
        {addBlocked !== null ? <p className="mt-2 text-sm text-fg-muted">{addBlocked}</p> : null}
        {removeBlocked !== null ? <p className="mt-2 text-sm text-fg-muted">{removeBlocked}</p> : null}
      </div>
    </div>
  );
}
