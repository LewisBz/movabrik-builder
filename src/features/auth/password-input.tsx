"use client";

import { useState } from "react";
import { EyeIcon, EyeOffIcon, Input } from "@/components/ui";
import { useCopy } from "@/i18n/language-context";
import { AuthField } from "./auth-field";
import { AUTH_COPY } from "./copy";

interface PasswordInputProps {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly error?: string;
  readonly hint?: string;
  readonly autoComplete: "current-password" | "new-password";
}

// A password field with a control inside it that shows or hides the text. The button keeps its name and
// reports its state with aria-pressed.
export function PasswordInput({ label, value, onChange, error, hint, autoComplete }: PasswordInputProps) {
  const [shown, setShown] = useState(false);
  const copy = useCopy(AUTH_COPY).field;
  return (
    <AuthField label={label} required error={error} hint={hint}>
      {({ id, invalid, describedBy }) => (
        <div className="relative">
          <Input
            id={id}
            name="password"
            type={shown ? "text" : "password"}
            autoComplete={autoComplete}
            spellCheck={false}
            required
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            className="pr-12"
          />
          <button
            type="button"
            aria-pressed={shown}
            onClick={() => setShown((current) => !current)}
            className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center rounded-control text-fg-muted hover:text-fg"
          >
            {shown ? <EyeOffIcon /> : <EyeIcon />}
            <span className="sr-only">{copy.showPassword}</span>
          </button>
        </div>
      )}
    </AuthField>
  );
}
