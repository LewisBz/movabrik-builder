"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { Button, Field, Input, Notice } from "@/components/ui";
import { describeError } from "@/config/errors";
import { ROUTES } from "@/config/routes";
import { settle } from "@/features/gateway/hooks";
import { useGateway } from "@/features/gateway/provider";
import { useFocusFirstError } from "./form-focus";
import { useEarlyInput, WAITING_BUTTON } from "./use-early-input";
import { validateEmailOnly } from "./validation";

// The same answer whether or not an account exists for the email.
export const RESET_ANSWER = "If an account exists for that email, we have sent a link to reset the password.";

export function ForgotPasswordForm() {
  const gateway = useGateway();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const [answered, setAnswered] = useState(false);
  const [failure, setFailure] = useState<{ title: string; action?: string } | null>(null);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const [form, focusFirstError] = useFocusFirstError();
  const ready = useEarlyInput(form, (typed) => setEmail((current) => typed.email ?? current));

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const checked = validateEmailOnly(email);
    if (!checked.ok) {
      setError(checked.message);
      focusFirstError();
      return;
    }
    setError(undefined);
    setFailure(null);
    busy.current = true;
    setPending(true);
    const result = await settle(() => gateway.requestPasswordReset({ email: checked.email }));
    busy.current = false;
    setPending(false);
    if (result.ok) {
      setAnswered(true);
      return;
    }
    setFailure(describeError(result.error));
  }

  return (
    <form ref={form} method="post" noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-6" aria-label="Reset password">
      {answered ? (
        <Notice tone="success" title={RESET_ANSWER} />
      ) : null}
      {failure ? (
        <Notice tone="danger" title={failure.title}>
          {failure.action}
        </Notice>
      ) : null}
      <Field label="Email" required error={error}>
        <Input
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          spellCheck={false}
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (error) setError(validateEmailOnly(event.target.value).ok ? undefined : error);
          }}
        />
      </Field>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" loading={pending} disabled={!ready} className={WAITING_BUTTON}>
          Send reset link
        </Button>
        <Link href={ROUTES.login} className="inline-flex min-h-8 items-center text-sm font-medium pointer-coarse:min-h-11 text-fg underline underline-offset-4">
          Back to sign in
        </Link>
      </div>
    </form>
  );
}
