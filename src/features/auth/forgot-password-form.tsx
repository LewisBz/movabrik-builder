"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { Button, Input, Notice } from "@/components/ui";
import { describeError } from "@/config/errors";
import { ROUTES } from "@/config/routes";
import { settle } from "@/features/gateway/hooks";
import { useGateway } from "@/features/gateway/provider";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { localPath } from "@/i18n/paths";
import { AuthField } from "./auth-field";
import { AUTH_COPY } from "./copy";
import { useFocusFirstError } from "./form-focus";
import { useEarlyInput, WAITING_BUTTON } from "./use-early-input";
import { validateEmailOnly } from "./validation";

export function ForgotPasswordForm() {
  const gateway = useGateway();
  const language = useLanguage();
  const copy = useCopy(AUTH_COPY);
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
    const checked = validateEmailOnly(email, language);
    if (!checked.ok) {
      setError(checked.message);
      focusFirstError();
      return;
    }
    setError(undefined);
    setFailure(null);
    busy.current = true;
    setPending(true);
    const result = await settle(() => gateway.requestPasswordReset({ email: checked.email, language }));
    busy.current = false;
    setPending(false);
    if (result.ok) {
      setAnswered(true);
      return;
    }
    setFailure(describeError(result.error, language));
  }

  return (
    <form ref={form} method="post" noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-5" aria-label={copy.forgotPassword.form}>
      {answered ? <Notice tone="success" title={copy.forgotPassword.answer} /> : null}
      {failure ? (
        <Notice tone="danger" title={failure.title}>
          {failure.action}
        </Notice>
      ) : null}
      <AuthField label={copy.field.email} required error={error}>
        {({ id, invalid, describedBy }) => (
          <Input
            id={id}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            spellCheck={false}
            required
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (error) setError(validateEmailOnly(event.target.value, language).ok ? undefined : error);
            }}
          />
        )}
      </AuthField>
      <div className="flex flex-col gap-4">
        <Button type="submit" loading={pending} disabled={!ready} className={`${WAITING_BUTTON} w-full sm:w-auto`}>
          {copy.forgotPassword.submit}
        </Button>
        <Link href={localPath(ROUTES.login, language)} className="inline-flex min-h-8 items-center text-sm font-medium text-fg underline underline-offset-4 pointer-coarse:min-h-11">
          {copy.forgotPassword.back}
        </Link>
      </div>
    </form>
  );
}
