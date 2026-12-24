"use client";

import { useRef, useState } from "react";
import { Button, ButtonLink, Dialog, ExternalLinkIcon, Input } from "@/components/ui";
import { copyAddress, whatsappShareUrl } from "./copy-address";
import { WhatsappField } from "./whatsapp-field";
import { normaliseWhatsapp, splitWhatsapp, type WhatsappCountryCode } from "@/features/phone/whatsapp";

// Each dialog returns an error message to show, or null when it has finished and may close.
export type DialogAnswer = Promise<string | null>;

const NAME_MIN = 2;
const NAME_MAX = 60;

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
  const initial = splitWhatsapp(storedPhone);
  const [country, setCountry] = useState<WhatsappCountryCode>(initial.code);
  const [number, setNumber] = useState(initial.national);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  async function submit() {
    const checked = normaliseWhatsapp(country, number);
    if (!checked.ok) {
      setFieldError(checked.message);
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
      title="Publish your store"
      description="Your store goes live at this address. Visitors see the version you publish."
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button loading={busy} loadingLabel="Publishing" onClick={() => void submit()}>
            Publish store
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-fg">Store address</p>
        <p className="rounded-control bg-surface-sunken px-3 py-2 text-sm break-all text-fg">{address || "Your store address"}</p>
      </div>
      <WhatsappField
        id="first-publish-whatsapp"
        country={country}
        number={number}
        error={fieldError}
        disabled={busy}
        onCountryChange={setCountry}
        onNumberChange={(value) => {
          setNumber(value);
          setFieldError(null);
        }}
      />
      {formError === null ? null : (
        <p role="alert" className="text-sm text-danger-text">
          {formError}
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
  const initial = splitWhatsapp(storedPhone);
  const [draftName, setDraftName] = useState(name);
  const [country, setCountry] = useState<WhatsappCountryCode>(initial.code);
  const [number, setNumber] = useState(initial.national);
  const [nameError, setNameError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  async function submit() {
    const trimmed = draftName.trim();
    const nameProblem = trimmed.length < NAME_MIN || trimmed.length > NAME_MAX ? `Use ${NAME_MIN} to ${NAME_MAX} characters.` : null;
    const checked = normaliseWhatsapp(country, number);
    const phoneProblem = checked.ok ? null : checked.message;
    setNameError(nameProblem);
    setPhoneError(phoneProblem);
    if (nameProblem !== null || !checked.ok) return;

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
      title="Store settings"
      description="The name and the WhatsApp number that receives orders."
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button loading={busy} loadingLabel="Saving" onClick={() => void submit()}>
            Save settings
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <label htmlFor="settings-name" className="text-sm font-medium text-fg">
          Store name
        </label>
        <Input
          id="settings-name"
          value={draftName}
          maxLength={NAME_MAX}
          disabled={busy}
          aria-invalid={nameError !== null}
          aria-describedby="settings-name-hint"
          onChange={(event) => {
            setDraftName(event.target.value);
            setNameError(null);
          }}
        />
        <p id="settings-name-hint" className="text-sm text-fg-muted">
          The Navbar keeps its own copy of the name. Changing it here does not change the Navbar.
        </p>
        {nameError === null ? null : <p className="text-sm text-danger-text">{nameError}</p>}
      </div>
      <WhatsappField
        id="settings-whatsapp"
        country={country}
        number={number}
        error={phoneError}
        disabled={busy}
        onCountryChange={setCountry}
        onNumberChange={(value) => {
          setNumber(value);
          setPhoneError(null);
        }}
      />
      {formError === null ? null : (
        <p role="alert" className="text-sm text-danger-text">
          {formError}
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
  const field = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState<string | null>(null);

  async function copy() {
    if (await copyAddress(address)) {
      setNote("Address copied.");
      return;
    }
    // The browser blocked the clipboard: the address is selected, so the visitor can copy it by hand.
    field.current?.select();
    setNote("Copying is blocked here. The address is selected: press Ctrl+C or Cmd+C.");
  }

  return (
    <Dialog
      open={open}
      title="Your store is live"
      description="Share this address. Visitors see the version you published."
      onClose={onClose}
      footer={
        <Button onClick={onClose} variant="secondary">
          Done
        </Button>
      }
    >
      {savedNote === undefined ? null : <p className="text-sm text-fg">{savedNote}</p>}
      <div className="flex flex-col gap-3">
        <label htmlFor="live-address" className="text-sm font-medium text-fg">
          Store address
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input id="live-address" ref={field} readOnly value={address} className="min-w-0 flex-1" onFocus={(event) => event.currentTarget.select()} />
          <Button variant="secondary" data-autofocus onClick={() => void copy()}>
            Copy address
          </Button>
        </div>
        <p role="status" className="min-h-5 text-sm text-fg-muted">
          {note}
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <ButtonLink href={address} target="_blank" rel="noopener noreferrer" variant="secondary" icon={<ExternalLinkIcon className="size-4" />}>
          Open store
        </ButtonLink>
        <ButtonLink href={whatsappShareUrl(storeName, address)} target="_blank" rel="noopener noreferrer" variant="secondary">
          Share on WhatsApp
        </ButtonLink>
      </div>
    </Dialog>
  );
}
