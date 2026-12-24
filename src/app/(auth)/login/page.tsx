import type { Metadata } from "next";
import { LoginForm } from "@/features/auth/login-form";
import { safeNextPath } from "@/features/auth/safe-next";
import { StartDemoButton } from "@/features/auth/start-demo-button";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: Readonly<{ searchParams: Promise<{ next?: string | string[] }> }>) {
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : undefined);
  return (
    <>
      <h1 className="font-display text-3xl font-semibold text-fg">Sign in</h1>
      <LoginForm next={next} />
      <div className="flex flex-col items-start gap-2 border-t border-border pt-6">
        <p className="text-sm text-fg-muted">Only looking? The demo needs no sign-up.</p>
        <StartDemoButton size="md" variant="secondary" />
      </div>
    </>
  );
}
