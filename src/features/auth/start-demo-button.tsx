"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, ButtonLink, type ButtonProps } from "@/components/ui";
import { describeError } from "@/config/errors";
import { ROUTES } from "@/config/routes";
import type { GatewayError } from "@/contract";
import { useGateway } from "@/features/gateway/provider";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { saveLanguage } from "@/i18n/preference";
import { AUTH_COPY } from "./copy";
import { isSignedIn } from "./session-state";
import { useSession } from "./session-provider";
import { startDemoOnce } from "./start-demo";

interface StartDemoButtonProps {
  readonly size?: ButtonProps["size"];
  readonly variant?: ButtonProps["variant"];
  readonly className?: string;
}

// Opens a store already loaded with the supplier catalogue. With a session in place it only continues.
export function StartDemoButton({ size = "lg", variant = "primary", className }: StartDemoButtonProps) {
  const gateway = useGateway();
  const { state, refresh } = useSession();
  const router = useRouter();
  const language = useLanguage();
  const copy = useCopy(AUTH_COPY).demo;
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<GatewayError | null>(null);
  // A ref, not state: a second click in the same frame must not start a second demo.
  const busy = useRef(false);

  // While the demo opens, the session is already there: the button stays as it was until the builder arrives.
  if (isSignedIn(state) && !pending) {
    return (
      <ButtonLink href={ROUTES.builder} variant={variant} size={size} className={className} onClick={() => saveLanguage(language)}>
        {copy.continue}
      </ButtonLink>
    );
  }

  async function start() {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    const result = await startDemoOnce(gateway);
    if (!result.ok) {
      busy.current = false;
      setPending(false);
      setError(result.error);
      return;
    }
    saveLanguage(language);
    await refresh();
    router.push(ROUTES.builder);
  }

  const failure = error === null ? null : describeError(error, language);

  return (
    <div className={className ? `flex flex-col items-start gap-2 ${className}` : "flex flex-col items-start gap-2"}>
      <Button
        variant={variant}
        size={size}
        loading={pending}
        loadingLabel={copy.starting}
        disabled={state.status === "loading"}
        onClick={() => void start()}
      >
        {copy.start}
      </Button>
      {failure !== null ? (
        <p role="alert" className="text-sm text-danger-text">
          {failure.title}. {failure.action ?? ""}{" "}
          <button type="button" onClick={() => void start()} className="font-medium underline underline-offset-4">
            {copy.retry}
          </button>
        </p>
      ) : null}
    </div>
  );
}
