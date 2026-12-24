import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/features/auth/forgot-password-form";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <div className="flex flex-col gap-3">
        <h1 className="font-display text-3xl font-semibold text-fg">Reset your password</h1>
        <p className="text-fg-muted">Enter the email you use for your account.</p>
      </div>
      <ForgotPasswordForm />
    </>
  );
}
