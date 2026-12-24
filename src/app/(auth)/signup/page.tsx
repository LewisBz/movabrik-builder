import type { Metadata } from "next";
import { SignUpForm } from "@/features/auth/signup-form";

export const metadata: Metadata = { title: "Create an account" };

export default function SignUpPage() {
  return (
    <>
      <div className="flex flex-col gap-3">
        <h1 className="font-display text-3xl font-semibold text-fg">Create an account</h1>
        <p className="text-fg-muted">You will name your store on the next step.</p>
      </div>
      <SignUpForm />
    </>
  );
}
