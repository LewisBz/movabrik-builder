"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { AssetImage } from "@/features/assets";
import { formatMoney, type Customer, type Language, type OrderReceipt, type PublicProduct, type PublicStore } from "@/contract";
import { settle } from "@/features/gateway/hooks";
import { useGateway } from "@/features/gateway/gateway-context";
import { AlertIcon, CashIcon, CloseIcon, PlusIcon } from "@/components/ui/icons";
import { cartSummary, changeQuantity, removeFromCart, type CartLine, type CartRow } from "./cart-model";
import { cartStore } from "./cart-store";
import { CHECKOUT_COPY } from "./checkout-copy";
import { clearDraft, forgetRequest, getDraft, requestIdFor, setDraft } from "./cart-session";
import { classifyOrderFailure, type OrderFailure } from "./order-failure";
import { buildOrderMessage, buildWhatsappUrl } from "./whatsapp-message";
import { CUSTOMER_FIELDS, limitsOf, validateCustomer, type CustomerDraft, type CustomerField, type FieldError } from "./customer-form";

export interface CartPanelProps {
  readonly slug: string;
  readonly language: Language;
  readonly store: PublicStore;
  readonly products: readonly PublicProduct[];
  readonly lines: readonly CartLine[];
  readonly notice: string | null;
  readonly onClose: () => void;
  readonly onProductsRefreshed: (products: readonly PublicProduct[]) => void;
}

type PanelStatus =
  | { readonly kind: "idle" }
  | { readonly kind: "sending" }
  | { readonly kind: "failed"; readonly failure: OrderFailure }
  | {
      readonly kind: "done";
      readonly receipt: OrderReceipt;
      readonly rows: readonly CartRow[];
      readonly shownSubtotal: number;
      readonly customer: Customer;
    };

const FIELD_STYLE = {
  backgroundColor: "var(--store-surface)",
  color: "var(--store-text)",
  borderColor: "var(--store-border)",
  borderRadius: "var(--store-radius-control)",
  fontSize: "var(--store-size-body)",
} as const;

const BUTTON_STYLE = {
  backgroundColor: "var(--store-primary)",
  color: "var(--store-on-primary)",
  borderRadius: "var(--store-radius-control)",
  fontSize: "var(--store-size-body)",
  fontWeight: 700,
} as const;

const FOCUS = "outline-offset-2 focus-visible:outline-2 focus-visible:outline-(--store-focus)";

