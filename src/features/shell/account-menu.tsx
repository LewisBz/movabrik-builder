"use client";

import { useId, useState } from "react";
import { Button, ButtonLink, UserIcon, useDisclosure } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { useSession } from "@/features/auth/session-provider";
import { isSignedIn } from "@/features/auth/session-state";
import { leaveOr } from "./leave-guard";

// A disclosure with the account and sign out. Escape or a press outside closes it and returns focus to the trigger.
export function AccountMenu({ storeName }: { readonly storeName: string }) {
  const { state, signOut } = useSession();
  const { open, setOpen, root, trigger } = useDisclosure();
  const [failed, setFailed] = useState(false);
  const panelId = useId();

  if (!isSignedIn(state)) return null;
  const isDemo = state.status === "demo";

  async function onSignOut() {
    setFailed(false);
    const result = await signOut();
    if (!result.ok) setFailed(true);
  }

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-control border border-border-strong bg-surface text-sm font-medium text-fg pressable hover:bg-surface-sunken sm:px-3 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
      >
        <UserIcon className="sm:hidden" />
        <span className="max-sm:sr-only">Account</span>
      </button>
      {open ? (
        <div id={panelId} className="absolute right-0 z-20 mt-2 flex w-72 max-w-[calc(100vw-2rem)] origin-top-right flex-col gap-4 rounded-card panel-in border border-border bg-surface p-4 shadow-float">
          <p className="text-sm font-medium break-words text-fg md:hidden">{storeName}</p>
          <p className="text-sm text-fg-muted">
            {isDemo ? "Demo account. Only this browser can open it." : <>Signed in as <span className="break-all font-medium text-fg">{state.session.email}</span></>}
          </p>
          {isDemo ? (
            <div className="flex flex-col items-start gap-2">
              <p className="text-sm text-fg-muted">Creating an account starts a new store; this one stays here.</p>
              <ButtonLink href={ROUTES.signup} variant="secondary" size="sm">
                Create an account
              </ButtonLink>
            </div>
          ) : null}
          {failed ? <p role="alert" className="text-sm text-danger-text">Sign out did not work. Try again.</p> : null}
          <div>
            <Button variant="secondary" size="sm" onClick={() =>
                leaveOr(
                  () => void onSignOut(),
                  isDemo ? "A demo store cannot be opened again after signing out, so your unsaved changes are lost with it." : undefined,
                )
              }>
              Sign out
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
