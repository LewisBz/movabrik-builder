// Public origin of the site, used for absolute URLs in metadata and emails. Amplify gives its own address to
// production only, so preview needs SITE_URL.
export const DEFAULT_SITE_URL = "http://localhost:3000";

export function resolveSiteUrl(raw: string | undefined): string {
  if (!raw) return DEFAULT_SITE_URL;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return DEFAULT_SITE_URL;
    return url.origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export function siteUrl(): string {
  return resolveSiteUrl(process.env.SITE_URL || process.env.AMPLIFY_APP_URL);
}
