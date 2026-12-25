"use client";

import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from "react";
import { useCopy } from "@/i18n/language-context";
import { cn } from "./cn";
import { controlInUse } from "./control-in-use";
import { UI_COPY } from "./copy";
import { IconButton } from "./icon-button";
import { CloseIcon } from "./icons";

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export type DialogProps = {
  open: boolean;
  title: string;
  description?: ReactNode;
  footer?: ReactNode;
  dismissible?: boolean;
  onClose: () => void;
  children?: ReactNode;
  className?: string;
};

export function Dialog({
  open,
  title,
  description,
  footer,
  dismissible = true,
  onClose,
  children,
  className,
}: DialogProps) {
  const copy = useCopy(UI_COPY);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<Element | null>(null);
  // False until a new click sequence starts inside the dialog: until then a second click still belongs to the
  // double click that opened it, wherever it lands.
  const ownClicksRef = useRef(false);
  const openRef = useRef(open);
  const dismissibleRef = useRef(dismissible);
  const onCloseRef = useRef(onClose);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    openRef.current = open;
    dismissibleRef.current = dismissible;
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleCancel = (event: Event) => {
      if (!dismissibleRef.current) event.preventDefault();
    };
    const handleClose = () => {
      if (openRef.current) onCloseRef.current();
      const opener = openerRef.current;
      openerRef.current = null;
      if (opener instanceof HTMLElement && opener.isConnected && opener !== document.body) {
        opener.focus();
        if (document.activeElement === opener) return;
      }
      // The control that opened it is gone, for example a save button after saving. Rather than dropping the focus
      // at the top of the page, the screen can name a place for it.
      document.querySelector<HTMLElement>("[data-focus-home]")?.focus({ preventScroll: true });
    };

    dialog.addEventListener("cancel", handleCancel);
    dialog.addEventListener("close", handleClose);
    return () => {
      dialog.removeEventListener("cancel", handleCancel);
      dialog.removeEventListener("close", handleClose);
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.hasAttribute("open")) {
      openerRef.current = controlInUse();
      ownClicksRef.current = false;
      dialog.showModal();
      const first =
        dialog.querySelector<HTMLElement>("[data-autofocus]") ??
        bodyRef.current?.querySelector<HTMLElement>(FOCUSABLE) ??
        dialog.querySelector<HTMLElement>(FOCUSABLE);
      first?.focus();
    } else if (!open && dialog.hasAttribute("open")) {
      dialog.close();
    }
  }, [open]);

  const handleMouseDown = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.detail <= 1) ownClicksRef.current = true;
  };

  const ignoreOpeningClicks = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.detail <= 1 || ownClicksRef.current) return;
    event.preventDefault();
    event.stopPropagation();
  };

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (dismissible && event.target === event.currentTarget) onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onMouseDownCapture={handleMouseDown}
      onClickCapture={ignoreOpeningClicks}
      onClick={handleBackdropClick}
      className={cn(
        "m-auto w-[calc(100%-2rem)] max-w-lg rounded-card border border-border bg-surface p-0 text-fg shadow-overlay",
        className,
      )}
    >
      <div className="flex flex-col gap-6 p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-2">
            <h2 id={titleId} className="font-display text-2xl font-semibold text-balance">
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className="text-base text-fg-muted">
                {description}
              </p>
            ) : null}
          </div>
          {dismissible ? (
            <IconButton label={copy.close} icon={<CloseIcon />} variant="ghost" size="sm" onClick={() => onClose()} />
          ) : null}
        </div>
        <div ref={bodyRef} className="flex flex-col gap-4">
          {children}
        </div>
        {footer ? <div className="flex flex-wrap justify-end gap-3">{footer}</div> : null}
      </div>
    </dialog>
  );
}
