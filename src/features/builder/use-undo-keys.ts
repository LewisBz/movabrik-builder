import { useEffect, useRef } from "react";
import type { EditSteps } from "./top-bar";

const WRITING = "input:not([type='checkbox'], [type='radio']), textarea, select, [contenteditable='true'], dialog";

// Ctrl or Command with Z undoes, and with Shift, or Ctrl with Y, redoes. In a text field the keys belong to the field.
export function useUndoKeys(steps: EditSteps): void {
  const newest = useRef(steps);
  useEffect(() => {
    newest.current = steps;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || !(event.ctrlKey || event.metaKey)) return;
      if (event.target instanceof Element && event.target.closest(WRITING)) return;
      const key = event.key.toLowerCase();
      const step = key === "z" ? (event.shiftKey ? "redo" : "undo") : key === "y" && event.ctrlKey ? "redo" : null;
      if (step === null) return;
      event.preventDefault();
      newest.current[step]?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
