// Timing of the section stagger. The whole reveal, including the last section's fade, stays under the
// budget below so a long store never keeps moving for long.
export const REVEAL_STEP_MAX_MS = 90;
export const REVEAL_SPAN_MS = 600;
export const REVEAL_FADE_MS = 240;
export const REVEAL_BUDGET_MS = 900;

// Start delay of each section, top to bottom.
export function revealDelays(count: number): number[] {
  if (count <= 0) return [];
  if (count === 1) return [0];
  const step = Math.min(REVEAL_STEP_MAX_MS, Math.floor(REVEAL_SPAN_MS / (count - 1)));
  return Array.from({ length: count }, (_, index) => index * step);
}

// When the last section has finished fading in.
export function revealFinishMs(count: number): number {
  const delays = revealDelays(count);
  const last = delays[delays.length - 1] ?? 0;
  return last + REVEAL_FADE_MS;
}
