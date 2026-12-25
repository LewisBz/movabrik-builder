import { notFound } from "next/navigation";
import { isAmplifySource } from "@/features/gateway/source";
import { createRequestGateway, handlePhotoUpload } from "@/server";

export async function POST(request: Request): Promise<Response> {
  if (!isAmplifySource()) notFound();
  return handlePhotoUpload(request, createRequestGateway);
}
