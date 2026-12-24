import { Button, ButtonLink, Notice } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { signInHref } from "@/features/auth/safe-next";
import { describeFailure } from "./failure-copy";
import type { GenerationFailure } from "./editor-state";

export function BuildFailure({
  failure,
  secondsLeft,
  onRetry,
  onLoadLatest,
}: {
  readonly failure: GenerationFailure;
  readonly secondsLeft: number;
  readonly onRetry: () => void;
  readonly onLoadLatest: () => void;
}) {
  const copy = describeFailure(failure, secondsLeft);
  const rateLimited = failure.kind === "gateway" && failure.error.code === "RATE_LIMITED";
  const tone = rateLimited || failure.kind === "invalid-output" ? "warning" : "danger";

  const action =
    copy.action === "retry" ? (
      <Button variant="secondary" size="sm" onClick={onRetry}>
        Try again
      </Button>
    ) : copy.action === "sign-in" ? (
      <ButtonLink href={signInHref(ROUTES.builder)} variant="secondary" size="sm">
        Sign in
      </ButtonLink>
    ) : copy.action === "load-latest" ? (
      <Button variant="secondary" size="sm" onClick={onLoadLatest}>
        Load the latest version
      </Button>
    ) : undefined;

  return (
    <Notice tone={tone} title={copy.title} action={action}>
      {/* A countdown changes every second; only its first reading is announced. */}
      <span aria-live={secondsLeft > 0 ? "off" : undefined}>{copy.text}</span>
    </Notice>
  );
}
