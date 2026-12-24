"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { copyAddress } from "@/features/versions/copy-address";
import { useCopy } from "@/i18n/language-context";
import { ORDER_PANEL_COPY } from "./order-panel-copy";

// Copies a text and says next to the button whether it worked. The panels of orders and customers share it.
export function CopyButton({ label, text }: { readonly label: string; readonly text: string }) {
  const texts = useCopy(ORDER_PANEL_COPY);
  const [result, setResult] = useState<"idle" | "copied" | "failed">("idle");
  async function copy() {
    const ok = await copyAddress(text);
    setResult(ok ? "copied" : "failed");
  }
  return (
    <span className={result === "idle" ? "inline-flex items-center" : "inline-flex items-center gap-2"}>
      <Button variant="secondary" size="sm" onClick={() => void copy()}>
        {label}
      </Button>
      <span role="status" className="text-xs text-fg-muted">
        {result === "copied" ? texts.copied : result === "failed" ? texts.copyBlocked : ""}
      </span>
    </span>
  );
}
