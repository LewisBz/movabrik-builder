"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button, Input, Notice } from "@/components/ui";
import { describeError } from "@/config/errors";
import { ROUTES } from "@/config/routes";
import type { GatewayError } from "@/contract";
import { settle } from "@/features/gateway/hooks";
import { useGateway } from "@/features/gateway/provider";
import type { Language } from "@/i18n/language";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { localPath } from "@/i18n/paths";
import { saveLanguage } from "@/i18n/preference";
import { AuthField } from "./auth-field";
import { AUTH_COPY } from "./copy";
import { PasswordInput } from "./password-input";
import { useFocusFirstError } from "./form-focus";
import { useEarlyInput, WAITING_BUTTON } from "./use-early-input";
import { useSession } from "./session-provider";
import { validateSignIn, type FieldErrors, type SignInFields } from "./validation";

// The forms stack with 20 px between fields. The forgot link sits under the password field, but it comes after the
// button in the tab order: email, password, show password, button, link.
export function LoginForm({ next }: { readonly next: string }) {
  const gateway = useGateway();
  const { refresh } = useSession();
  const router = useRouter();
  const language = useLanguage();
  const copy = useCopy(AUTH_COPY);
  const [values, setValues] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState<FieldErrors<SignInFields>>({});
  const [submitted, setSubmitted] = useState(false);
  const [failure, setFailure] = useState<{ title: string; action?: string } | null>(null);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const [form, focusFirstError] = useFocusFirstError();
  const ready = useEarlyInput(form, (typed) => setValues((current) => ({ ...current, ...typed })));

  function edit(next: typeof values) {
    setValues(next);
    if (submitted) {
      const checked = validateSignIn(next, language);
      setErrors(checked.ok ? {} : checked.errors);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    setSubmitted(true);
    const checked = validateSignIn(values, language);
    if (!checked.ok) {
      setErrors(checked.errors);
      focusFirstError();
      return;
    }
    setErrors({});
    setFailure(null);
    busy.current = true;
    setPending(true);
    const result = await settle(() => gateway.signIn(checked.data));
    busy.current = false;
    setPending(false);
    if (!result.ok) {
      setFailure(failureCopy(result.error, copy.login.wrong, language));
      return;
    }
    saveLanguage(language);
    await refresh();
    router.replace(next);
  }

  return (
    <form ref={form} method="post" noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-5" aria-label={copy.login.form}>
      {failure ? (
        <Notice tone="danger" title={failure.title}>
          {failure.action}
        </Notice>
      ) : null}
      <AuthField label={copy.field.email} required error={errors.email}>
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
            value={values.email}
            onChange={(event) => edit({ ...values, email: event.target.value })}
          />
        )}
      </AuthField>
      <PasswordInput
        label={copy.field.password}
        autoComplete="current-password"
        value={values.password}
        error={errors.password}
        onChange={(password) => edit({ ...values, password })}
      />
      <div className="order-2">
        <Button type="submit" loading={pending} disabled={!ready} className={`${WAITING_BUTTON} w-full sm:w-auto`}>
          {copy.login.submit}
        </Button>
      </div>
      <div className="order-1 -mt-3 flex justify-end">
        <Link href={localPath(ROUTES.forgotPassword, language)} className="inline-flex min-h-8 items-center text-sm font-medium text-fg underline underline-offset-4 pointer-coarse:min-h-11">
          {copy.login.forgot}
        </Link>
      </div>
      <p className="order-3 text-sm text-fg-muted">
        {copy.login.newHere}{" "}
        <Link href={localPath(ROUTES.signup, language)} className="font-medium text-fg underline underline-offset-4">
          {copy.login.create}
        </Link>
      </p>
    </form>
  );
}

function failureCopy(error: GatewayError, wrong: string, language: Language): { title: string; action?: string } {
  if (error.code === "UNAUTHENTICATED" || error.code === "VALIDATION") return { title: wrong };
  return describeError(error, language);
}
