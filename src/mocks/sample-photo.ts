// The start of a WebP file of 1200 by 900, which is all that is read of a photo.
export function samplePhoto(): Blob {
  const bytes = new Uint8Array(30);
  bytes.set(new TextEncoder().encode("RIFF"), 0);
  bytes.set(new TextEncoder().encode("WEBPVP8X"), 8);
  const view = new DataView(bytes.buffer);
  view.setUint16(24, 1200 - 1, true);
  view.setUint16(27, 900 - 1, true);
  return new Blob([bytes], { type: "image/webp" });
}
