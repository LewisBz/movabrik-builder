"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, ButtonLink, type ButtonProps } from "@/components/ui";
import { describeError } from "@/config/errors";
import { ROUTES } from "@/config/routes";
import type { GatewayError } from "@/contract";
import { useGateway } from "@/features/gateway/provider";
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
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<GatewayError | null>(null);
  // A ref, not state: a second click in the same frame must not start a second demo.
  const busy = useRef(false);

  if (isSignedIn(state)) {
    return (
      <ButtonLink href={ROUTES.builder} variant={variant} size={size} className={className}>
        Continue editing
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
    await refresh();
    router.push(ROUTES.builder);
  }

  const copy = error === null ? null : describeError(error);

  return (
    <div className={className ? `flex flex-col items-start gap-2 ${className}` : "flex flex-col items-start gap-2"}>
      <Button
        variant={variant}
        size={size}
        loading={pending}
        disabled={state.status === "loading"}
        onClick={() => void start()}
      >
        {pending ? "Starting the demo" : "Try the demo"}
      </Button>
      {copy !== null ? (
        <p role="alert" className="text-sm text-danger-text">
          {copy.title}. {copy.action ?? ""}{" "}
          <button type="button" onClick={() => void start()} className="font-medium underline underline-offset-4">
            Try again
          </button>
        </p>
      ) : null}
    </div>
  );
}
