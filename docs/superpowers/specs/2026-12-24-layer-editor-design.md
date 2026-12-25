# Layers on a grid: design

Date: 2026-12-24. Status: **approach A chosen by LewisG on 2026-12-24. Steps 1 and 2 are built.**

Lines marked **(call)** are choices made while writing this design. They are open to change. A working sample is in the page [Cómo funciona Movabrik](https://claude.ai/artifact/MedzcQzujoTnpaE7kencge) (private).

## Intent

LewisG wants an editor that feels like Canva: every text, picture and button can be moved, resized, recoloured and stacked. It must not break, it must keep versions, and one design must work on phones, tablets and computers. The assistant has to use the same moves.

### Goals

- An owner changes any piece of a block by dragging it, without filling in a form.
- A store saved before this change opens and looks the same.
- No drag, and no request to the assistant, can produce a store that cannot be read on a phone.
- The public store ships no editor code and no layout script.

### Non-goals

Free pixel positions, a separate design per device, rotation, animation, video, custom CSS, several people editing at once.

## Approaches

| Approach | For | Against |
|---|---|---|
| **A. Layers on a 12-column grid, inside each block** (recommended) | Drag, resize and stack. One design for every screen. Values are small whole numbers, easy to validate and to compare between versions | Pieces snap to the grid, so it is less free than Canva |
| B. Free canvas with pixel positions | The most freedom | A 1200 px design shrunk to a 390 px phone leaves 18 px text at 6 px. The owner would design every store twice |
| C. More options in today's forms | The least work | Nothing is dragged, and it still feels like a form |

Chosen: **A**, by LewisG on 2026-12-24.

## The document

A new section type, `Composition`, holds the layers. The five blocks of today stay as they are. **(call)** An owner turns a hero into a composition with "Customize this section", which copies its texts, picture and button into layers.

```ts
{ id: "hero", type: "Composition", props: {
    rows: 14,
    background: "background",            // a role of the palette, never a colour
    layers: [                             // 1 to 12, the first one is at the back
      { id: "photo", kind: "image", assetId: "perfume-gold-02", at: { col: 7, row: 2, w: 6, h: 12 } },
      { id: "title", kind: "text", style: "heading", text: "Fragancias que te definen",
        size: 7, color: "text", align: "start", at: { col: 1, row: 3, w: 5, h: 4 },
        phone: { order: 1, size: 5 } },
    ] } }
```

- `kind`: `text`, `button`, `badge`, `image`, `shape`. A button leads to the products, like the one of the banner.
- `size`: a step from 0 to 10, not pixels. `color`: a role (`text`, `muted`, `accent` for texts; `primary`, `surface` for buttons, badges and shapes).
- `at`: whole columns and rows, counted from 1. A layer never passes column 12 or the last row.
- `phone`: optional changes for phones only: `order`, `hidden`, `size` for texts, `height` for pictures and shapes in tenths of their width.
- A layer hidden everywhere is allowed. A composition with no visible text, button, badge or picture is refused, on phones and on wide screens.

The change only adds to the contract, so `schemaVersion` stays `1.0` and every stored version still validates. The opposite is not true: code from before this change does not know the new section. Going back to an older deployment after someone saves one shows that store without that section, and its editor cannot save it. So the block ships in two deployments: first the code that can read it, then the button that creates it. **(call)**

## How one design fits every screen

`src/features/blocks/composition` holds the rules. They are calculated when the page is rendered and written into the stylesheet as two designs of the same grid. The width of the block picks one, not the width of the window, so the preview of the editor shows the truth. The store needs no layout script and nothing jumps.

1. **From 640 px:** the 12 columns of `at`. Rows have a minimum height and grow with their content, so a longer text pushes the pieces below it. Texts and rows shrink with the block, so a tablet shows the same design, smaller.
2. **Below 640 px:** one column, by row and then column, or by `phone.order`. Two layers never share a row, so a text never covers another.
3. **What sits on something stays on it.** A layer with at least half of its area on a picture or shape goes inside it on phones too. A picture never goes on another picture. A shape with nothing on it is decoration, and phones leave it out unless the owner sets it for phones.
4. **The longest word fits.** A table with the letter widths of each font gives the width of the longest word, and the size is limited so that it fits the columns of the layer. No text goes under 13 px, and only there a word can be cut.
5. **Text can always be read.** The owner picks a role and the renderer looks at what lies below. On the main colour every text takes the one colour that is readable there. On a picture, or half on and half off a shape, each line gets a plate.

Reading order for screen readers is the phone order.

## One way to change a store

Every change is an operation of a closed list, applied by a pure function that returns a valid result or a reason. `manual-edits.ts` already works this way for blocks. For layers the list is `CompositionEditSchema` in `src/contract/composition-edits.ts`, because the browser and the server both use it:

`addLayer`, `removeLayer`, `duplicateLayer`, `moveLayer`, `resizeLayer`, `restackLayer`, `setLayerText`, `setLayerStyle`, `setLayerImage`, `setHidden`, `setPhone`, `setBlock`.

A place outside the block is not an error: the layer stops at the edge, and the block grows when a layer goes below its last row.

- **By hand:** dragging, the arrow keys and the side panel produce operations. The height of a text comes from its words, so only its width is dragged.
- **By asking:** the assistant receives the current snapshot and answers with a list of operations. The server applies them in order and refuses the whole list if one is not valid. It never returns a new store for a small change. [Asking for a change](../../architecture.md#asking-for-a-change) has the list and the steps.

Undo and redo keep the snapshots of the visit in the browser: the last 100, and what is typed in one field within a second counts as one step. "Save version" stores one, as today: versions are immutable, and publishing moves a pointer.

## The assistant

Proposed name: **Brik**. Its face is the logo of today, whose two upper blocks look like eyes. It speaks in short sentences, says what changed and in which screen, says plainly when something is not possible and offers what is, and never publishes. The name and the face are for LewisG and Viaña to approve.

## Dark and light platform

Separate from the editor and possible at any time. The colours of the platform are already variables in `src/app/globals.css`. It needs a dark value for each, a switch that remembers the choice and follows the system by default, and the contrast test (`contrast.test.ts`) run for both. It waits for the palette and logos, which LewisG and Viaña agree on. The theme of each store does not change.

## Steps

| Step | Work | Done when | Area |
|---|---|---|---|
| 1 (built) | `Composition` in the contract, its renderer and the operations | `/dev/blocks?case=layers`, `layers-collage` and `layers-longest` pass at 320, 390, 768 and 1200 px, and old stores are unchanged | Data, agreed with Viaña |
| 2 (built) | The button "Customize this section", the section "Free design", drag, resize, keyboard, layer list, undo, tablet preview | An owner rebuilds the sample hero without a form | Screens |
| 3 (built) | Phone changes | A layer is reordered and hidden on phones only | Screens and data |
| 4 (the operations are built, a keyword reader stands in for Bedrock) | Bedrock answers with operations | "Make the title bigger" changes one layer and nothing else | Data |
| 5 | Own pictures in S3, then a product cut out from its background as its own layer | An owner moves their product over a different background | Data |

The rules of [`docs/frontend.md`](../../frontend.md) apply to every step: screens from 320 px, touch and keyboard for everything that can be dragged, handles of at least 44 px on touch screens, every text of the editor in English and Spanish, and a preview that never makes typing or dragging wait.

Dragging uses pointer events, with no new dependency **(call)**. The code is in `src/features/builder/layers`:

- The frames, handles and guides are drawn over the preview, never inside the store. The public store has none of it.
- Each frame is a button. Arrow keys move the layer, Shift with the arrow keys changes its size, Delete removes it and Enter opens its settings. The panel has a button for every one of these moves, for a person who cannot drag.
- While a layer is held, it follows the pointer without drawing the store again. The operation runs when it is let go. Escape puts it back.
- On a touch screen the first tap chooses a layer and the next one drags it. A finger on any other layer scrolls the preview.
- Two texts that touch on a wide screen get a red dashed frame, and the chosen one says which text it is on. Nothing is blocked: the owner decides. Phones never have the problem.
- A frame lower than 24 px answers to a finger in the 24 px around it.
- On a phone, "Customize this section" opens the preview in tablet size, where the layers can go anywhere.

On the phone design the same frames, keys and panel change only what phones show:

- A layer is dragged up or down, never sideways, and a line shows where it would land. What sits on a picture goes with it, and changes places only with its neighbours on that picture.
- A picture or a shape has one handle, for its height. The size of a text for phones is in the panel, or Shift with the arrow keys.
- Delete hides the layer on phones and keeps it everywhere else. The panel lists the hidden ones and shows them again. Only "Remove from the store" takes a layer out of every screen.
- Words, colours and alignment are the same on every screen, and the panel says so.
- `phone` keeps as little as possible (`phone-order.ts`): moving one layer writes one number, and a layer that goes back to its own place or size is automatic again, so it follows the wide design as before.

## Tests

- Contract: limits of each field, the edges of the grid, a composition with nothing visible, every stored fixture still valid.
- Operations: each one, plus random lists of operations that must always end in a valid composition.
- Renderer: no horizontal overflow, no text under 13 px, no cut word and no text over another at 320, 390, 768 and 1200 px. Contrast in the eight palettes. The table of letter widths against the fonts that the browser loads.
- Browser (`e2e/layer-editor.spec.ts`): drag, resize, keyboard, a real finger at 320 and 390 px, undo, save, publish, and accessibility checks.
