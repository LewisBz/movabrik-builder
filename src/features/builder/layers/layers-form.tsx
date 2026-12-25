"use client";

import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  Button,
  ChevronDownIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  IconButton,
  PlusIcon,
  TrashIcon,
} from "@/components/ui";
import {
  ALIGNMENTS,
  FILL_COLORS,
  GROUND_COLORS,
  LIMITS,
  MAX_LAYERS,
  SHAPE_FORMS,
  TEXT_COLORS,
  TEXT_SIZES,
  TEXT_STYLES,
  type CompositionProps,
  type Layer,
  type Section,
} from "@/contract";
import { layoutComposition } from "@/features/blocks/composition/layout";
import { NEW_LAYERS } from "@/features/blocks/composition/new-layer";
import { isShownOnPhone, sizeOnPhone, sizesOnPhone } from "@/features/blocks/composition/phone-order";
import { isText } from "@/features/blocks/composition/text-rows";
import { themeToStyle } from "@/features/theme/theme-style";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { ChoiceGroup } from "../choice-group";
import { Group, ImagePicker, TextField, type FormContext } from "../section-form";
import { layerName } from "./layer-names";
import type { LayerTools } from "./layer-tools";
import { LAYERS_COPY } from "./layers-copy";
import { growOnPhone, phonePlace, phoneSizeText, setShownOnPhone, stepOnPhone } from "./phone-steps";

// The same layers as on the preview, for what a drag cannot say: the words, the look, the order and what is hidden. The
// list and the settings of one layer take turns, like the list of sections and its forms.
export function LayersForm({ ctx, section, tools: shared }: { readonly ctx: FormContext; readonly section: Extract<Section, { type: "Composition" }>; readonly tools: LayerTools }) {
  const layer = section.props.layers.find(({ id }) => id === shared.layerId);
  const list = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  // Only a choice made here takes the focus along. A choice on the preview keeps it there, for the arrow keys.
  const focusNext = useRef<{ readonly settings: true } | { readonly row: string | null } | null>(null);

  useEffect(() => {
    const wanted = focusNext.current;
    if (wanted === null) return;
    focusNext.current = null;
    if ("settings" in wanted) heading.current?.focus();
    else list.current?.querySelector<HTMLElement>(wanted.row === null ? "[data-open-layer]" : `[data-open-layer="${wanted.row}"]`)?.focus();
  });

  // The button that was pressed is gone afterwards, so the focus goes to what took its place.
  const tools: LayerTools = {
    ...shared,
    add: (what) => {
      focusNext.current = { settings: true };
      shared.add(what);
    },
    duplicate: (id) => {
      focusNext.current = { settings: true };
      shared.duplicate(id);
    },
    remove: (id) => {
      focusNext.current = { row: null };
      shared.remove(id);
    },
  };

  if (layer === undefined) {
    return (
      <div ref={list} className="flex flex-col gap-6">
        <LayerList
          section={section}
          tools={tools}
          onOpen={(id) => {
            focusNext.current = { settings: true };
            tools.select(id);
          }}
        />
        <AddLayer tools={tools} full={section.props.layers.length >= MAX_LAYERS} />
        <BlockGround section={section} tools={tools} />
      </div>
    );
  }
  return (
    <LayerSettings
      key={layer.id}
      ctx={ctx}
      sectionId={section.id}
      layer={layer}
      tools={tools}
      heading={heading}
      onBack={() => {
        focusNext.current = { row: layer.id };
        tools.select(null);
      }}
    />
  );
}

