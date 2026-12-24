"use client";

import { useRef, useState } from "react";
import { Button, ButtonLink, Dialog, ExternalLinkIcon, Input } from "@/components/ui";
import type { GatewayError } from "@/contract";
import { useCopy, useLanguage } from "@/i18n/language-context";
import type { Language } from "@/i18n/language";
import { normaliseWhatsapp, splitWhatsapp, type WhatsappCountryCode } from "@/features/phone/whatsapp";
import { copyAddress, whatsappShareUrl } from "./copy-address";
import { DIALOG_COPY } from "./dialog-copy";
import { WhatsappField } from "./whatsapp-field";
import { publishFailureText, settingsFailureMessage, type PublishFailure } from "./publish-messages";

// What a dialog failed with, kept as the outcome itself: its words are read in the language on screen.
export type DialogProblem = { readonly kind: "publish"; readonly failure: PublishFailure } | { readonly kind: "settings"; readonly error: GatewayError };

// Each dialog returns what went wrong, or null when it has finished and may close.
export type DialogAnswer = Promise<DialogProblem | null>;

const NAME_MIN = 2;
const NAME_MAX = 60;

function problemText(problem: DialogProblem, language: Language): string {
  return problem.kind === "publish" ? publishFailureText(problem.failure, language) : settingsFailureMessage(problem.error, language);
}

// The WhatsApp number that was refused, read again in the current language.
function phoneProblem(country: WhatsappCountryCode, number: string, language: Language): string | null {
  const checked = normaliseWhatsapp(country, number, language);
  return checked.ok ? null : checked.message;
}

interface RefusedNumber {
  readonly country: WhatsappCountryCode;
  readonly number: string;
}

// The first publication: the public address and the WhatsApp number that receives orders, both optional to change.
export function FirstPublishDialog({
  open,
  address,
  storedPhone,
  busy,
  onClose,
  onPublish,
}: {
  readonly open: boolean;
  readonly address: string;
  readonly storedPhone: string | null;
  readonly busy: boolean;
  readonly onClose: () => void;
  readonly onPublish: (whatsappPhone: string | null | undefined) => DialogAnswer;
}) {
  const language = useLanguage();
  const copy = useCopy(DIALOG_COPY);
  const initial = splitWhatsapp(storedPhone);
  const [country, setCountry] = useState<WhatsappCountryCode>(initial.code);
  const [number, setNumber] = useState(initial.national);
  const [fieldError, setFieldError] = useState<RefusedNumber | null>(null);
  const [formError, setFormError] = useState<DialogProblem | null>(null);

  async function submit() {
    const checked = normaliseWhatsapp(country, number);
    if (!checked.ok) {
      setFieldError({ country, number });
      return;
    }
    setFieldError(null);
    setFormError(null);
    // Only a changed number is sent, so publishing alone never rewrites the stored settings.
    const changed = checked.value !== storedPhone ? checked.value : undefined;
    setFormError(await onPublish(changed));
  }

  return (
    <Dialog
      open={open}
      title={copy.publishTitle}
      description={copy.publishDescription}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {copy.cancel}
          </Button>
          <Button loading={busy} loadingLabel={copy.publishing} onClick={() => void submit()}>
            {copy.publishStore}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-fg">{copy.storeAddress}</p>
        <p className="rounded-control bg-surface-sunken px-3 py-2 text-sm break-all text-fg">{address || copy.yourAddress}</p>
      </div>
      <WhatsappField
        id="first-publish-whatsapp"
        country={country}
        number={number}
        error={fieldError === null ? null : phoneProblem(fieldError.country, fieldError.number, language)}
        disabled={busy}
        onCountryChange={setCountry}
        onNumberChange={(value) => {
          setNumber(value);
          setFieldError(null);
        }}
      />
      {formError === null ? null : (
        <p role="alert" className="text-sm text-danger-text">
          {problemText(formError, language)}
        </p>
      )}
    </Dialog>
  );
}

