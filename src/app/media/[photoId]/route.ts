import { isAmplifySource } from "@/features/gateway/source";
import { handlePhotoRequest } from "@/server";

interface Context {
  readonly params: Promise<{ readonly photoId: string }>;
}

// The simulated source keeps no pictures, so there the frame shows its placeholder.
export async function GET(_request: Request, { params }: Context): Promise<Response> {
  if (!isAmplifySource()) return new Response(null, { status: 404 });
  return handlePhotoRequest((await params).photoId);
}
