"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Input, Notice } from "@/components/ui";
import { describeError } from "@/config/errors";
import { ROUTES } from "@/config/routes";
import type { GatewayError } from "@/contract";
import { settle } from "@/features/gateway/hooks";
import { useGateway } from "@/features/gateway/provider";
import { PasswordInput } from "./password-input";
import { useFocusFirstError } from "./form-focus";
import { useEarlyInput, WAITING_BUTTON } from "./use-early-input";
import { useSession } from "./session-provider";
import { validateSignIn, type FieldErrors, type SignInFields } from "./validation";

// Whatever the failure, the visitor is never told which of the two was wrong.
const WRONG_CREDENTIALS = "Email or password is not correct.";

export function LoginForm({ next }: { readonly next: string }) {
  const gateway = useGateway();
  const { refresh } = useSession();
  const router = useRouter();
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
      const checked = validateSignIn(next);
      setErrors(checked.ok ? {} : checked.errors);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    setSubmitted(true);
    const checked = validateSignIn(values);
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
      setFailure(failureCopy(result.error));
      return;
    }
    await refresh();
    router.replace(next);
  }

  return (
    <form ref={form} method="post" noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-6" aria-label="Sign in">
      {failure ? (
        <Notice tone="danger" title={failure.title}>
          {failure.action}
        </Notice>
      ) : null}
      <Field label="Email" required error={errors.email}>
        <Input
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          spellCheck={false}
          value={values.email}
          onChange={(event) => edit({ ...values, email: event.target.value })}
        />
      </Field>
      <PasswordInput
        label="Password"
        autoComplete="current-password"
        value={values.password}
        error={errors.password}
        onChange={(password) => edit({ ...values, password })}
      />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Button type="submit" loading={pending} disabled={!ready} className={WAITING_BUTTON}>
          Sign in
        </Button>
        <Link href={ROUTES.forgotPassword} className="inline-flex min-h-8 items-center text-sm font-medium pointer-coarse:min-h-11 text-fg underline underline-offset-4">
          Forgot your password?
        </Link>
      </div>
      <p className="text-sm text-fg-muted">
        New here?{" "}
        <Link href={ROUTES.signup} className="font-medium text-fg underline underline-offset-4">
          Create an account
        </Link>
      </p>
    </form>
  );
}

function failureCopy(error: GatewayError): { title: string; action?: string } {
  if (error.code === "UNAUTHENTICATED" || error.code === "VALIDATION") return { title: WRONG_CREDENTIALS };
  return describeError(error);
}
