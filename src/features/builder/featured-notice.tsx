import { Notice } from "@/components/ui";
import type { FeaturedProblems } from "@/features/blocks/stored-snapshot";
import { useCopy } from "@/i18n/language-context";
import { RESULT_COPY } from "./result-copy";

// Says in plain words which featured products visitors cannot see, and what to do about it.
export function FeaturedNotice({ missing, unpriced }: FeaturedProblems) {
  const copy = useCopy(RESULT_COPY);
  if (missing === 0 && unpriced === 0) return null;
  const parts = [missing === 0 ? null : copy.notInCatalogue(missing), unpriced === 0 ? null : copy.noPriceYet(unpriced)].filter(Boolean);
  return (
    <Notice tone="warning" title={copy.featuredTitle}>
      {parts.join(" ")} {copy.featuredSuffix}
    </Notice>
  );
}
