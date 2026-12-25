import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import { cookies, headers } from "next/headers";
import { storeCacheTag, type StorefrontGateway } from "@/contract";
import { ROUTES } from "@/config/routes";
import { siteUrl } from "@/config/site";
import { localPath } from "@/i18n/paths";
import { createGateway } from "./gateway/create-gateway";
import { bedrockModel, createModelAssistant, keywordAssistant, keywordGenerator, type EditAssistant } from "./modules/generation";
import { createAmplifyProvider, type CookieJar } from "./modules/identity";
import { createS3Storage, servePhoto } from "./modules/photos";
import { createDatabases } from "./shared/database";
import { sharedPool } from "./shared/pool";

export { handleGatewayRequest, handlePhotoUpload } from "./gateway/http";

const databases = createDatabases(sharedPool);

const photoStorage = createS3Storage();

const assistant = chooseAssistant();

// A photo by its public id. Its address is random and never changes, so nothing has to be looked up.
export const handlePhotoRequest = (photoId: string): Promise<Response> => servePhoto(photoStorage, photoId);

const NO_COOKIES: CookieJar = { getAll: () => [], set: () => undefined };

// The gateway of one browser request, with its session.
export async function createRequestGateway(): Promise<StorefrontGateway> {
  const [jar, requestHeaders] = [await cookies(), await headers()];
  return build(
    { getAll: () => jar.getAll(), set: (name, value, options) => void jar.set(name, value, options) },
    clientAddressOf(requestHeaders),
  );
}

// The gateway of the public store pages. It reads nothing from the request, so those pages can be cached.
export function createPublicGateway(): StorefrontGateway {
  return build(NO_COOKIES, "public-page");
}

function build(cookieJar: CookieJar, clientAddress: string): StorefrontGateway {
  return createGateway({
    databases,
    identity: createAmplifyProvider({
      backendUrl: required("AMPLIFY_BACKEND_URL"),
      publishableKey: required("AMPLIFY_BACKEND_PUBLISHABLE_KEY"),
    }),
    generator: keywordGenerator,
    assistant,
    photoStorage,
    cookies: cookieJar,
    clientAddress,
    passwordResetUrl: (language) => new URL(localPath(ROUTES.resetPassword, language), siteUrl()).toString(),
    onPublicChange: refreshStorePage,
  });
}

// Amplify sets both variables where the Bedrock integration is connected. Without it, the app works with no model.
function chooseAssistant(): EditAssistant {
  const { BEDROCK_REGION: region, BEDROCK_MODEL_ID: modelId } = process.env;
  return region && modelId ? createModelAssistant(bedrockModel({ region, modelId })) : keywordAssistant;
}

// The new version is visible on the next visit. The path covers a visitor who saw "not found" before the first publication.
function refreshStorePage(slug: string): void {
  revalidateTag(storeCacheTag(slug), { expire: 0 });
  revalidatePath(`/s/${slug}`);
}

// The last address is the one added by the proxy closest to this server. The earlier ones can be made up by the caller.
function clientAddressOf(requestHeaders: Headers): string {
  return requestHeaders.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
}

function required(name: "AMPLIFY_BACKEND_URL" | "AMPLIFY_BACKEND_PUBLISHABLE_KEY"): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Run the app with "aws amplifygen3 local run", or deploy it with a backend.`);
  return value;
}
