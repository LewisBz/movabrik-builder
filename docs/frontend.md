# Frontend

How the pages are built, and the rules that keep them working on any device.

## Devices and browsers

| What | Supported |
|---|---|
| Browsers | Chrome and Edge 111, Safari 16.4 (iPhone and iPad included), Firefox 111, and later |
| Screens | From 320 px wide, in both orientations |
| Input | Touch, mouse and keyboard only. Targets are at least 44 px on touch screens |
| Zoom | Up to 200 % |
| Preferences | Reduced motion, forced colours, wider text spacing |
| No JavaScript | Public stores stay readable as a catalogue |

Newer features, such as animated dialogs, are extras: an older browser shows the same without the movement.

CI runs on Chromium only. Before a release, run the browser tests on Safari's engine too: `PLAYWRIGHT_BROWSERS=webkit npx playwright test`. That is how we found that Safari applies `zoom` twice to container units, which made the letters of the preview too small (`src/features/store-preview/zoom-repair.tsx`).

## Rules for slow phones

1. **The first HTML is useful.** A store arrives complete, with its buttons in place. The dashboard arrives with its frame.
2. **An early press is not lost.** A slow phone shows a button seconds before its script arrives. `EarlyPressScript` remembers the press and `useEarlyPress` acts on it. Use both for any main button drawn by the server.
3. **Nothing moves by itself.** The server draws a control at its final size, even when its content comes later.
4. **A page downloads only its own code.**
   - Zod stays out of pages that only check a field or two. `src/config/patterns.ts` and `src/features/auth/validation.ts` repeat a rule of the contract, and their tests compare both.
   - The fonts of the app are not in the root layout, so public stores do not download them.
5. **No timers that ask the server for ever.** A page asks again when it comes back to the front.
6. **Typing comes first.** The preview of the editor follows with `useDeferredValue`, and hidden panels wait.
7. **So does dragging.** What is held follows the finger with a transform. React hears about it when the place where it would land changes, and the store when it is let go.
8. **Code that few visits need comes late, and can come again.** Use `lateCode` for it, not `React.lazy`, which keeps a failed download for good: the cart stayed dead after a cut in the signal. Ask for the code before it is needed. The cart's comes with the first product.
9. **A button stays busy until the next page arrives.** On a slow phone that takes seconds, and a button that looks ready gets pressed again.

## Languages

The app is in English and Spanish. A store has its own language, chosen with its content.

- Texts live in `copy.ts` files next to their screens, written with `defineCopy`. A missing translation does not compile.
- Public pages have one address per language (`/login`, `/es/login`), because the edge keeps one copy per address for everybody.
- The dashboard has one address and follows the choice kept in the browser.
- Spanish words are longer, and some systems draw letters on whole pixels, which makes them wider still. Leave spare room in a row of buttons, or let it give up words. `e2e/spanish.spec.ts` checks the tightest rows.

## Pages on Amplify Hosting

Every layout of static pages sets `revalidate`. Without it, a link loads the whole page again. See [Page navigation](agent-toolkit.md#page-navigation-on-amplify-hosting).

Two more things happen only on the deployed site, so a local run and CI cannot show them:

- **Its firewall answers 403 to a text that looks like code**, such as one with a `<script>` tag, and the app never sees the request. The HTTP gateway marks that answer as refused, and the forms say what to remove. A new operation that sends typed text goes in `SENDS_TEXT`, in `src/features/gateway/http-gateway.ts`.
- **Its image optimizer cannot read a picture that the app itself serves.** The photos of the merchants are shown without it.
