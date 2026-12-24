import { Notice } from "@/components/ui";
import type { FeaturedProblems } from "@/features/blocks/stored-snapshot";

// Says in plain words which featured products visitors cannot see, and what to do about it.
export function FeaturedNotice({ missing, unpriced }: FeaturedProblems) {
  if (missing === 0 && unpriced === 0) return null;
  const parts = [
    missing === 0 ? null : `${missing} ${missing === 1 ? "is" : "are"} no longer in your catalogue.`,
    unpriced === 0 ? null : `${unpriced} ${unpriced === 1 ? "has" : "have"} no price yet.`,
  ].filter(Boolean);
  return (
    <Notice tone="warning" title="Some featured products are not for sale">
      {parts.join(" ")} Visitors do not see them, and the rest of your store still shows. Describe a change to build it
      again with the products you can sell now.
    </Notice>
  );
}
