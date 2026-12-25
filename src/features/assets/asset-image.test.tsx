import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AssetImage } from "./asset-image";
import { FOCAL_POINTS } from "./focal-points";

const KNOWN = "perfume-dark-01";
const ALT = "Dark glass perfume bottle on black stone";

describe("AssetImage", () => {
  it("renders the picture with the manifest alt text for a known id", () => {
    render(<AssetImage assetId={KNOWN} sizes="100vw" />);
    expect(screen.getByAltText(ALT)).toBeInTheDocument();
  });

  it("describes the picture in the language of the store", () => {
    const { rerender } = render(<AssetImage assetId={KNOWN} sizes="100vw" language="es" />);
    expect(screen.getByAltText("Frasco de perfume de vidrio oscuro sobre piedra negra")).toBeInTheDocument();
    rerender(<AssetImage assetId="missing-id" sizes="100vw" language="es" />);
    expect(screen.getByRole("img", { name: "Imagen no disponible" })).toBeInTheDocument();
  });

  it("shows a labelled fallback for an unknown id, never a broken image", () => {
    const { container } = render(<AssetImage assetId="missing-id" sizes="100vw" />);
    expect(screen.getByRole("img", { name: "Image unavailable" })).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
  });

  it("asks for a photo of the store at its own address, which the optimizer of the hosting cannot read", () => {
    const photo = `photo-${"a".repeat(32)}`;
    render(<AssetImage assetId={photo} sizes="100vw" />);
    const image = screen.getByAltText("Photo of the store");
    expect(new URL(image.getAttribute("src") ?? "", window.location.href).pathname).toBe(`/media/${photo}`);
    expect(image).not.toHaveAttribute("srcset");
  });

  it("still lets the optimizer choose a size of the image bank", () => {
    render(<AssetImage assetId={KNOWN} sizes="100vw" />);
    expect(screen.getByAltText(ALT).getAttribute("srcset")).toContain("/_next/image");
  });

  it("asks for the file once more when it fails to load", () => {
    render(<AssetImage assetId={KNOWN} sizes="100vw" />);
    const first = screen.getByAltText(ALT);
    fireEvent.error(first);
    const second = screen.getByAltText(ALT);
    expect(second.tagName).toBe("IMG");
    expect(second).not.toBe(first);
  });

  it("swaps to the fallback, keeping the alt text for screen readers, when the file fails twice", () => {
    const { container } = render(<AssetImage assetId={KNOWN} sizes="100vw" />);
    fireEvent.error(screen.getByAltText(ALT));
    fireEvent.error(screen.getByAltText(ALT));
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByRole("img", { name: ALT })).toBeInTheDocument();
  });

  it("hides a decorative image from assistive technology and uses an empty alt", () => {
    const { container } = render(<AssetImage assetId={KNOWN} sizes="100vw" decorative />);
    expect(container.querySelector("img")).toHaveAttribute("alt", "");
  });

  it("hides a decorative fallback from assistive technology", () => {
    const { container } = render(<AssetImage assetId="missing-id" sizes="100vw" decorative />);
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("tries the new file after the assetId changes on a frame that had failed", () => {
    const { rerender } = render(<AssetImage assetId={KNOWN} sizes="100vw" />);
    fireEvent.error(screen.getByAltText(ALT));
    fireEvent.error(screen.getByAltText(ALT));
    rerender(<AssetImage assetId="perfume-gold-02" sizes="100vw" />);
    expect(screen.getByAltText("Gold-capped perfume bottle beside a red rose").tagName).toBe("IMG");
  });

  it("crops around the focal point of the asset, whatever the frame", () => {
    const { container } = render(<AssetImage assetId={KNOWN} sizes="100vw" aspectRatio="1 / 1" />);
    const { x, y } = FOCAL_POINTS[KNOWN];
    expect(container.querySelector("img")?.style.objectPosition).toBe(`${x}% ${y}%`);
  });

  it("applies the aspect ratio to the frame", () => {
    const { container } = render(<AssetImage assetId={KNOWN} sizes="100vw" aspectRatio="16 / 9" />);
    expect((container.firstElementChild as HTMLElement).style.aspectRatio).toBe("16 / 9");
  });
});
