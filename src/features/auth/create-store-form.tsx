"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button, Input, Notice } from "@/components/ui";
import { describeError } from "@/config/errors";
import { ROUTES } from "@/config/routes";
import type { Store } from "@/contract";
import { settle } from "@/features/gateway/hooks";
import { useGateway } from "@/features/gateway/provider";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { AuthField } from "./auth-field";
import { AUTH_COPY } from "./copy";
import { useFocusFirstError } from "./form-focus";
import { validateStoreName } from "./validation";

type Step = { readonly kind: "name" } | { readonly kind: "catalogue"; readonly store: Store };

// Creates the first store, then imports the supplier catalogue into it. A failed import keeps the store
// and retries only the import, so a second click never creates a second store.
export function CreateStoreForm() {
  const gateway = useGateway();
  const router = useRouter();
  const language = useLanguage();
  const copy = useCopy(AUTH_COPY).createStore;
  const [name, setName] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const [step, setStep] = useState<Step>({ kind: "name" });
  const [failure, setFailure] = useState<{ title: string; action?: string } | null>(null);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const [form, focusFirstError] = useFocusFirstError();

  async function createStore(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const checked = validateStoreName(name, language);
    if (!checked.ok) {
      setError(checked.message);
      focusFirstError();
      return;
    }
    setError(undefined);
    setFailure(null);
    busy.current = true;
    setPending(true);
    const created = await settle(() => gateway.createStore({ name: checked.name }));
    if (!created.ok) {
      // A store already exists for this account: open it. The button stays busy until the builder arrives.
      if (created.error.code === "CONFLICT") {
        router.replace(ROUTES.builder);
        return;
      }
      busy.current = false;
      setPending(false);
      setFailure(describeError(created.error, language));
      return;
    }
    setStep({ kind: "catalogue", store: created.data });
    await importCatalogue(created.data);
  }

  async function importCatalogue(store: Store) {
    busy.current = true;
    setPending(true);
    setFailure(null);
    const imported = await settle(() => gateway.importCatalog(store.id));
    if (!imported.ok) {
      busy.current = false;
      setPending(false);
      setFailure({ title: copy.loadFailed, action: copy.loadFailedAction });
      return;
    }
    router.replace(ROUTES.builder);
  }

  if (step.kind === "catalogue" && failure !== null) {
    return (
      <div className="flex flex-col gap-6">
        <Notice tone="danger" title={failure.title}>
          {failure.action}
        </Notice>
        <div>
          <Button loading={pending} onClick={() => void importCatalogue(step.store)}>
            {copy.retry}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form ref={form} noValidate onSubmit={(event) => void createStore(event)} className="flex flex-col gap-5" aria-label={copy.form}>
      {failure ? (
        <Notice tone="danger" title={failure.title}>
          {failure.action}
        </Notice>
      ) : null}
      <AuthField label={copy.name} required hint={copy.hint} error={error}>
        {({ id, invalid, describedBy }) => (
          <Input
            id={id}
            name="storeName"
            autoComplete="organization"
            required
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (error) setError(validateStoreName(event.target.value, language).ok ? undefined : error);
            }}
          />
        )}
      </AuthField>
      <div>
        <Button type="submit" loading={pending} className="w-full sm:w-auto">
          {copy.submit}
        </Button>
      </div>
    </form>
  );
}
