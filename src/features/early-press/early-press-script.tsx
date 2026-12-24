// On a slow phone the page is on screen seconds before the scripts that run its buttons. This one line, in the page
// itself, remembers which of those buttons were pressed in the meantime, and useEarlyPress acts on it.
const REMEMBER =
  'addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-early-press]");' +
  'if(b){(window.earlyPresses=window.earlyPresses||[]).push(b.getAttribute("data-early-press"));b.setAttribute("aria-busy","true")}},true)';

// Goes before the content of a page. Without JavaScript those buttons would do nothing, so they are not shown.
export function EarlyPressScript() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: REMEMBER }} />
      <noscript>
        <style>{"[data-early-press]{display:none!important}"}</style>
      </noscript>
    </>
  );
}
