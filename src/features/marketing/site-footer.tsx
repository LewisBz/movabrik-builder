import Link from "next/link";
import { Logo } from "@/components/ui";
import { ROUTES } from "@/config/routes";

const LINK = "inline-flex min-h-8 items-center text-fg-muted hover:text-fg pointer-coarse:min-h-11";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-8 md:flex-row md:items-start md:justify-between">
        <div className="flex flex-col gap-3">
          <Logo className="text-base" />
          <p className="max-w-xs text-sm text-fg-muted">A store builder for people who sell without a technical team.</p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-10 gap-y-1 text-sm sm:grid-cols-3">
          <a href="#example" className={LINK}>See an example</a>
          <a href="#how-it-works" className={LINK}>How it works</a>
          <a href="#plans" className={LINK}>Plans</a>
          <Link href={ROUTES.login} className={LINK}>Sign in</Link>
          <Link href={ROUTES.signup} className={LINK}>Create an account</Link>
          <Link href={ROUTES.forgotPassword} className={LINK}>Forgot your password?</Link>
        </nav>
      </div>
      <p className="border-t border-border px-6 py-4 text-center text-sm text-fg-subtle">
        © {new Date().getFullYear()} Movabrik Builder
      </p>
    </footer>
  );
}
