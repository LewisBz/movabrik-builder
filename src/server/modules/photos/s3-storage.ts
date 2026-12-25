import { DeleteObjectCommand, GetObjectCommand, NoSuchKey, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import type { PhotoId } from "@/contract";
import type { PhotoStorage } from "./storage";

const keyOf = (id: PhotoId) => `photos/${id}`;

// The bucket of the environment, connected with "aws amplifygen3 integration connect s3". Credentials come from the
// role of the deployment. The variables are read on first use, so an environment without a bucket still starts.
export function createS3Storage(): PhotoStorage {
  let client: S3Client | undefined;
  function connect() {
    const { BUCKET_NAME: Bucket, BUCKET_REGION: region } = process.env;
    if (!Bucket || !region) throw new Error("BUCKET_NAME and BUCKET_REGION are not set. Connect an S3 bucket to this environment.");
    client ??= new S3Client({ region });
    return { client, Bucket };
  }

  return {
    async put(id, bytes, contentType) {
      const { client, Bucket } = connect();
      await client.send(new PutObjectCommand({ Bucket, Key: keyOf(id), Body: bytes, ContentType: contentType }));
    },
    async get(id) {
      const { client, Bucket } = connect();
      try {
        const { Body, ContentType = "" } = await client.send(new GetObjectCommand({ Bucket, Key: keyOf(id) }));
        return Body ? { body: Body.transformToWebStream(), contentType: ContentType } : null;
      } catch (error) {
        if (error instanceof NoSuchKey) return null;
        throw error;
      }
    },
    async remove(id) {
      const { client, Bucket } = connect();
      await client.send(new DeleteObjectCommand({ Bucket, Key: keyOf(id) }));
    },
  };
}
