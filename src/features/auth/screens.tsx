import type { Language } from "@/i18n/language";
import { AUTH_COPY } from "./copy";
import { CreateStoreForm } from "./create-store-form";
import { ForgotPasswordForm } from "./forgot-password-form";
import { LoginForm } from "./login-form";
import { RequireSession } from "./require-session";
import { ResetPasswordForm } from "./reset-password-form";
import { SignUpForm } from "./signup-form";
import { StartDemoButton } from "./start-demo-button";

// The screens of the sign-in pages. Each address renders one of them with its own language.

export function LoginScreen({ language, next }: { readonly language: Language; readonly next: string }) {
  const copy = AUTH_COPY[language].login;
  return (
    <>
      <h1 className="font-display text-3xl font-semibold text-fg">{copy.title}</h1>
      <LoginForm next={next} />
      <div className="flex flex-col items-start gap-2 border-t border-border pt-6">
        <p className="text-sm text-fg-muted">{copy.onlyLooking}</p>
        <StartDemoButton size="md" variant="secondary" />
      </div>
    </>
  );
}

export function SignUpScreen({ language }: { readonly language: Language }) {
  const copy = AUTH_COPY[language].signup;
  return (
    <>
      <div className="flex flex-col gap-3">
        <h1 className="font-display text-3xl font-semibold text-fg">{copy.title}</h1>
        <p className="text-fg-muted">{copy.lead}</p>
      </div>
      <SignUpForm />
    </>
  );
}

export function ForgotPasswordScreen({ language }: { readonly language: Language }) {
  const copy = AUTH_COPY[language].forgotPassword;
  return (
    <>
      <div className="flex flex-col gap-3">
        <h1 className="font-display text-3xl font-semibold text-fg">{copy.title}</h1>
        <p className="text-fg-muted">{copy.lead}</p>
      </div>
      <ForgotPasswordForm />
    </>
  );
}

export function ResetPasswordScreen({ language, token }: { readonly language: Language; readonly token: string }) {
  const copy = AUTH_COPY[language].resetPassword;
  return (
    <>
      <div className="flex flex-col gap-3">
        <h1 className="font-display text-3xl font-semibold text-fg">{copy.title}</h1>
        <p className="text-fg-muted">{copy.lead}</p>
      </div>
      <ResetPasswordForm token={token} />
    </>
  );
}

export function CreateStoreScreen({ language }: { readonly language: Language }) {
  const copy = AUTH_COPY[language].createStore;
  return (
    <RequireSession>
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <h1 className="font-display text-3xl font-semibold text-fg">{copy.title}</h1>
          <p className="text-fg-muted">{copy.lead}</p>
        </div>
        <CreateStoreForm />
      </div>
    </RequireSession>
  );
}
