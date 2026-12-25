"use client";

import { useId, useState, type FormEvent } from "react";
import { Button, Dialog, Field, Input, Notice } from "@/components/ui";
import { describeError } from "@/config/errors";
import { LIMITS, type AssetRef, type GatewayError, type Product, type Store, type StorefrontGateway } from "@/contract";
import { useFocusFirstError } from "@/features/auth/form-focus";
import { useGatewayAction } from "@/features/gateway/hooks";
import { PhotoLibrary } from "@/features/photos";
import { parsePrice } from "@/features/profit/price-input";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { PRODUCT_DIALOGS_COPY } from "./product-dialogs-copy";

interface AddProductDialogProps {
  readonly open: boolean;
  readonly store: Store;
  readonly categories: readonly string[];
  readonly onClose: () => void;
  readonly onAdded: (product: Product) => void;
}

// Give it a new key each time it opens, so every product starts from an empty form.
export function AddProductDialog({ open, store, categories, onClose, onAdded }: AddProductDialogProps) {
  const copy = useCopy(PRODUCT_DIALOGS_COPY);
  const language = useLanguage();
  const formId = useId();
  const listId = useId();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [costText, setCostText] = useState("");
  const [priceText, setPriceText] = useState("");
  const [photo, setPhoto] = useState<AssetRef | null>(null);
  const [tried, setTried] = useState(false);
  const [failure, setFailure] = useState<GatewayError | null>(null);
  const [form, focusFirstError] = useFocusFirstError();
  const create = useGatewayAction((client: StorefrontGateway, input: Parameters<StorefrontGateway["createProduct"]>[0]) => client.createProduct(input));

  const cost = parsePrice(costText, store.currency, language);
  const price = parsePrice(priceText, store.currency, language);
  const missing = (text: string) => (tried && text.trim() === "" ? copy.needed : undefined);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (create.pending) return;
    setTried(true);
    setFailure(null);
    if (title.trim() === "" || category.trim() === "" || !cost.ok || !price.ok || photo === null) {
      focusFirstError();
      return;
    }
    const result = await create.run({ storeId: store.id, title, category, cost: cost.minor, price: price.minor, assetId: photo });
    if (result.ok) onAdded(result.data);
    else setFailure(result.error);
  }

  return (
    <Dialog
      open={open}
      title={copy.addTitle}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {copy.cancel}
          </Button>
          <Button type="submit" form={formId} loading={create.pending}>
            {copy.add}
          </Button>
        </>
      }
    >
      <form ref={form} id={formId} noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-3">
        <Field label={copy.name} required maxLength={LIMITS.productTitle.max} error={missing(title)}>
          <Input value={title} onChange={(event) => setTitle(event.target.value)} />
        </Field>
        <Field label={copy.category} required maxLength={LIMITS.category.max} error={missing(category)}>
          <Input value={category} list={listId} onChange={(event) => setCategory(event.target.value)} />
        </Field>
        <datalist id={listId}>
          {categories.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={copy.cost(store.currency)} required hint={copy.costHint} error={tried && !cost.ok ? copy.costNeeded : undefined}>
            <Input inputMode="decimal" value={costText} onChange={(event) => setCostText(event.target.value)} />
          </Field>
          <Field label={copy.price(store.currency)} required hint={copy.priceHint} error={tried && !price.ok ? price.message : undefined}>
            <Input inputMode="decimal" value={priceText} onChange={(event) => setPriceText(event.target.value)} />
          </Field>
        </div>
        {open ? <PhotoLibrary storeId={store.id} value={photo} onChange={setPhoto} disabled={create.pending} /> : null}
        {tried && photo === null ? (
          <p role="alert" className="text-sm text-danger-text">
            {copy.photoNeeded}
          </p>
        ) : null}
        <Failure error={failure} />
      </form>
    </Dialog>
  );
}

interface ProductPhotoDialogProps {
  readonly open: boolean;
  readonly storeId: string;
  readonly product: Product;
  readonly onClose: () => void;
  readonly onSaved: (product: Product) => void;
}

export function ProductPhotoDialog({ open, storeId, product, onClose, onSaved }: ProductPhotoDialogProps) {
  const copy = useCopy(PRODUCT_DIALOGS_COPY);
  const [photo, setPhoto] = useState<AssetRef>(product.assetId);
  const [failure, setFailure] = useState<GatewayError | null>(null);
  const save = useGatewayAction((client: StorefrontGateway, assetId: AssetRef) =>
    client.updateProductPhoto({ storeId, productId: product.id, assetId }),
  );

  async function submit() {
    setFailure(null);
    const result = await save.run(photo);
    if (result.ok) onSaved(result.data);
    else setFailure(result.error);
  }

  return (
    <Dialog
      open={open}
      title={copy.photoTitle(product.title)}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {copy.cancel}
          </Button>
          <Button loading={save.pending} disabled={photo === product.assetId} onClick={() => void submit()}>
            {copy.savePhoto}
          </Button>
        </>
      }
    >
      {open ? <PhotoLibrary storeId={storeId} value={photo} onChange={setPhoto} disabled={save.pending} /> : null}
      <Failure error={failure} />
    </Dialog>
  );
}

function Failure({ error }: { readonly error: GatewayError | null }) {
  const language = useLanguage();
  if (!error) return null;
  const { title, action } = describeError(error, language);
  return (
    <Notice tone="danger" title={title}>
      {action}
    </Notice>
  );
}
