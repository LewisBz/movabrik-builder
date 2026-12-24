"use client";

import { useId, useState } from "react";
import { Button, ButtonLink, UserIcon, useDisclosure } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { useSession } from "@/features/auth/session-provider";
import { isSignedIn } from "@/features/auth/session-state";
import { LanguageChoice } from "@/i18n/language-choice";
import { useLanguage } from "@/i18n/language-context";
import { localPath } from "@/i18n/paths";
import { SHELL_COPY } from "./copy";
import { leaveOr } from "./leave-guard";

// A disclosure with the account and sign out. Escape or a press outside closes it and returns focus to the trigger.
// `storeHref` is the public store, or null while there is none.
export function AccountMenu({ storeName, storeHref }: { readonly storeName: string; readonly storeHref: string | null }) {
  const { state, signOut } = useSession();
  const language = useLanguage();
  const { account: copy, viewStore } = SHELL_COPY[language];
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
        <span className="max-sm:sr-only">{copy.open}</span>
      </button>
      {open ? (
        <div id={panelId} className="absolute right-0 z-20 mt-2 flex w-72 max-w-[calc(100vw-2rem)] origin-top-right flex-col gap-4 rounded-card panel-in border border-border bg-surface p-4 shadow-float">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium break-words text-fg lg:hidden">{storeName}</p>
            <p className="text-sm text-fg-muted">
              {isDemo ? copy.demo : <>{copy.signedInAs} <span className="font-medium break-all text-fg">{state.session.email}</span></>}
            </p>
          </div>
          {storeHref === null ? null : (
            <ButtonLink href={storeHref} variant="secondary" size="sm" className="self-start sm:hidden">
              {viewStore}
            </ButtonLink>
          )}
          {isDemo ? (
            <div className="flex flex-col items-start gap-2">
              <p className="text-sm text-fg-muted">{copy.newStore}</p>
              <ButtonLink href={localPath(ROUTES.signup, language)} variant="secondary" size="sm">
                {copy.create}
              </ButtonLink>
            </div>
          ) : null}
          <div className="flex flex-col gap-2 border-t border-border pt-4">
            <p className="text-sm font-medium text-fg">{copy.language}</p>
            <LanguageChoice label={copy.language} />
          </div>
          <div className="flex flex-col items-start gap-2 border-t border-border pt-3">
            {failed ? <p role="alert" className="text-sm text-danger-text">{copy.signOutFailed}</p> : null}
            <Button variant="ghost" size="sm" className="-ml-3" onClick={() => leaveOr(() => void onSignOut(), isDemo ? copy.demoIsLost : undefined)}>
              {copy.signOut}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
