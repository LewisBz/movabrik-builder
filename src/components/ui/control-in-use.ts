// The control that the visitor is using, to give it the focus back when what it opened is closed.
//
// `document.activeElement` is not enough: Safari does not focus a button or a link that is clicked. It focuses what is
// around it, or nothing. So the last control that was clicked is remembered, and used when the focus is not on another
// control.
let clicked: HTMLElement | null = null;

if (typeof document !== "undefined") {
  document.addEventListener(
    "click",
    (event) => {
      clicked = event.target instanceof Element ? event.target.closest<HTMLElement>("button, a[href], summary") : null;
    },
    true,
  );
}

export function controlInUse(): HTMLElement | null {
  const active = document.activeElement;
  if (clicked?.isConnected && (active === null || active.contains(clicked))) return clicked;
  return active instanceof HTMLElement ? active : null;
}
