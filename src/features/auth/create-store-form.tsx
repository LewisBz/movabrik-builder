"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Input, Notice } from "@/components/ui";
import { describeError } from "@/config/errors";
import { ROUTES } from "@/config/routes";
import type { Store } from "@/contract";
import { settle } from "@/features/gateway/hooks";
import { useGateway } from "@/features/gateway/provider";
import { useFocusFirstError } from "./form-focus";
import { validateStoreName } from "./validation";

type Step = { readonly kind: "name" } | { readonly kind: "catalogue"; readonly store: Store };

// Creates the first store, then imports the supplier catalogue into it. A failed import keeps the store
// and retries only the import, so a second click never creates a second store.
export function CreateStoreForm() {
  const gateway = useGateway();
  const router = useRouter();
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
    const checked = validateStoreName(name);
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
      busy.current = false;
      setPending(false);
      // A store already exists for this account: open it.
      if (created.error.code === "CONFLICT") router.replace(ROUTES.builder);
      else setFailure(describeError(created.error));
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
    busy.current = false;
    setPending(false);
    if (!imported.ok) {
      setFailure({ title: "Your store was created, but the supplier products did not load.", action: "Try again to load them." });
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
            Try again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form ref={form} noValidate onSubmit={(event) => void createStore(event)} className="flex flex-col gap-6" aria-label="Name your store">
      {failure ? (
        <Notice tone="danger" title={failure.title}>
          {failure.action}
        </Notice>
      ) : null}
      <Field label="Store name" required hint="Visitors see this name. You can change it later." error={error}>
        <Input
          name="storeName"
          autoComplete="organization"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (error) setError(validateStoreName(event.target.value).ok ? undefined : error);
          }}
        />
      </Field>
      <div>
        <Button type="submit" loading={pending}>
          Create store
        </Button>
      </div>
    </form>
  );
}
