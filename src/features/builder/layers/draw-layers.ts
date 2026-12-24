import type { CompositionProps, Theme } from "@/contract";
import { layoutComposition } from "@/features/blocks/composition/layout";
import { layerStyle } from "@/features/blocks/sections/composition";

// Writes the place, the size and the colours of every layer straight into the store on screen, as the renderer would.
// A drag changes them many times in a second, and drawing the whole store each time would leave the finger behind.
export function drawLayers(grid: HTMLElement, props: CompositionProps, theme: Theme): void {
  const { layers } = layoutComposition(props);
  for (const placed of layers) {
    const element = layerElement(grid, placed.layer.id);
    if (element === null) continue;
    for (const [name, value] of Object.entries(layerStyle(placed, props.background, theme))) {
      if (name.startsWith("--")) element.style.setProperty(name, String(value));
      else if (name === "zIndex") element.style.zIndex = String(value);
    }
  }
}

export function layerElement(grid: HTMLElement, id: string): HTMLElement | null {
  return grid.querySelector<HTMLElement>(`[data-layer="${id}"]`);
}
