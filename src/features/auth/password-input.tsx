"use client";

import { useState } from "react";
import { EyeIcon, EyeOffIcon, Field, Input } from "@/components/ui";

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
  return (
    <Field label={label} required error={error} hint={hint}>
      <div className="relative">
        <Input
          name="password"
          type={shown ? "text" : "password"}
          autoComplete={autoComplete}
          spellCheck={false}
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
          <span className="sr-only">Show password</span>
        </button>
      </div>
    </Field>
  );
}
