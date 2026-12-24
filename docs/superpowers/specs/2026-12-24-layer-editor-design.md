# Layers on a grid: design

Date: 2026-12-24. Status: **draft, waiting for LewisG to choose the approach**.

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

Chosen: _pending_.

## The document

A new section type, `Composition`, holds the layers. The five blocks of today stay as they are. **(call)** An owner turns a hero into a composition with "Customize this block", which copies its texts, picture and button into layers.

```ts
{ id: "hero", type: "Composition", props: {
    rows: 14,
    background: "background",            // a palette role, never a hex value
    layers: [                             // 1 to 12, the first one is at the back
      { id: "photo", kind: "image", assetId: "perfume-gold-02", at: { col: 7, row: 2, w: 5, h: 12 } },
      { id: "title", kind: "text", level: "heading", text: "Fragancias que te definen",
        size: 7, color: "text", align: "start", at: { col: 2, row: 3, w: 5, h: 4 },
        phone: { order: 1, size: 5 } },
    ] } }
```

- `kind`: `text`, `button`, `badge`, `image`, `shape`.
- `size`: a step from 0 to 10, not pixels. `color`: a role of the palette, limited to the ones with enough contrast on the block's background.
- `at`: whole columns and rows. `col + w` never passes column 12, and `row + h` never passes `rows`.
- `phone`: optional changes for phones only: `order`, `size`, `height` and `hidden`.
- A layer hidden everywhere is allowed. A composition with nothing visible is refused.

The change only adds to the contract, so `schemaVersion` stays `1.0` and every stored version still validates. The opposite is not true: code from before this change cannot read a store that has a composition. Going back to an older deployment after someone saves one shows that store as unavailable, so the block ships behind the editor button, one deployment after the code that can read it. **(call)**

## How one design fits every screen

The rules run in the stylesheet, not in a script, and follow the width of the block.

1. **Computer and tablet:** the 12 columns of `at`. Rows have a minimum height and grow with their content, so a longer text pushes the pieces below it.
2. **Tablet:** sizes above 4 go down one step.
3. **Phone:** pieces stack in one column, ordered by row and then column, or by `phone.order`. A piece with at least half of its area over a picture stays attached to it.
4. **The longest word always fits.** A table of character widths per font gives the width of the longest word, and the size is limited so that it fits its columns. It is calculated when the page is rendered, so there is no jump on screen.

Reading order for screen readers is the phone order.

## One way to change a store

Every change is an operation of a closed list, applied by a pure function that returns a valid snapshot or a reason. `manual-edits.ts` already works this way for blocks, and it is extended with:

`addLayer`, `removeLayer`, `duplicateLayer`, `moveLayer`, `resizeLayer`, `restackLayer`, `setLayerText`, `setLayerStyle`, `setLayerImage`, `setPhone`.

- **By hand:** dragging, the arrow keys and the side panel produce operations.
- **By asking:** the assistant receives the current snapshot and answers with a list of operations. The server applies them in order and refuses the whole list if one is not valid. It never returns a new store for a small change, which is what the keyword generator does today.

Undo and redo keep the snapshots of the session in the browser. "Save version" stores one, as today: versions are immutable, and publishing moves a pointer.

## The assistant

Proposed name: **Brik**. Its face is the logo of today, whose two upper blocks look like eyes. It speaks in short sentences, says what changed and in which screen, says plainly when something is not possible and offers what is, and never publishes. The name and the face are for LewisG and Viaña to approve.

## Dark and light platform

Separate from the editor and possible at any time. The colours of the platform are already variables in `src/app/globals.css`. It needs a dark value for each, a switch that remembers the choice and follows the system by default, and the contrast test (`contrast.test.ts`) run for both. It waits for the palette and logos, which LewisG and Viaña agree on. The theme of each store does not change.

## Steps

| Step | Work | Done when | Area |
|---|---|---|---|
| 1 | `Composition` in the contract, its renderer and the operations | A sample composition renders at 390, 768 and 1200 px, and old stores are unchanged | Data, agreed with Viaña |
| 2 | Drag, resize, keyboard, layer list, undo, tablet preview | An owner rebuilds the sample hero without a form | Screens |
| 3 | Phone changes | A layer is reordered and hidden on phones only | Screens and data |
| 4 | Bedrock answers with operations | "Make the title bigger" changes one layer and nothing else | Data |
| 5 | Own pictures in S3, then a product cut out from its background as its own layer | An owner moves their product over a different background | Data |

The rules of [`docs/frontend.md`](../../frontend.md) apply to every step: screens from 320 px, touch and keyboard for everything that can be dragged, handles of at least 44 px on touch screens, every text of the editor in English and Spanish, and a preview that never makes typing or dragging wait.

Dragging uses pointer events, with no new dependency **(call)**: the sample needed about 40 lines for it.

## Tests

- Contract: limits of each field, overlaps with the edge, a composition with nothing visible, every stored fixture still valid.
- Operations: each one, plus random lists of operations that must always end in a valid snapshot.
- Renderer: no horizontal overflow and no text under 13 px at 320, 390, 768 and 1200 px.
- Browser: drag, resize, keyboard, undo, save, restore, publish, and accessibility checks.
