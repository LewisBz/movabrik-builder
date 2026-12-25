import { PHOTO_MAX_BYTES, PHOTO_MAX_SIDE, PHOTO_TYPES } from "@/contract";

// Makes the file small enough to send and to show. Drawing it again also leaves behind what a camera writes in it,
// such as the place where it was taken. Null when the browser cannot read the file as a picture.
export async function preparePhoto(file: Blob): Promise<Blob | null> {
  let picture: ImageBitmap;
  try {
    picture = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return null;
  }
  const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  const context = canvas.getContext("2d");
  if (!context) return null;
  // JPEG has no transparency, and without this it would turn black.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  // Safari cannot write WebP and answers with another type, so JPEG comes second.
  for (const type of PHOTO_TYPES) {
    const photo = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.82));
    if (photo?.type === type && photo.size <= PHOTO_MAX_BYTES) return photo;
  }
  return null;
}
