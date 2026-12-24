// What the publish control offers. `busy` wins: nothing can be published while a restore, a build or a publish runs.
export type PublishAction = { readonly kind: "first" } | { readonly kind: "publish" } | { readonly kind: "published" } | { readonly kind: "busy" };

export interface PublishInput {
  readonly publishedRevId: string | null;
  readonly draftRevId: string;
  readonly dirty: boolean;
  readonly busy: boolean;
}

export function publishAction({ publishedRevId, draftRevId, dirty, busy }: PublishInput): PublishAction {
  if (busy) return { kind: "busy" };
  if (publishedRevId === null) return { kind: "first" };
  if (dirty || draftRevId !== publishedRevId) return { kind: "publish" };
  return { kind: "published" };
}
