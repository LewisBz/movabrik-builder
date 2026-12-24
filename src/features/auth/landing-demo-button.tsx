"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, type ButtonProps } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { cn } from "@/components/ui/cn";
import { describeError } from "@/config/errors";
import { ROUTES } from "@/config/routes";
import type { GatewayError } from "@/contract";
import { useEarlyPress } from "@/features/early-press/use-early-press";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { saveLanguage } from "@/i18n/preference";
import { AUTH_COPY } from "./copy";
import type { DemoRuntime } from "./demo-runtime";
import { peekSession } from "./peek-session";

const loadBrowserRuntime = () => import("./demo-runtime").then((module) => module.browserDemoRuntime());

interface LandingDemoButtonProps {
  readonly size?: ButtonProps["size"];
  readonly variant?: ButtonProps["variant"];
  readonly className?: string;
  // A short text beside the button, for visitors without a session.
  readonly note?: string;
  // Replace the on-demand import and the light session read, for tests.
  readonly loadRuntime?: () => Promise<DemoRuntime>;
  readonly peek?: () => Promise<boolean | null>;
}

// The demo button of the public pages. It works from the first paint; an open session, read when the browser is
// idle, turns it into a link to the builder. The gateway arrives when the visitor points at the button.
export function LandingDemoButton({
  size = "lg",
  variant = "primary",
  className,
  note,
  loadRuntime = loadBrowserRuntime,
  peek = peekSession,
}: LandingDemoButtonProps) {
  const router = useRouter();
  // The language of the page: the dashboard opens in it, because the choice is saved before the builder opens.
  const language = useLanguage();
  const copy = useCopy(AUTH_COPY).demo;
  const [signedIn, setSignedIn] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<GatewayError | null>(null);
  const busy = useRef(false);
  const reading = useRef<Promise<void> | null>(null);

  const readSession = useCallback(() => {
    reading.current ??= peek()
      .then(async (open) => setSignedIn(open ?? (await (await loadRuntime()).signedIn())))
      // A failed download is reported when the visitor presses the button.
      .catch(() => undefined)
      .finally(() => {
        reading.current = null;
      });
  }, [loadRuntime, peek]);

  // The visitor is about to press the button: fetch what it needs now. A failure is reported on the press.
  const prepare = useCallback(() => {
    readSession();
    void loadRuntime().catch(() => undefined);
  }, [loadRuntime, readSession]);

  useEffect(() => {
    const idle = typeof window.requestIdleCallback === "function";
    const handle = idle ? window.requestIdleCallback(readSession, { timeout: 2000 }) : window.setTimeout(readSession, 200);
    window.addEventListener("storage", readSession);
    return () => {
      if (idle) window.cancelIdleCallback(handle);
      else window.clearTimeout(handle);
      window.removeEventListener("storage", readSession);
    };
  }, [readSession]);

  async function start() {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      const runtime = await loadRuntime();
      // A visitor who is already signed in only continues: a second demo would replace their session.
      if (!(await runtime.signedIn())) {
        const result = await runtime.start();
        if (!result.ok) return fail(result.error);
      }
      saveLanguage(language);
      router.push(ROUTES.builder);
    } catch {
      fail({ code: "UNKNOWN" });
    }
  }

  function fail(reason: GatewayError) {
    busy.current = false;
    setPending(false);
    setError(reason);
  }

  const early = useEarlyPress(() => void start());

  if (signedIn) {
    return (
      <ButtonLink href={ROUTES.builder} variant={variant} size={size} className={cn("w-fit", className)} onClick={() => saveLanguage(language)}>
        {copy.continue}
      </ButtonLink>
    );
  }

  const failure = error === null ? null : describeError(error, language);

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button
          {...early}
          variant={variant}
          size={size}
          className={className}
          loading={pending}
          loadingLabel={copy.starting}
          onPointerEnter={prepare}
          onFocus={prepare}
          onClick={() => void start()}
        >
          {copy.start}
        </Button>
        {note === undefined ? null : <p className="text-sm text-fg-muted">{note}</p>}
      </div>
      {failure !== null ? (
        <p role="alert" className="text-sm text-danger-text">
          {failure.title}. {failure.action ?? ""}
        </p>
      ) : null}
    </div>
  );
}
