import type { EditFocus, EditProposal, Language, Layer, Section, StoreEdit, StoreSnapshot, Theme } from "@/contract";
import { isDarkRequest, normalisePrompt, oppositePalette } from "./generation";

// Understands a few requests by their words, without a model. It lets anyone try the assistant with no AI connected, and
// it answers in the same closed list of changes that a model has to use.

export interface SuggestionInput {
  readonly prompt: string;
  // The language of the screen, for the reply.
  readonly language: Language;
  readonly snapshot: StoreSnapshot;
  // What the owner has chosen on the preview, which is what "this" means.
  readonly focus?: EditFocus;
}

type Part = "title" | "lead" | "button" | "image";
type Design = Extract<Section, { type: "HeroBanner" | "Composition" }>;

const PARTS: Readonly<Record<Part, RegExp>> = {
  title: /\b(titulo|titular|title|headline)\b/,
  lead: /\b(subtitulo|descripcion|parrafo|subtitle|description|paragraph)\b/,
  button: /\b(boton|button)\b/,
  image: /\b(imagen|foto|fotografia|image|picture|photo)\b/,
};

const BIGGER = /\b(mas grandes?|agranda\w*|aument\w*|bigger|larger|enlarge)\b/;
const SMALLER = /\b(mas (pequen|chic)[oa]s?|achi[cq]\w*|reduc\w*|reduzca|smaller|shrink)\b/;
const PHONE = /\b(celular(es)?|telefonos?|movil(es)?|phones?|mobile)\b/;
const HIDE = /\b(ocult\w*|escond\w*|quita\w*|hide|remove)\b/;
const SHOW = /\b(muestr\w*|mostrar|show)\b/;
const LIGHT = /\b(clar[oa]s?|light|blanc[oa]s?|white)\b/;
const CENTER = /\b(centr\w*|center\w*)\b/;
const LEFT = /\b(izquierda|left)\b/;
const CORNERS = /\b(esquinas?|bordes?|corners?)\b/;
const ROUND = /\b(redond\w*|round\w*)\b/;
const SQUARE = /\b(cuadrad\w*|rect[oa]s?|square)\b/;
const PRICES = /\b(precios?|prices?)\b/;
const COLUMNS = /\b(2|3|4|dos|tres|cuatro|two|three|four) (columnas|columns)\b/;
const COUNT: Readonly<Record<string, 2 | 3 | 4>> = { "2": 2, dos: 2, two: 2, "3": 3, tres: 3, three: 3, "4": 4, cuatro: 4, four: 4 };
const QUOTED = /["“«]([^"”»]+)["”»]/;

const NAMES: Readonly<Record<Language, Readonly<Record<Part | "layer", string>>>> = {
  es: { title: "el título", lead: "el texto", button: "el botón", image: "la imagen", layer: "lo que elegiste" },
  en: { title: "the title", lead: "the text", button: "the button", image: "the picture", layer: "what you chose" },
};

const REPLIES = {
  es: {
    bigger: (name: string, phone: boolean) => `Agrandé ${name}${phone ? " en los celulares" : ""}.`,
    smaller: (name: string, phone: boolean) => `Achiqué ${name}${phone ? " en los celulares" : ""}.`,
    text: (name: string) => `Cambié las palabras de ${name}.`,
    hidden: (name: string) => `Oculté ${name} en los celulares. En las demás pantallas sigue igual.`,
    shown: (name: string) => `Volví a mostrar ${name} en los celulares.`,
    dark: "Puse colores oscuros.",
    light: "Puse colores claros.",
    already: "La tienda ya tiene esos colores.",
    align: "Cambié la posición de los textos.",
    corners: "Cambié las esquinas de toda la tienda.",
    columns: (count: number) => `Puse los productos en ${count} columnas.`,
    pricesShown: "Ahora se ven los precios.",
    pricesHidden: "Oculté los precios.",
    lost: "No entendí qué cambiar. Nombra la parte y el cambio, por ejemplo: haz el título más grande, pon colores oscuros u oculta la imagen en el celular.",
  },
  en: {
    bigger: (name: string, phone: boolean) => `I made ${name} bigger${phone ? " on phones" : ""}.`,
    smaller: (name: string, phone: boolean) => `I made ${name} smaller${phone ? " on phones" : ""}.`,
    text: (name: string) => `I changed the words of ${name}.`,
    hidden: (name: string) => `I hid ${name} on phones. Other screens stay the same.`,
    shown: (name: string) => `I showed ${name} on phones again.`,
    dark: "I chose dark colours.",
    light: "I chose light colours.",
    already: "The store already has those colours.",
    align: "I moved the texts.",
    corners: "I changed the corners of the whole store.",
    columns: (count: number) => `I put the products in ${count} columns.`,
    pricesShown: "Prices are visible now.",
    pricesHidden: "I hid the prices.",
    lost: "I did not understand what to change. Name the part and the change, for example: make the title bigger, use dark colours or hide the picture on phones.",
  },
} as const;

export function suggestEdits({ prompt, language, snapshot, focus }: SuggestionInput): EditProposal {
  const words = normalisePrompt(prompt);
  const copy = REPLIES[language];
  const edits: StoreEdit[] = [];
  const said: string[] = [];
  const answer = (reply: string, ...changes: StoreEdit[]) => {
    said.push(reply);
    edits.push(...changes);
  };

  const design = designOf(snapshot, focus);
  const part = (Object.keys(PARTS) as Part[]).find((name) => PARTS[name].test(words));
  const layer = design && layerOf(design, part, focus);
  const name = NAMES[language][part ?? "layer"];
  const quoted = QUOTED.exec(prompt)?.[1]?.trim();
  // A banner has no layers to change one by one until it becomes a design of layers.
  const onLayer = (...changes: StoreEdit[]): StoreEdit[] =>
    design?.type === "HeroBanner" ? [{ op: "customizeSection", section: design.id }, ...changes] : changes;

  if (design && layer) {
    const section = design.id;
    const by = BIGGER.test(words) ? 1 : SMALLER.test(words) ? -1 : 0;
    const phone = PHONE.test(words);
    if (quoted && part && part !== "image") answer(copy.text(name), wordsOf(design, part, layer, quoted));
    if (by !== 0) {
      const reply = by > 0 ? copy.bigger(name, phone) : copy.smaller(name, phone);
      answer(reply, ...onLayer({ op: "scaleLayer", section, layer, by, ...(phone ? { on: "phone" as const } : {}) }));
    }
    if (phone && (HIDE.test(words) || SHOW.test(words))) {
      const shown = !HIDE.test(words);
      answer(shown ? copy.shown(name) : copy.hidden(name), ...onLayer({ op: "showOnPhone", section, layer, shown }));
    }
  }

  const theme = themeOf(words, snapshot.theme);
  if (theme !== null) answer(copy[theme.reply], ...(theme.change === null ? [] : [{ op: "setTheme" as const, theme: theme.change }]));

  if (design && (CENTER.test(words) || LEFT.test(words))) answer(copy.align, ...aligned(design, CENTER.test(words) ? "center" : "left"));

  const grid = snapshot.sections.find((section) => section.type === "ProductGrid");
  if (grid) {
    const columns = COUNT[COLUMNS.exec(words)?.[1] ?? ""];
    if (columns) answer(copy.columns(columns), { op: "setProducts", section: grid.id, props: { columns } });
    if (PRICES.test(words) && (HIDE.test(words) || SHOW.test(words))) {
      const showPrice = !HIDE.test(words);
      answer(showPrice ? copy.pricesShown : copy.pricesHidden, { op: "setProducts", section: grid.id, props: { showPrice } });
    }
  }

  return { reply: said.length > 0 ? said.join(" ") : copy.lost, edits };
}

function designOf(snapshot: StoreSnapshot, focus: EditFocus | undefined): Design | undefined {
  const designs = snapshot.sections.filter((section): section is Design => section.type === "HeroBanner" || section.type === "Composition");
  return designs.find(({ id }) => id === focus?.sectionId) ?? designs[0];
}

// The layer of a part of the banner. Without a named part, the chosen layer.
function layerOf(design: Design, part: Part | undefined, focus: EditFocus | undefined): string | undefined {
  if (design.type === "HeroBanner") return part;
  const { layers } = design.props;
  if (part === undefined) return design.id === focus?.sectionId ? layers.find(({ id }) => id === focus.layerId)?.id : undefined;
  const fits: Readonly<Record<Part, (layer: Layer) => boolean>> = {
    title: (layer) => layer.kind === "text" && layer.style === "heading",
    lead: (layer) => layer.kind === "text" && layer.style === "body",
    button: (layer) => layer.kind === "button",
    image: (layer) => layer.kind === "image",
  };
  return layers.find(fits[part])?.id;
}

function wordsOf(design: Design, part: Exclude<Part, "image">, layer: string, text: string): StoreEdit {
  if (design.type === "Composition") return { op: "editLayer", section: design.id, edit: { op: "setLayerText", id: layer, text } };
  const field = { title: "headline", lead: "subheadline", button: "ctaText" } as const;
  return { op: "setBanner", section: design.id, props: { [field[part]]: text } };
}

function aligned(design: Design, to: "center" | "left"): StoreEdit[] {
  if (design.type === "HeroBanner") return [{ op: "setBanner", section: design.id, props: { alignment: to } }];
  const align = to === "center" ? "center" : "start";
  return design.props.layers
    .filter((layer) => "text" in layer)
    .map(({ id }) => ({ op: "editLayer", section: design.id, edit: { op: "setLayerStyle", id, align } }));
}

function themeOf(words: string, theme: Theme): { readonly reply: "dark" | "light" | "already" | "corners"; readonly change: Partial<Theme> | null } | null {
  if (CORNERS.test(words) && ROUND.test(words)) return { reply: "corners", change: { radius: "lg" } };
  if (CORNERS.test(words) && SQUARE.test(words)) return { reply: "corners", change: { radius: "none" } };
  const wanted = isDarkRequest(words) ? "dark" : LIGHT.test(words) ? "light" : null;
  if (wanted === null) return null;
  const paletteId = oppositePalette(theme.paletteId, wanted);
  return paletteId === null ? { reply: "already", change: null } : { reply: wanted, change: { paletteId } };
}
