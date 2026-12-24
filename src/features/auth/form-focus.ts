import { useEffect, useRef, useState, type RefObject } from "react";

// After a failed submit, moves focus to the first field that is marked invalid.
export function useFocusFirstError(): [RefObject<HTMLFormElement | null>, () => void] {
  const form = useRef<HTMLFormElement>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (tick === 0) return;
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [tick]);

  return [form, () => setTick((value) => value + 1)];
}