// Store settings: the name and the WhatsApp number, changed from one place after publishing.
export function StoreSettingsDialog({
  open,
  name,
  storedPhone,
  busy,
  onClose,
  onSave,
}: {
  readonly open: boolean;
  readonly name: string;
  readonly storedPhone: string | null;
  readonly busy: boolean;
  readonly onClose: () => void;
  readonly onSave: (changes: { readonly name?: string; readonly whatsappPhone?: string | null }) => DialogAnswer;
}) {
  const language = useLanguage();
  const copy = useCopy(DIALOG_COPY);
  const initial = splitWhatsapp(storedPhone);
  const [draftName, setDraftName] = useState(name);
  const [country, setCountry] = useState<WhatsappCountryCode>(initial.code);
  const [number, setNumber] = useState(initial.national);
  const [nameError, setNameError] = useState(false);
  const [phoneError, setPhoneError] = useState<RefusedNumber | null>(null);
  const [formError, setFormError] = useState<DialogProblem | null>(null);

  async function submit() {
    const trimmed = draftName.trim();
    const nameProblem = trimmed.length < NAME_MIN || trimmed.length > NAME_MAX;
    const checked = normaliseWhatsapp(country, number);
    setNameError(nameProblem);
    setPhoneError(checked.ok ? null : { country, number });
    if (nameProblem || !checked.ok) return;

    const changes: { name?: string; whatsappPhone?: string | null } = {};
    if (trimmed !== name) changes.name = trimmed;
    if (checked.value !== storedPhone) changes.whatsappPhone = checked.value;
    setFormError(null);
    if (Object.keys(changes).length === 0) {
      onClose();
      return;
    }
    setFormError(await onSave(changes));
  }

  return (
    <Dialog
      open={open}
      title={copy.settingsTitle}
      description={copy.settingsDescription}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {copy.cancel}
          </Button>
          <Button loading={busy} loadingLabel={copy.saving} onClick={() => void submit()}>
            {copy.saveSettings}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <label htmlFor="settings-name" className="text-sm font-medium text-fg">
          {copy.storeName}
        </label>
        <Input
          id="settings-name"
          value={draftName}
          maxLength={NAME_MAX}
          disabled={busy}
          aria-invalid={nameError}
          aria-describedby="settings-name-hint"
          onChange={(event) => {
            setDraftName(event.target.value);
            setNameError(false);
          }}
        />
        <p id="settings-name-hint" className="text-sm text-fg-muted">
          {copy.navbarHint}
        </p>
        {nameError ? <p className="text-sm text-danger-text">{copy.nameLength(NAME_MIN, NAME_MAX)}</p> : null}
      </div>
      <WhatsappField
        id="settings-whatsapp"
        country={country}
        number={number}
        error={phoneError === null ? null : phoneProblem(phoneError.country, phoneError.number, language)}
        disabled={busy}
        onCountryChange={setCountry}
        onNumberChange={(value) => {
          setNumber(value);
          setPhoneError(null);
        }}
      />
      {formError === null ? null : (
        <p role="alert" className="text-sm text-danger-text">
          {problemText(formError, language)}
        </p>
      )}
    </Dialog>
  );
}

// The success state after a publish: the link, copying with a fallback, opening it and sharing it.
export function LiveDialog({
  open,
  address,
  storeName,
  savedNote,
  onClose,
}: {
  readonly open: boolean;
  readonly address: string;
  readonly storeName: string;
  // Said when publishing had to save the unsaved changes first.
  readonly savedNote?: string;
  readonly onClose: () => void;
}) {
  const language = useLanguage();
  const copy = useCopy(DIALOG_COPY);
  const field = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState<"copied" | "blocked" | null>(null);

  async function copyTheAddress() {
    if (await copyAddress(address)) {
      setNote("copied");
      return;
    }
    // The browser blocked the clipboard: the address is selected, so the visitor can copy it by hand.
    field.current?.select();
    setNote("blocked");
  }

  return (
    <Dialog
      open={open}
      title={copy.liveTitle}
      description={copy.liveDescription}
      onClose={onClose}
      footer={
        <Button onClick={onClose} variant="secondary">
          {copy.done}
        </Button>
      }
    >
      {savedNote === undefined ? null : <p className="text-sm text-fg">{savedNote}</p>}
      <div className="flex flex-col gap-3">
        <label htmlFor="live-address" className="text-sm font-medium text-fg">
          {copy.storeAddress}
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input id="live-address" ref={field} readOnly value={address} className="min-w-0 flex-1" onFocus={(event) => event.currentTarget.select()} />
          <Button variant="secondary" data-autofocus onClick={() => void copyTheAddress()}>
            {copy.copyAddress}
          </Button>
        </div>
        <p role="status" className="min-h-5 text-sm text-fg-muted">
          {note === "copied" ? copy.addressCopied : note === "blocked" ? copy.copyBlocked : null}
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <ButtonLink href={address} target="_blank" rel="noopener noreferrer" variant="secondary" icon={<ExternalLinkIcon className="size-4" />}>
          {copy.openStore}
        </ButtonLink>
        <ButtonLink href={whatsappShareUrl(storeName, address, language)} target="_blank" rel="noopener noreferrer" variant="secondary">
          {copy.shareWhatsapp}
        </ButtonLink>
      </div>
    </Dialog>
  );
}
