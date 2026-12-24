"use client";

import { Input, Select } from "@/components/ui";
import { UI_COPY } from "@/components/ui/copy";
import { useCopy } from "@/i18n/language-context";
import { PHONE_COPY } from "@/features/phone/copy";
import { WHATSAPP_COUNTRIES, type WhatsappCountryCode } from "@/features/phone/whatsapp";
import { WHATSAPP_FIELD_COPY } from "./whatsapp-field-copy";

// The country code and the national number, as one control. The number is validated by the caller.
export function WhatsappField({
  id,
  country,
  number,
  error,
  disabled = false,
  onCountryChange,
  onNumberChange,
}: {
  readonly id: string;
  readonly country: WhatsappCountryCode;
  readonly number: string;
  readonly error: string | null;
  readonly disabled?: boolean;
  readonly onCountryChange: (code: WhatsappCountryCode) => void;
  readonly onNumberChange: (value: string) => void;
}) {
  const selected = WHATSAPP_COUNTRIES.find((item) => item.code === country) ?? WHATSAPP_COUNTRIES[0];
  const names = useCopy(PHONE_COPY).countries;
  const copy = useCopy(WHATSAPP_FIELD_COPY);
  const ui = useCopy(UI_COPY);
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={`${id}-number`} className="text-sm font-medium text-fg">
        {copy.label} <span className="font-normal text-fg-muted">{ui.optional}</span>
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Select
          id={`${id}-country`}
          aria-label={copy.countryCode}
          className="sm:w-48 sm:shrink-0"
          value={country}
          disabled={disabled}
          onChange={(event) => onCountryChange(event.target.value as WhatsappCountryCode)}
        >
          {WHATSAPP_COUNTRIES.map((item) => (
            <option key={item.code} value={item.code}>
              {item.dial === null ? copy.otherCountry : `${names[item.code]} (+${item.dial})`}
            </option>
          ))}
        </Select>
        <Input
          id={`${id}-number`}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          className="min-w-0 flex-1"
          placeholder={copy.placeholder(selected.example)}
          value={number}
          disabled={disabled}
          aria-invalid={error !== null}
          aria-describedby={error === null ? hintId : `${errorId} ${hintId}`}
          onChange={(event) => onNumberChange(event.target.value)}
        />
      </div>
      <p id={hintId} className="text-sm text-fg-muted">
        {copy.hint}
      </p>
      {error === null ? null : (
        <p id={errorId} className="text-sm text-danger-text">
          {error}
        </p>
      )}
    </div>
  );
}
