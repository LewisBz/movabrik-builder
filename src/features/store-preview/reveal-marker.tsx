"use client";

import { useLayoutEffect, useRef } from "react";
import { revealDelays } from "./reveal";

// Sits inside a freshly keyed canvas. On mount it staggers the sections in and returns the frame to its top.
// It renders nothing visible, so the server-rendered store is the same with or without it.
export function RevealMarker() {
  const marker = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const canvas = marker.current?.parentElement;
    if (!canvas) return;
    const frame = canvas.closest<HTMLElement>("[data-store-frame]");
    if (frame) frame.scrollTop = 0;

    const blocks = Array.from(canvas.querySelectorAll<HTMLElement>("[data-block]"));
    const delays = revealDelays(blocks.length);
    blocks.forEach((block, index) => {
      block.style.animationDelay = `${delays[index] ?? 0}ms`;
    });
  }, []);

  return <span ref={marker} hidden />;
}
