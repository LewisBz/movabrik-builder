import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(process.cwd(), "src", "app", "globals.css"), "utf8");

function token(name: string): string {
  const match = new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6});`).exec(css);
  if (!match?.[1]) throw new Error(`Missing colour token ${name}`);
  return match[1];
}

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [lr, lg, lb] = [r, g, b].map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (lr ?? 0) + 0.7152 * (lg ?? 0) + 0.0722 * (lb ?? 0);
}

function ratio(foreground: string, background: string): number {
  const [light, dark] = [luminance(token(foreground)), luminance(token(background))].sort((a, b) => b - a);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

describe("colour tokens", () => {
  const textPairs: ReadonlyArray<readonly [string, string]> = [
    ["fg", "canvas"],
    ["fg", "surface"],
    ["fg", "surface-sunken"],
    ["fg-muted", "surface"],
    ["fg-muted", "canvas"],
    ["fg-muted", "surface-sunken"],
    ["fg-muted", "accent-subtle"],
    ["fg-subtle", "surface"],
    ["fg-subtle", "surface-sunken"],
    ["on-ink", "ink"],
    ["on-accent", "accent"],
    ["on-accent", "accent-hover"],
    ["on-success", "success"],
    ["success-text", "surface"],
    ["success-text", "success-subtle"],
    ["on-danger", "danger"],
    ["danger-text", "surface"],
    ["danger-text", "danger-subtle"],
    ["warning-text", "surface"],
    ["warning-text", "warning-subtle"],
    ["on-warning", "warning"],
    ["on-ink", "surface-inverse"],
  ];

  it.each(textPairs)("text %s on %s reaches 4.5:1", (foreground, background) => {
    expect(ratio(foreground, background)).toBeGreaterThanOrEqual(4.5);
  });

  const boundaryPairs: ReadonlyArray<readonly [string, string]> = [
    ["border-strong", "surface"],
    ["border-strong", "canvas"],
    ["focus", "surface"],
    ["focus", "canvas"],
    ["focus", "surface-sunken"],
  ];

  it.each(boundaryPairs)("boundary %s against %s reaches 3:1", (foreground, background) => {
    expect(ratio(foreground, background)).toBeGreaterThanOrEqual(3);
  });
});