// The cart panel: a side panel on wide screens and a sheet on phones. Built on the native dialog.
export function CartPanel({ slug, language, store, products, lines, notice, onClose, onProductsRefreshed }: CartPanelProps) {
  const gateway = useGateway();
  const copy = CHECKOUT_COPY[language];
  const locale = copy.locale;
  const money = (minor: number) => formatMoney(minor, store.currency, locale);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const fieldRefs = useRef<Partial<Record<CustomerField, HTMLInputElement | HTMLTextAreaElement | null>>>({});
  const inFlight = useRef(false);
  const closeRef = useRef(onClose);
  const submitRef = useRef<HTMLButtonElement>(null);
  const [draft, setDraftState] = useState<CustomerDraft>(() => getDraft(slug));
  const [errors, setErrors] = useState<Partial<Record<CustomerField, FieldError>>>({});
  const [status, setStatus] = useState<PanelStatus>({ kind: "idle" });

  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.hasAttribute("open")) dialog.showModal();
    headingRef.current?.focus();
    const handleClose = () => closeRef.current();
    dialog.addEventListener("close", handleClose);
    return () => dialog.removeEventListener("close", handleClose);
  }, []);

  // Sending disables the fields and the button, which drops the focus. It goes to the receipt, where it is also read
  // out, or back to the button after a failure, next to the alert that says what happened.
  useEffect(() => {
    if (status.kind === "done") headingRef.current?.focus();
    else if (status.kind === "failed") submitRef.current?.focus();
  }, [status.kind]);

  const summary = cartSummary(lines, products);
  const closedForOrders = status.kind === "failed" && status.failure === "NOT_FOUND";
  const updateDraft = (field: CustomerField, value: string) => {
    const next = { ...draft, [field]: value };
    setDraftState(next);
    setDraft(slug, next);
    setErrors((previous) => {
      const next = { ...previous };
      delete next[field];
      return next;
    });
  };

  const changeLine = (productId: string, delta: number) => {
    cartStore().write(slug, changeQuantity(cartStore().read(slug), productId, delta));
  };

  const removeLine = (productId: string) => {
    cartStore().write(slug, removeFromCart(cartStore().read(slug), productId));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current || status.kind === "sending" || closedForOrders || lines.length === 0) return;
    const checked = validateCustomer(draft);
    if (!checked.ok) {
      setErrors(checked.errors);
      fieldRefs.current[checked.first]?.focus();
      return;
    }
    setErrors({});
    inFlight.current = true;
    setStatus({ kind: "sending" });
    const order = {
      slug,
      items: lines.map((line) => ({ productId: line.productId, quantity: line.quantity })),
      customer: checked.value,
    };
    const response = await settle(() => gateway.createOrder({ requestId: requestIdFor(slug, order), ...order }));
    inFlight.current = false;

    if (response.ok) {
      cartStore().write(slug, []);
      clearDraft(slug);
      forgetRequest(slug);
      setStatus({
        kind: "done",
        receipt: response.data,
        rows: summary.rows,
        shownSubtotal: summary.subtotal,
        customer: checked.value,
      });
      return;
    }
    const failure = classifyOrderFailure(response.error);
    if (failure === "VALIDATION") {
      const fresh = await settle(() => gateway.getPublishedStore(slug));
      if (fresh.ok) onProductsRefreshed(fresh.data.products);
    }
    setStatus({ kind: "failed", failure });
  };

  const failureText = (failure: OrderFailure): string => {
    if (failure === "NETWORK") return copy.networkError;
    if (failure === "VALIDATION") return copy.validationError;
    if (failure === "NOT_FOUND") return copy.notFoundError;
    if (failure === "REFUSED") return copy.refusedError;
    return copy.unknownError;
  };

  const header = (
    <div className="flex items-start justify-between gap-4">
      <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-bold outline-none" style={{ fontFamily: "var(--store-heading-font)" }}>
        {status.kind === "done" ? copy.orderReceived : copy.cartPanel}
      </h2>
      <button
        type="button"
        onClick={onClose}
        aria-label={copy.close}
        className={`flex size-11 shrink-0 items-center justify-center ${FOCUS}`}
        style={{ color: "var(--store-text)" }}
      >
        <CloseIcon aria-hidden="true" />
      </button>
    </div>
  );

  let body: ReactNode;
  if (status.kind === "done") {
    body = <Confirmation status={status} copy={copy} money={money} store={store} language={language} onClose={onClose} />;
  } else {
    body = (
      <>
        {notice ? (
          <p role="status" className="p-3 text-sm" style={{ border: "1px solid var(--store-border)", borderRadius: "var(--store-radius-control)" }}>
            {notice}
          </p>
        ) : null}
        {lines.length === 0 ? (
          <p style={{ fontSize: "var(--store-size-body)" }}>{copy.emptyCart}</p>
        ) : (
          <>
            <ul className="flex flex-col gap-4">
              {summary.rows.map((row) => {
                const product = products.find((item) => item.id === row.productId);
                return (
                  <li key={row.productId} className="flex gap-3">
                    {product ? (
                      <div className="w-20 shrink-0">
                        <AssetImage assetId={product.assetId} sizes="80px" decorative aspectRatio="1 / 1" className="rounded-(--store-radius-image)" />
                      </div>
                    ) : null}
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <p className="font-bold leading-snug text-balance" style={{ fontSize: "var(--store-size-body)" }}>
                        {row.title}
                      </p>
                      <p className="text-sm" style={{ color: "var(--store-text-muted)" }}>
                        {money(row.unitPrice)}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex items-center" style={{ border: "1px solid var(--store-border)", borderRadius: "var(--store-radius-control)" }}>
                          <button type="button" aria-label={copy.decrease(row.title)} onClick={() => changeLine(row.productId, -1)} className={`flex size-11 items-center justify-center text-xl ${FOCUS}`}>
                            <span aria-hidden="true">−</span>
                          </button>
                          <span className="min-w-8 text-center tabular-nums">{row.quantity}</span>
                          <button
                            type="button"
                            aria-label={copy.increase(row.title)}
                            disabled={row.quantity >= 99}
                            onClick={() => changeLine(row.productId, 1)}
                            className={`flex size-11 items-center justify-center disabled:opacity-40 ${FOCUS}`}
                          >
                            <PlusIcon aria-hidden="true" className="size-4" />
                          </button>
                        </div>
                        {/* Next to the quantity, so the form below is reached sooner on a phone. */}
                        <button type="button" aria-label={copy.remove(row.title)} onClick={() => removeLine(row.productId)} className={`inline-flex min-h-11 items-center px-1 text-sm underline underline-offset-4 ${FOCUS}`}>
                          {copy.removeShort}
                        </button>
                        <p className="ml-auto font-bold tabular-nums">{money(row.lineTotal)}</p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="flex items-baseline justify-between gap-4 border-t pt-4" style={{ borderColor: "var(--store-divider)" }}>
              <span>{copy.subtotal}</span>
              <span className="text-xl font-bold tabular-nums">{money(summary.subtotal)}</span>
            </div>
            <p className="flex items-start gap-2" style={{ fontSize: "var(--store-size-small)" }}>
              <CashIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
              <span>{copy.payWhenReceived}</span>
            </p>
            {status.kind === "failed" ? (
              <div role="alert" className="flex items-start gap-3 p-3" style={{ border: "2px solid var(--store-text)", borderRadius: "var(--store-radius-control)" }}>
                <AlertIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
                <p>{failureText(status.failure)}</p>
              </div>
            ) : null}
            <OrderForm
              storeName={store.name}
              copy={copy}
              draft={draft}
              errors={errors}
              disabled={status.kind === "sending" || closedForOrders}
              sending={status.kind === "sending"}
              refs={fieldRefs}
              onChange={updateDraft}
              onSubmit={submit}
            />
          </>
        )}
      </>
    );
  }

  const showFooter = status.kind !== "done" && lines.length > 0;
  return (
    <dialog
      ref={dialogRef}
      aria-label={copy.cartPanel}
      className="[--dialog-away:translateY(100%)] [--dialog-duration:var(--transition-duration-drawer)] md:[--dialog-away:translateX(100%)] ease-drawer! m-0 flex h-[92dvh] max-h-none w-full max-w-none flex-col overflow-hidden border-0 p-0 backdrop:bg-black/40 md:inset-y-0 md:right-0 md:left-auto md:h-dvh md:w-[min(28rem,100vw)] md:rounded-none"
      style={{
        backgroundColor: "var(--store-background)",
        color: "var(--store-text)",
        fontFamily: "var(--store-body-font)",
        fontSize: "var(--store-size-body)",
        borderRadius: "var(--store-radius-card) var(--store-radius-card) 0 0",
        marginTop: "auto",
      }}
    >
      <div className="flex min-h-0 flex-1 scroll-py-8 flex-col gap-6 overflow-y-auto p-5">
        {header}
        {body}
      </div>
      {showFooter ? (
        <div className="flex items-center justify-between gap-3 border-t p-4" style={{ borderColor: "var(--store-divider)" }}>
          <span className="text-sm" style={{ color: "var(--store-text-muted)" }}>
            {copy.itemCount(summary.count)}
          </span>
          <button
            ref={submitRef}
            type="submit"
            form="cart-order-form"
            disabled={status.kind === "sending" || closedForOrders}
            aria-busy={status.kind === "sending"}
            className={`inline-flex min-h-12 items-center justify-center px-6 disabled:opacity-60 forced-colors:border ${FOCUS}`}
            style={BUTTON_STYLE}
          >
            {status.kind === "sending" ? copy.sending : copy.placeOrder}
          </button>
        </div>
      ) : null}
    </dialog>
  );
}

interface OrderFormProps {
  readonly storeName: string;
  readonly copy: (typeof CHECKOUT_COPY)[Language];
  readonly draft: CustomerDraft;
  readonly errors: Partial<Record<CustomerField, FieldError>>;
  readonly disabled: boolean;
  readonly sending: boolean;
  readonly refs: { current: Partial<Record<CustomerField, HTMLInputElement | HTMLTextAreaElement | null>> };
  readonly onChange: (field: CustomerField, value: string) => void;
  readonly onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

const INPUTS: Record<Exclude<CustomerField, "notes">, { readonly type: string; readonly autoComplete: string; readonly inputMode?: "tel" }> = {
  name: { type: "text", autoComplete: "name" },
  phone: { type: "tel", autoComplete: "tel", inputMode: "tel" },
  address: { type: "text", autoComplete: "street-address" },
  city: { type: "text", autoComplete: "address-level2" },
};

function OrderForm({ storeName, copy, draft, errors, disabled, sending, refs, onChange, onSubmit }: OrderFormProps) {
  const hasErrors = Object.keys(errors).length > 0;
  const setRef = (field: CustomerField) => (node: HTMLInputElement | HTMLTextAreaElement | null) => {
    refs.current[field] = node;
  };
  return (
    <form id="cart-order-form" noValidate onSubmit={onSubmit} aria-busy={sending} className="flex flex-col gap-4">
      <h3 className="text-lg font-bold" style={{ fontFamily: "var(--store-heading-font)" }}>
        {copy.details}
      </h3>
      <p className="text-sm" style={{ color: "var(--store-text-muted)" }}>
        {copy.dataUse(storeName)}
      </p>
      {hasErrors ? (
        <p role="alert" className="text-sm font-bold">
          {copy.checkFields}
        </p>
      ) : null}
      {CUSTOMER_FIELDS.map((field) => {
        const id = `cart-field-${field}`;
        const errorId = `${id}-error`;
        const error = errors[field];
        const limits = limitsOf(field);
        const label = copy.fields[field] + (field === "notes" ? ` (${copy.optional})` : "");
        const shared = {
          id,
          name: field,
          value: draft[field],
          disabled,
          "aria-invalid": error !== undefined,
          "aria-describedby": error !== undefined ? errorId : undefined,
          className: `w-full min-h-11 border px-3 py-2 ${FOCUS}`,
          style: { ...FIELD_STYLE, borderWidth: error !== undefined ? "2px" : "1px" },
        };
        return (
          <div key={field} className="flex flex-col gap-1.5">
            <label htmlFor={id} className="font-bold" style={{ fontSize: "var(--store-size-small)" }}>
              {label}
            </label>
            {field === "notes" ? (
              <textarea {...shared} rows={2} ref={setRef(field)} onChange={(event) => onChange(field, event.target.value)} />
            ) : (
              <input
                {...shared}
                {...INPUTS[field]}
                required
                ref={setRef(field)}
                onChange={(event) => onChange(field, event.target.value)}
              />
            )}
            {error !== undefined ? (
              <p id={errorId} className="flex items-start gap-1.5 text-sm font-semibold">
                <AlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>{copy.fieldError(error, limits.max, limits.min)}</span>
              </p>
            ) : null}
          </div>
        );
      })}
    </form>
  );
}

interface ConfirmationProps {
  readonly status: Extract<PanelStatus, { kind: "done" }>;
  readonly copy: (typeof CHECKOUT_COPY)[Language];
  readonly money: (minor: number) => string;
  readonly store: PublicStore;
  readonly language: Language;
  readonly onClose: () => void;
}

// The server's total is the one shown. When it differs from what the visitor saw, the page says so.
function Confirmation({ status, copy, money, store, language, onClose }: ConfirmationProps) {
  const { receipt, rows, shownSubtotal, customer } = status;
  const shown = rows.map((row) => ({ key: row.productId, text: `${row.quantity} x ${row.title}`, amount: money(row.lineTotal) }));
  const message = buildOrderMessage({
    language,
    storeName: store.name,
    orderNumber: receipt.number,
    lines: rows.map((row) => ({ title: row.title, quantity: row.quantity, unitPrice: row.unitPrice, lineTotal: row.lineTotal })),
    total: receipt.total,
    currency: receipt.currency,
    customer,
  });
  const link = buildWhatsappUrl(receipt.whatsappPhone, message);
  return (
    <section aria-label={copy.orderReceived} className="flex flex-col gap-4">
      <p className="text-lg font-bold">{copy.orderNumber(receipt.number)}</p>
      <ul className="flex flex-col gap-2 border-y py-4" style={{ borderColor: "var(--store-divider)" }}>
        {shown.map((item) => (
          <li key={item.key} className="flex items-baseline justify-between gap-4">
            <span className="min-w-0 break-words">{item.text}</span>
            <span className="shrink-0 tabular-nums">{item.amount}</span>
          </li>
        ))}
      </ul>
      <p className="flex items-baseline justify-between gap-4">
        <span>{copy.totalRecorded}</span>
        <span className="text-xl font-bold tabular-nums">{money(receipt.total)}</span>
      </p>
      {receipt.total !== shownSubtotal ? <p className="text-sm">{copy.totalDiffers(money(shownSubtotal))}</p> : null}
      <p>{copy.nextSteps}</p>
      {link !== null ? (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-12 items-center justify-center px-6 text-center font-bold no-underline forced-colors:border outline-offset-2 focus-visible:outline-2 focus-visible:outline-(--store-focus)"
          style={BUTTON_STYLE}
        >
          {copy.confirmOnWhatsapp}
        </a>
      ) : (
        <p>{copy.noWhatsapp}</p>
      )}
      <button type="button" onClick={onClose} className={`min-h-11 px-4 underline underline-offset-4 ${FOCUS}`}>
        {copy.done}
      </button>
    </section>
  );
}