function LayerList({ section, tools, onOpen }: { readonly section: Extract<Section, { type: "Composition" }>; readonly tools: LayerTools; readonly onOpen: (id: string) => void }) {
  const copy = useCopy(LAYERS_COPY);
  const language = useLanguage();
  const onPhone = tools.screen === "phone";
  // The first layer of the store is at the back, and people expect the one in front first. On phones none is in front:
  // they go from top to bottom, and the ones that phones leave out are at the end.
  const layers = onPhone ? inPhoneOrder(section.props) : [...section.props.layers].reverse();
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-fg-muted">{onPhone ? copy.phoneHint : copy.layersHint}</p>
      <ul aria-label={copy.layers} className="flex flex-col gap-2">
        {layers.map((layer) => {
          const name = layerName(layer, language);
          const hidden = onPhone ? !isShownOnPhone(section.props, layer.id) : layer.hidden === true;
          return (
            <li key={layer.id} className="flex items-center gap-1 rounded-card border border-border bg-surface p-1 hover:border-border-strong">
              <button
                type="button"
                data-open-layer={layer.id}
                onClick={() => onOpen(layer.id)}
                className="flex min-h-11 min-w-0 flex-1 flex-col items-start justify-center rounded-control px-2 py-1 text-left"
              >
                <span className={`line-clamp-2 w-full text-sm break-words ${hidden ? "text-fg-muted" : "text-fg"}`}>{name}</span>
                {hidden ? <span className="text-xs text-fg-muted">{onPhone ? copy.hiddenOnPhones : copy.hiddenLayer}</span> : null}
              </button>
              <IconButton
                label={onPhone ? (hidden ? copy.showOnPhones(name) : copy.hideOnPhones(name)) : hidden ? copy.show(name) : copy.hide(name)}
                icon={hidden ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
                disabled={tools.locked}
                onClick={() => (onPhone ? setShownOnPhone(tools, layer.id, hidden) : tools.run({ op: "setHidden", id: layer.id, hidden: !hidden }))}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function AddLayer({ tools, full }: { readonly tools: LayerTools; readonly full: boolean }) {
  const copy = useCopy(LAYERS_COPY);
  return (
    <Group label={copy.add}>
      <div role="group" aria-label={copy.add} className="grid grid-cols-[repeat(auto-fit,minmax(6.25rem,1fr))] gap-2">
        {NEW_LAYERS.map((what) => (
          <Button key={what} variant="secondary" size="sm" className="px-2" disabled={full || tools.locked} onClick={() => tools.add(what)}>
            <PlusIcon className="size-4" aria-hidden="true" />
            {copy.kinds[what]}
          </Button>
        ))}
      </div>
      {full ? <p className="text-sm text-fg-muted">{copy.full(MAX_LAYERS)}</p> : null}
    </Group>
  );
}

function BlockGround({ section, tools }: { readonly section: Extract<Section, { type: "Composition" }>; readonly tools: LayerTools }) {
  const copy = useCopy(LAYERS_COPY);
  return (
    <Group label={copy.background}>
      <ChoiceGroup
        label={copy.background}
        columns={3}
        value={section.props.background}
        disabled={tools.locked}
        options={GROUND_COLORS.map((value) => ({ value, label: copy.colours[value], sample: <Swatch tools={tools} colour={`var(--store-${value})`} /> }))}
        onChange={(background) => tools.run({ op: "setBlock", background })}
      />
    </Group>
  );
}

function LayerSettings({
  ctx,
  sectionId,
  layer,
  tools,
  heading,
  onBack,
}: {
  readonly ctx: FormContext;
  readonly sectionId: string;
  readonly layer: Layer;
  readonly tools: LayerTools;
  readonly heading: RefObject<HTMLHeadingElement | null>;
  readonly onBack: () => void;
}) {
  const copy = useCopy(LAYERS_COPY);
  const language = useLanguage();
  const { id } = layer;
  const onPhone = tools.screen === "phone";
  const setStyle = (style: object) => tools.run({ op: "setLayerStyle", id, ...style });
  return (
    <div data-layer-settings className="flex flex-col gap-5">
      <div>
        <Button variant="ghost" size="sm" className="-ml-2" onClick={onBack}>
          <ChevronDownIcon className="size-4 rotate-90" aria-hidden="true" />
          {copy.back}
        </Button>
        <h3 ref={heading} tabIndex={-1} className="mt-1 line-clamp-2 text-sm font-semibold break-words text-fg">
          {layerName(layer, language)}
        </h3>
      </div>

      {isText(layer) ? (
        <TextField
          ctx={ctx}
          sectionId={sectionId}
          field={`layers.${id}.text`}
          range={layer.kind === "text" ? LIMITS.layerText : layer.kind === "button" ? LIMITS.ctaText : LIMITS.trustText}
          value={layer.text}
          multiline={layer.kind === "text"}
          commit={(text) => tools.run({ op: "setLayerText", id, text })}
        />
      ) : null}

      {onPhone ? (
        <>
          <PhoneControls layer={layer} tools={tools} />
          <p className="text-sm text-fg-muted">{copy.everyScreen}</p>
        </>
      ) : null}

      {isText(layer) ? (
        <>
          {onPhone ? null : (
            <Stepper
              label={copy.size}
              value={copy.sizeStep(layer.size + 1, TEXT_SIZES.max + 1)}
              less={{ label: copy.smaller, disabled: tools.locked || layer.size <= TEXT_SIZES.min, run: () => setStyle({ size: layer.size - 1 }) }}
              more={{ label: copy.larger, disabled: tools.locked || layer.size >= TEXT_SIZES.max, run: () => setStyle({ size: layer.size + 1 }) }}
            />
          )}
          {layer.kind === "text" ? (
            <Group label={copy.style}>
              <ChoiceGroup
                label={copy.style}
                columns={2}
                value={layer.style}
                disabled={tools.locked}
                options={TEXT_STYLES.map((value) => ({ value, label: copy.kinds[value === "heading" ? "title" : "text"] }))}
                onChange={(style) => setStyle({ style })}
              />
            </Group>
          ) : null}
        </>
      ) : null}

      {layer.kind === "text" ? (
        <Group label={copy.colour}>
          <ChoiceGroup
            label={copy.colour}
            columns={3}
            value={layer.color}
            disabled={tools.locked}
            options={TEXT_COLORS.map((value) => ({ value, label: copy.colours[value], sample: <Swatch tools={tools} colour={TEXT_SWATCH[value]} /> }))}
            onChange={(color) => setStyle({ color })}
          />
        </Group>
      ) : null}
      {layer.kind === "button" || layer.kind === "badge" || layer.kind === "shape" ? (
        <Group label={copy.colour}>
          <ChoiceGroup
            label={copy.colour}
            columns={2}
            value={layer.color}
            disabled={tools.locked}
            options={FILL_COLORS.map((value) => ({ value, label: copy.colours[value], sample: <Swatch tools={tools} colour={`var(--store-${value})`} /> }))}
            onChange={(color) => setStyle({ color })}
          />
        </Group>
      ) : null}
      {layer.kind === "shape" ? (
        <Group label={copy.form}>
          <ChoiceGroup
            label={copy.form}
            columns={2}
            value={layer.form}
            disabled={tools.locked}
            options={SHAPE_FORMS.map((value) => ({ value, label: copy.forms[value] }))}
            onChange={(form) => setStyle({ form })}
          />
        </Group>
      ) : null}
      {isText(layer) ? (
        <Group label={copy.align}>
          <ChoiceGroup
            label={copy.align}
            columns={3}
            value={layer.align}
            disabled={tools.locked}
            options={ALIGNMENTS.map((value) => ({ value, label: copy.aligns[value] }))}
            onChange={(align) => setStyle({ align })}
          />
        </Group>
      ) : null}

      {onPhone ? null : (
        <>
          <PlaceControls layer={layer} tools={tools} />
          <Group label={copy.order}>
            <div role="group" aria-label={copy.order} className="grid grid-cols-2 gap-2">
              <Button variant="secondary" size="sm" className="px-2" disabled={tools.locked} onClick={() => tools.run({ op: "restackLayer", id, to: "forward" })}>
                {copy.forward}
              </Button>
              <Button variant="secondary" size="sm" className="px-2" disabled={tools.locked} onClick={() => tools.run({ op: "restackLayer", id, to: "backward" })}>
                {copy.backward}
              </Button>
            </div>
          </Group>
          {layer.phone === undefined ? null : <p className="text-sm text-fg-muted">{copy.ownPhone}</p>}
        </>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" size="sm" disabled={tools.locked} onClick={() => tools.duplicate(id)}>
          <CopyIcon className="size-4" aria-hidden="true" />
          {copy.duplicate}
        </Button>
        <Button variant="secondary" size="sm" disabled={tools.locked} onClick={() => tools.remove(id)}>
          <TrashIcon className="size-4" aria-hidden="true" />
          {onPhone ? copy.removeEverywhere : copy.remove}
        </Button>
      </div>

      {layer.kind === "image" ? (
        <ImagePicker ctx={ctx} label={copy.picture} value={layer.assetId} onChange={(assetId) => tools.run({ op: "setLayerImage", id, assetId })} />
      ) : null}
    </div>
  );
}

interface Step {
  readonly label: string;
  readonly disabled: boolean;
  readonly run: () => void;
}

// A value that goes up and down one step at a time.
function Stepper({ label, value, less, more }: { readonly label: string; readonly value: string; readonly less: Step; readonly more: Step }) {
  const button = (step: Step) => (
    <Button variant="secondary" size="sm" disabled={step.disabled} onClick={step.run}>
      {step.label}
    </Button>
  );
  return (
    <Group label={label}>
      <div role="group" aria-label={label} className="flex items-center gap-2">
        {button(less)}
        <p className="min-w-16 text-center text-sm text-fg-muted">{value}</p>
        {button(more)}
      </div>
    </Group>
  );
}

// What phones do on their own. Nothing here moves a layer on another screen.
function PhoneControls({ layer, tools }: { readonly layer: Layer; readonly tools: LayerTools }) {
  const copy = useCopy(LAYERS_COPY);
  const language = useLanguage();
  const { id } = layer;
  const { place, total } = phonePlace(tools.props, id);
  const shown = place > 0;
  const size = sizeOnPhone(layer);
  const { min, max } = sizesOnPhone(layer);
  const words = isText(layer) ? { label: copy.size, less: copy.smaller, more: copy.larger } : { label: copy.heightLabel, less: copy.shorter, more: copy.taller };
  return (
    <div role="group" aria-label={copy.onPhones} data-phone-controls className="flex flex-col gap-4 rounded-card border border-border bg-surface-sunken p-3">
      <p className="text-sm font-semibold text-fg" aria-hidden="true">
        {copy.onPhones}
      </p>
      {shown ? (
        <>
          <Stepper
            label={copy.order}
            value={copy.placeOf(place, total)}
            less={{ label: copy.up, disabled: tools.locked || place === 1, run: () => stepOnPhone(tools, id, -1) }}
            more={{ label: copy.down, disabled: tools.locked || place === total, run: () => stepOnPhone(tools, id, 1) }}
          />
          <Stepper
            label={words.label}
            value={phoneSizeText(layer, language)}
            less={{ label: words.less, disabled: tools.locked || size <= min, run: () => growOnPhone(tools, id, -1) }}
            more={{ label: words.more, disabled: tools.locked || size >= max, run: () => growOnPhone(tools, id, 1) }}
          />
        </>
      ) : (
        <p className="text-sm text-fg-muted">{copy.hiddenOnPhones}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" disabled={tools.locked} onClick={() => setShownOnPhone(tools, id, !shown)}>
          {shown ? <EyeOffIcon className="size-4" aria-hidden="true" /> : <EyeIcon className="size-4" aria-hidden="true" />}
          {shown ? copy.hideHere : copy.showHere}
        </Button>
        {layer.phone === undefined ? null : (
          <Button variant="ghost" size="sm" disabled={tools.locked} onClick={() => tools.run({ op: "setPhone", id, phone: {} })}>
            {copy.automatic}
          </Button>
        )}
      </div>
    </div>
  );
}

function inPhoneOrder(props: CompositionProps): readonly Layer[] {
  const shown = layoutComposition(props).layers.flatMap(({ layer, phone }) => (phone === null ? [] : [layer]));
  return [...shown, ...props.layers.filter((layer) => !shown.includes(layer))];
}

// Every move that a drag can make, one step at a time, for a person who cannot drag.
function PlaceControls({ layer, tools }: { readonly layer: Layer; readonly tools: LayerTools }) {
  const copy = useCopy(LAYERS_COPY);
  const { id } = layer;
  const step = (x: number, y: number) => () => tools.move(id, (at) => ({ col: at.col + x, row: at.row + y }));
  const grow = (w: number, h: number) => () => tools.resize(id, (at) => ({ ...at, w: Math.max(1, at.w + w), h: Math.max(1, at.h + h) }));
  const small = (label: string, onClick: () => void) => (
    <Button variant="secondary" size="sm" className="px-2" disabled={tools.locked} onClick={onClick}>
      {label}
    </Button>
  );
  const arrow = (label: string, icon: ReactNode, onClick: () => void) => (
    <IconButton variant="secondary" size="sm" label={label} title={label} icon={icon} disabled={tools.locked} onClick={onClick} />
  );
  return (
    <Group label={copy.place}>
      <div role="group" aria-label={copy.place} className="flex flex-col gap-2">
        <div className="flex gap-2">
          {arrow(copy.left, <ArrowUpIcon className="size-4 -rotate-90" />, step(-1, 0))}
          {arrow(copy.right, <ArrowUpIcon className="size-4 rotate-90" />, step(1, 0))}
          {arrow(copy.up, <ArrowUpIcon className="size-4" />, step(0, -1))}
          {arrow(copy.down, <ArrowDownIcon className="size-4" />, step(0, 1))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {small(copy.narrower, grow(-1, 0))}
          {small(copy.wider, grow(1, 0))}
          {/* The height of a text comes from its words. */}
          {isText(layer) ? null : small(copy.shorter, grow(0, -1))}
          {isText(layer) ? null : small(copy.taller, grow(0, 1))}
        </div>
      </div>
    </Group>
  );
}

const TEXT_SWATCH = { text: "var(--store-text)", muted: "var(--store-text-muted)", accent: "var(--store-primary-text)" } as const;

// A role of the palette, drawn with the colour that the store gives it.
function Swatch({ tools, colour }: { readonly tools: LayerTools; readonly colour: string }) {
  return <span aria-hidden="true" className="h-5 w-full rounded-control border border-border-strong" style={{ ...themeToStyle(tools.theme), backgroundColor: colour }} />;
}
