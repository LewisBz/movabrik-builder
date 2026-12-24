import { Button, ButtonLink, Notice } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { signInHref } from "@/features/auth/safe-next";
import { useLanguage } from "@/i18n/language-context";
import { ASSISTANT_COPY } from "./assistant-copy";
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
  const language = useLanguage();
  const copy = describeFailure(failure, secondsLeft, language);
  const buttons = ASSISTANT_COPY[language];
  const rateLimited = failure.kind === "gateway" && failure.error.code === "RATE_LIMITED";
  const tone = rateLimited || failure.kind === "invalid-output" ? "warning" : "danger";

  const action =
    copy.action === "retry" ? (
      <Button variant="secondary" size="sm" onClick={onRetry}>
        {buttons.tryAgain}
      </Button>
    ) : copy.action === "sign-in" ? (
      <ButtonLink href={signInHref(ROUTES.builder, language)} variant="secondary" size="sm">
        {buttons.signIn}
      </ButtonLink>
    ) : copy.action === "load-latest" ? (
      <Button variant="secondary" size="sm" onClick={onLoadLatest}>
        {buttons.loadLatest}
      </Button>
    ) : undefined;

  return (
    <Notice tone={tone} title={copy.title} action={action}>
      {/* A countdown changes every second; only its first reading is announced. */}
      <span aria-live={secondsLeft > 0 ? "off" : undefined}>{copy.text}</span>
    </Notice>
  );
}
