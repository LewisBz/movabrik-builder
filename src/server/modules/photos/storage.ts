import type { PhotoId, PhotoType } from "@/contract";

export interface StoredPhoto {
  readonly body: ReadableStream<Uint8Array>;
  readonly contentType: string;
}

// Where the files are. Production uses a private S3 bucket, tests keep them in memory.
export interface PhotoStorage {
  put(id: PhotoId, bytes: Uint8Array, contentType: PhotoType): Promise<void>;
  get(id: PhotoId): Promise<StoredPhoto | null>;
  remove(id: PhotoId): Promise<void>;
}
