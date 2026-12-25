"use client";

import { useLayoutEffect, useRef } from "react";

// Safari applies `zoom` twice to a length that follows its container (cqi), and nearly every size of a store is one. The
// letters and the spaces of the preview came out smaller than the ones of the real store. Where that happens the store is
// made smaller with a transform. A transform leaves the full height behind, so the box around the store takes the height
// that is seen. It is measured and not guessed from the name of the browser, so it stops by itself once Safari is right.
export function ZoomRepair() {
  const marker = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const canvas = marker.current?.parentElement;
    const box = canvas?.parentElement;
    const frame = box?.closest<HTMLElement>("[data-store-frame]");
    if (!canvas || !box || !frame || !zoomsTwice()) return;
    box.dataset.zoom = "transform";
    const follow = () => {
      const { height } = canvas.getBoundingClientRect();
      // Behind another panel it has no size. The last one stays, so there is something to scroll when it comes back.
      if (height > 0) box.style.height = `${height}px`;
    };
    follow();
    const observer = new ResizeObserver(follow);
    observer.observe(canvas);
    // The width of the frame changes the scale, and the store itself keeps its size.
    observer.observe(frame);
    return () => {
      observer.disconnect();
      delete box.dataset.zoom;
      box.style.height = "";
    };
  }, []);

  return <span ref={marker} hidden />;
}

let answer: boolean | undefined;

function zoomsTwice(): boolean {
  if (answer !== undefined) return answer;
  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;visibility:hidden;zoom:0.5";
  probe.innerHTML = '<div style="container-type:inline-size;width:100px"><div style="width:100cqi;height:1px"></div></div>';
  document.body.append(probe);
  const [container, inner] = [probe.firstElementChild, probe.firstElementChild?.firstElementChild];
  const full = container?.getBoundingClientRect().width ?? 0;
  const got = inner?.getBoundingClientRect().width ?? 0;
  probe.remove();
  answer = full > 0 && got < full * 0.75;
  return answer;
}
