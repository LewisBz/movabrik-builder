import { PHOTO_TYPES, isPhotoId } from "@/contract";
import type { PhotoStorage } from "./storage";

const missing = () => new Response(null, { status: 404, headers: { "cache-control": "no-store" } });

export async function servePhoto(storage: PhotoStorage, photoId: string): Promise<Response> {
  if (!isPhotoId(photoId)) return missing();
  const photo = await storage.get(photoId);
  if (!photo || !(PHOTO_TYPES as readonly string[]).includes(photo.contentType)) return missing();
  // A photo never changes: another picture gets another id.
  return new Response(photo.body, {
    headers: { "content-type": photo.contentType, "cache-control": "public, max-age=31536000, immutable" },
  });
}
