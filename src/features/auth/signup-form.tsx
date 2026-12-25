"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button, Input, Notice } from "@/components/ui";
import { describeError } from "@/config/errors";
import { ROUTES } from "@/config/routes";
import { settle } from "@/features/gateway/hooks";
import { useGateway } from "@/features/gateway/provider";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { localPath } from "@/i18n/paths";
import { saveLanguage } from "@/i18n/preference";
import { AuthField } from "./auth-field";
import { AUTH_COPY } from "./copy";
import { PasswordInput } from "./password-input";
import { useFocusFirstError } from "./form-focus";
import { useEarlyInput, WAITING_BUTTON } from "./use-early-input";
import { useSession } from "./session-provider";
import { validateSignUp, type FieldErrors, type SignUpFields } from "./validation";

export function SignUpForm() {
  const gateway = useGateway();
  const { refresh } = useSession();
  const router = useRouter();
  const language = useLanguage();
  const copy = useCopy(AUTH_COPY);
  const [values, setValues] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState<FieldErrors<SignUpFields>>({});
  const [submitted, setSubmitted] = useState(false);
  const [emailTaken, setEmailTaken] = useState(false);
  const [failure, setFailure] = useState<{ title: string; action?: string } | null>(null);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const [form, focusFirstError] = useFocusFirstError();
  const ready = useEarlyInput(form, (typed) => setValues((current) => ({ ...current, ...typed })));

  function edit(next: typeof values) {
    setValues(next);
    setEmailTaken(false);
    if (submitted) {
      const checked = validateSignUp(next, language);
      setErrors(checked.ok ? {} : checked.errors);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    setSubmitted(true);
    const checked = validateSignUp(values, language);
    if (!checked.ok) {
      setErrors(checked.errors);
      focusFirstError();
      return;
    }
    setErrors({});
    setFailure(null);
    busy.current = true;
    setPending(true);
    const result = await settle(() => gateway.signUp(checked.data));
    if (!result.ok) {
      busy.current = false;
      setPending(false);
      if (result.error.code === "CONFLICT") {
        setEmailTaken(true);
        setErrors({ email: copy.signup.taken });
        focusFirstError();
        return;
      }
      setFailure(describeError(result.error, language));
      return;
    }
    // The button stays busy until the next page arrives.
    saveLanguage(language);
    await refresh();
    router.replace(localPath(ROUTES.createStore, language));
  }

  return (
    <form ref={form} method="post" noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-5" aria-label={copy.signup.form}>
      {failure ? (
        <Notice tone="danger" title={failure.title}>
          {failure.action}
        </Notice>
      ) : null}
      <AuthField
        label={copy.field.email}
        required
        error={
          errors.email && emailTaken ? (
            <>
              {copy.signup.taken}{" "}
              <Link href={localPath(ROUTES.login, language)} className="font-medium underline underline-offset-4">
                {copy.signup.signInInstead}
              </Link>
              .
            </>
          ) : (
            errors.email
          )
        }
      >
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
        autoComplete="new-password"
        hint={copy.field.passwordHint}
        value={values.password}
        error={errors.password}
        onChange={(password) => edit({ ...values, password })}
      />
      <div>
        <Button type="submit" loading={pending} disabled={!ready} className={`${WAITING_BUTTON} w-full sm:w-auto`}>
          {copy.signup.submit}
        </Button>
      </div>
      <p className="text-sm text-fg-muted">
        {copy.signup.haveAccount}{" "}
        <Link href={localPath(ROUTES.login, language)} className="font-medium text-fg underline underline-offset-4">
          {copy.signup.signIn}
        </Link>
      </p>
    </form>
  );
}
