import { ButtonLink } from "@/components/ui";
import { ROUTES } from "@/config/routes";

export function DemoNotice() {
  return (
    <div className="border-b border-border bg-accent-subtle">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 text-sm text-fg sm:px-6">
        <p>This is a demo kept in this browser. Create an account to keep your store.</p>
        <ButtonLink href={ROUTES.signup} variant="ghost" size="sm">
          Create an account
        </ButtonLink>
      </div>
    </div>
  );
}
