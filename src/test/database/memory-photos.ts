import type { PhotoStorage } from "@/server/modules/photos";

// Stands in for the S3 bucket.
export function createMemoryPhotos(): PhotoStorage & { readonly size: () => number } {
  const files = new Map<string, { readonly bytes: Uint8Array<ArrayBuffer>; readonly contentType: string }>();
  return {
    size: () => files.size,
    put: async (id, bytes, contentType) => void files.set(id, { bytes: new Uint8Array(bytes), contentType }),
    async get(id) {
      const file = files.get(id);
      return file ? { body: new Blob([file.bytes]).stream(), contentType: file.contentType } : null;
    },
    remove: async (id) => void files.delete(id),
  };
}
