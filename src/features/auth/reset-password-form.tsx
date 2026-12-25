"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { Button, Notice } from "@/components/ui";
import { describeError } from "@/config/errors";
import { ROUTES } from "@/config/routes";
import { settle } from "@/features/gateway/hooks";
import { useGateway } from "@/features/gateway/provider";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { localPath } from "@/i18n/paths";
import { AUTH_COPY } from "./copy";
import { useFocusFirstError } from "./form-focus";
import { PasswordInput } from "./password-input";
import { useEarlyInput, WAITING_BUTTON } from "./use-early-input";
import { validateNewPassword } from "./validation";

const LINK = "inline-flex min-h-8 items-center font-medium text-fg underline underline-offset-4 pointer-coarse:min-h-11";

// The token comes in the link of the email. Without one there is nothing to send, so the page offers a new link.
export function ResetPasswordForm({ token }: { readonly token: string }) {
  const gateway = useGateway();
  const language = useLanguage();
  const copy = useCopy(AUTH_COPY);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const [outcome, setOutcome] = useState<"open" | "done" | "expired">(token === "" ? "expired" : "open");
  const [failure, setFailure] = useState<{ title: string; action?: string } | null>(null);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const [form, focusFirstError] = useFocusFirstError();
  const ready = useEarlyInput(form, (typed) => setPassword((current) => typed.password ?? current));

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const problem = validateNewPassword(password, language);
    setError(problem);
    if (problem !== undefined) {
      focusFirstError();
      return;
    }
    setFailure(null);
    busy.current = true;
    setPending(true);
    const result = await settle(() => gateway.resetPassword({ token, newPassword: password }));
    busy.current = false;
    setPending(false);
    if (result.ok) setOutcome("done");
    else if (result.error.code === "NOT_FOUND") setOutcome("expired");
    else setFailure(describeError(result.error, language));
  }

  if (outcome === "done") {
    return (
      <Notice tone="success" title={copy.resetPassword.done}>
        <Link href={localPath(ROUTES.login, language)} className={LINK}>
          {copy.resetPassword.signIn}
        </Link>
      </Notice>
    );
  }
  if (outcome === "expired") {
    return (
      <Notice tone="danger" title={copy.resetPassword.expired}>
        <p>{copy.resetPassword.expiredText}</p>
        <Link href={localPath(ROUTES.forgotPassword, language)} className={LINK}>
          {copy.resetPassword.askAgain}
        </Link>
      </Notice>
    );
  }

  return (
    <form ref={form} method="post" noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-5" aria-label={copy.resetPassword.form}>
      {failure ? (
        <Notice tone="danger" title={failure.title}>
          {failure.action}
        </Notice>
      ) : null}
      <PasswordInput
        label={copy.resetPassword.field}
        autoComplete="new-password"
        hint={copy.field.passwordHint}
        value={password}
        error={error}
        onChange={(next) => {
          setPassword(next);
          if (error) setError(validateNewPassword(next, language));
        }}
      />
      <div>
        <Button type="submit" loading={pending} disabled={!ready} className={`${WAITING_BUTTON} w-full sm:w-auto`}>
          {copy.resetPassword.submit}
        </Button>
      </div>
    </form>
  );
}
