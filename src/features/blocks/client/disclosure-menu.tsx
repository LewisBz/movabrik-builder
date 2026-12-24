"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { MenuIcon } from "@/components/ui/icons";

interface DisclosureMenuProps {
  readonly label: string;
  readonly className?: string;
  readonly children: ReactNode;
}

// A native disclosure, so it works before JavaScript loads. The script adds what the element does not do alone:
// it closes on Escape (returning focus to the summary), on a pointer press outside, and when a link is chosen.
export function DisclosureMenu({ label, className, children }: DisclosureMenuProps) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const details = ref.current;
    if (!details) return;

    const close = () => {
      details.open = false;
    };
    const onPointerDown = (event: PointerEvent) => {
      if (details.open && event.target instanceof Node && !details.contains(event.target)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !details.open) return;
      close();
      details.querySelector("summary")?.focus();
    };
    const onClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest("a[href]")) close();
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    details.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      details.removeEventListener("click", onClick);
    };
  }, []);

  return (
    <details ref={ref} className={`relative ${className ?? ""}`}>
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-(--store-radius-control) py-2 text-(--store-text) [&::-webkit-details-marker]:hidden">
        <MenuIcon />
        <span>{label}</span>
      </summary>
      <div className="absolute right-0 top-full z-20 mt-2 min-w-48 origin-top-right panel-in rounded-(--store-radius-card) border border-(--store-divider) bg-(--store-surface) p-3">
        {children}
      </div>
    </details>
  );
}
