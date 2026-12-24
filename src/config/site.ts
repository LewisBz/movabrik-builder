// Public origin of the site, used for absolute URLs in metadata. Set SITE_URL in deployment.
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
  return resolveSiteUrl(process.env.SITE_URL);
}
