// Cache tag of one store's published page. Publishing invalidates the tag on the server.
export function storeCacheTag(slug: string): string {
  return `store:${slug}`;
}
