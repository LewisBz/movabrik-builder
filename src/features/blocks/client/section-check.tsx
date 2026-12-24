"use client";

import { useState, type ReactNode } from "react";
import { rendersOnServer } from "@/features/blocks/client/server-probe";

interface SectionCheckProps {
  readonly sectionId: string;
  readonly fallback: ReactNode;
  readonly children: ReactNode;
}

const FAILED = "data-server-failed";

// Error boundaries do nothing on the server, and a Suspense boundary makes React stream big sections out of order, so
// they would be missing without JavaScript. So the server tries each section first and sends the fallback for one that
// fails. The browser reads that answer back from the markup, so that both render the same thing.
export function SectionCheck(props: SectionCheckProps) {
  return typeof window === "undefined" ? <ServerCheck {...props} /> : <BrowserCheck {...props} />;
}

// No hooks here: the trial render runs inside this one.
function ServerCheck({ sectionId, fallback, children }: SectionCheckProps) {
  return rendersOnServer(children, sectionId) ? children : <Failed sectionId={sectionId}>{fallback}</Failed>;
}

function BrowserCheck({ sectionId, fallback, children }: SectionCheckProps) {
  // Read while hydrating, before React touches the markup. A section first rendered in the browser has no marker.
  const [failed] = useState(() => document.querySelector(`[${FAILED}="${CSS.escape(sectionId)}"]`) !== null);
  return failed ? <Failed sectionId={sectionId}>{fallback}</Failed> : children;
}

function Failed({ sectionId, children }: { readonly sectionId: string; readonly children: ReactNode }) {
  return (
    <div className="contents" {...{ [FAILED]: sectionId }}>
      {children}
    </div>
  );
}
