"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { useSession } from "@/features/auth/session-provider";
import { isSignedIn } from "@/features/auth/session-state";

// A disclosure with the account and sign out. Escape or a press outside closes it and returns focus to the trigger.
export function AccountMenu({ storeName }: { readonly storeName: string }) {
  const { state, signOut } = useSession();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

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
        className="inline-flex min-h-10 items-center rounded-control border border-border-strong bg-surface px-3 text-sm font-medium text-fg hover:bg-surface-sunken"
      >
        Account
      </button>
      {open ? (
        <div id={panelId} className="absolute right-0 z-20 mt-2 flex w-72 max-w-[calc(100vw-2rem)] flex-col gap-4 rounded-card border border-border bg-surface p-4 shadow-float">
          <p className="text-sm font-medium break-words text-fg md:hidden">{storeName}</p>
          <p className="text-sm text-fg-muted">
            {isDemo ? "Demo account, kept in this browser." : <>Signed in as <span className="break-all font-medium text-fg">{state.session.email}</span></>}
          </p>
          {failed ? <p role="alert" className="text-sm text-danger-text">Sign out did not work. Try again.</p> : null}
          <div>
            <Button variant="secondary" size="sm" onClick={() => void onSignOut()}>
              Sign out
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
