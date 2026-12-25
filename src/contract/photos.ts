// No Zod here: the public stores use this file, and they do not download it.

// Pictures that a business uploads. Their id is random, because it is also their public address.
export const PHOTO_ID_PATTERN = /^photo-[0-9a-f]{32}$/;

export type PhotoId = `photo-${string}`;

export function isPhotoId(value: string): value is PhotoId {
  return PHOTO_ID_PATTERN.test(value);
}

// The browser reduces a photo to PHOTO_MAX_SIDE before sending it, so these leave plenty of room.
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
export const PHOTO_MAX_SIDE = 1600;
export const PHOTO_SIDE_LIMIT = 4096;
export const MAX_PHOTOS_PER_STORE = 100;
export const PHOTO_TYPES = ["image/webp", "image/jpeg"] as const;
export type PhotoType = (typeof PHOTO_TYPES)[number];

export interface PhotoFile {
  readonly contentType: PhotoType;
  readonly width: number;
  readonly height: number;
}

// Reads what a file really is from its own bytes, whatever its name or its sender say. Null when it is not a
// picture of an accepted type and size.
export function inspectPhoto(bytes: Uint8Array): PhotoFile | null {
  if (bytes.length > PHOTO_MAX_BYTES) return null;
  const file = readWebp(bytes) ?? readJpeg(bytes);
  if (!file) return null;
  const fits = (side: number) => side >= 1 && side <= PHOTO_SIDE_LIMIT;
  return fits(file.width) && fits(file.height) ? file : null;
}

function textAt(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(...bytes.subarray(offset, offset + 4));
}

function readWebp(bytes: Uint8Array): PhotoFile | null {
  if (bytes.length < 30 || textAt(bytes, 0) !== "RIFF" || textAt(bytes, 8) !== "WEBP") return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const contentType = "image/webp";
  switch (textAt(bytes, 12)) {
    case "VP8 ":
      return { contentType, width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
    case "VP8L": {
      const packed = view.getUint32(21, true);
      return { contentType, width: (packed & 0x3fff) + 1, height: ((packed >>> 14) & 0x3fff) + 1 };
    }
    case "VP8X":
      return {
        contentType,
        width: (view.getUint32(24, true) & 0xffffff) + 1,
        height: (view.getUint16(27, true) | (view.getUint8(29) << 16)) + 1,
      };
    default:
      return null;
  }
}

function readJpeg(bytes: Uint8Array): PhotoFile | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 2;
  // Every segment before the picture says its length. The size is in the "start of frame" one.
  while (offset + 9 <= bytes.length) {
    if (bytes[offset] !== 0xff) return null;
    const marker = view.getUint8(offset + 1);
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isFrame) return { contentType: "image/jpeg", height: view.getUint16(offset + 5), width: view.getUint16(offset + 7) };
    offset += 2 + view.getUint16(offset + 2);
  }
  return null;
}
