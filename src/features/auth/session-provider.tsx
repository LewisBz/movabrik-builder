"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Result } from "@/contract";
import { settle } from "@/features/gateway/hooks";
import { useOutsideChanges } from "@/features/gateway/outside-changes";
import { useGateway } from "@/features/gateway/provider";
import { sessionStateFrom, type SessionState } from "./session-state";

export interface SessionContextValue {
  readonly state: SessionState;
  // Reads the session again. Used after sign-in, sign-up and the demo start.
  readonly refresh: () => Promise<void>;
  readonly signOut: () => Promise<Result<null>>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

// Holds the session for every screen under it. It reads the session once on mount and again when another tab changes
// it or this one comes back to the front, so a sign-out in one tab signs out the others.
export function SessionProvider({ children }: Readonly<{ children: ReactNode }>) {
  const gateway = useGateway();
  const [state, setState] = useState<SessionState>({ status: "loading" });
  // Only the newest answer may be written: an older read that finishes late is ignored.
  const newest = useRef(0);

  const refresh = useCallback(async () => {
    const ticket = ++newest.current;
    const result = await settle(() => gateway.getSession());
    if (ticket === newest.current) setState(sessionStateFrom(result));
  }, [gateway]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // A read that fails for another reason, such as no network, must not send a signed-in merchant away.
  useOutsideChanges(() => {
    const ticket = ++newest.current;
    void settle(() => gateway.getSession()).then((result) => {
      if (ticket === newest.current && result.ok) setState(sessionStateFrom(result));
    });
  });

  const signOut = useCallback(async () => {
    const result = await settle(() => gateway.signOut());
    if (result.ok) {
      newest.current++;
      setState({ status: "signed-out", ended: "by-user" });
    }
    return result;
  }, [gateway]);

  const value = useMemo(() => ({ state, refresh, signOut }), [state, refresh, signOut]);
  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (value === null) throw new Error("useSession must be used inside SessionProvider");
  return value;
}
