import { notFound } from "next/navigation";
import { isAmplifySource } from "@/features/gateway/source";
import { createRequestGateway, handleGatewayRequest } from "@/server";

interface Context {
  readonly params: Promise<{ readonly operation: string }>;
}

// The one address the browser uses for data. With the simulated source there is no backend behind it.
export async function POST(request: Request, { params }: Context): Promise<Response> {
  if (!isAmplifySource()) notFound();
  const { operation } = await params;
  return handleGatewayRequest(request, operation, createRequestGateway);
}
