"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { DEFAULT_LANGUAGE } from "@/i18n/language";
import { readLanguage, subscribeToLanguage } from "@/i18n/preference";
import { Button } from "./button";
import { cn } from "./cn";
import { UI_COPY } from "./copy";
import { IconButton } from "./icon-button";
import { AlertIcon, CheckIcon, CloseIcon } from "./icons";

export type ToastTone = "info" | "success" | "warning" | "danger";

export type ToastOptions = {
  tone?: ToastTone;
  title: string;
  description?: ReactNode;
  // Milliseconds. Errors have no default duration and stay until dismissed.
  duration?: number;
  // One action next to the text, such as "Undo". Choosing it also dismisses the toast.
  action?: { readonly label: string; readonly onClick: () => void };
};

type ToastRecord = ToastOptions & { id: number; tone: ToastTone };

type ToastContextValue = {
  show: (options: ToastOptions) => number;
  dismiss: (id: number) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

const defaultDuration: Record<ToastTone, number | undefined> = {
  info: 5000,
  success: 5000,
  warning: 8000,
  danger: undefined,
};

const iconClass: Record<ToastTone, string> = {
  info: "text-fg-muted",
  success: "text-success-text",
  warning: "text-warning-text",
  danger: "text-danger-text",
};

// More than this covers a phone screen.
const MAX_TOASTS = 3;

// A message that says what one on screen already says takes its place. Over the limit, the oldest one that would
// have left by itself goes first, and only then the oldest failure.
function withToast(current: readonly ToastRecord[], next: ToastRecord): ToastRecord[] {
  const others = current.filter((toast) => toast.title !== next.title || toast.tone !== next.tone);
  const all = [...others, next];
  if (all.length <= MAX_TOASTS) return all;
  const leaving = others.find((toast) => (toast.duration ?? defaultDuration[toast.tone]) !== undefined) ?? others[0];
  return all.filter((toast) => toast !== leaving);
}

export function ToastProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const nextId = useRef(0);
  const copy = useToastCopy();

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback((options: ToastOptions) => {
    nextId.current += 1;
    const id = nextId.current;
    setToasts((current) => withToast(current, { ...options, tone: options.tone ?? "info", id }));
    return id;
  }, []);

  const value = useMemo(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="region"
        aria-label={copy.notifications}
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-[calc(1rem+var(--toast-offset,0px))] z-50 flex flex-col items-end gap-3 sm:inset-x-auto sm:right-6 sm:bottom-[calc(1.5rem+var(--toast-offset,0px))] sm:w-full sm:max-w-sm"
      >
        {toasts.map((toast) => (
          <ToastView key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// The messages sit above the page and its language, so they follow the choice kept in the browser.
function useToastCopy() {
  return UI_COPY[useSyncExternalStore(subscribeToLanguage, readLanguage, () => DEFAULT_LANGUAGE)];
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider");
  return context;
}

function ToastView({ toast, onDismiss }: Readonly<{ toast: ToastRecord; onDismiss: (id: number) => void }>) {
  const copy = useToastCopy();
  const duration = toast.duration ?? defaultDuration[toast.tone];
  const [paused, setPaused] = useState(false);
  const remaining = useRef(duration ?? 0);

  useEffect(() => {
    if (duration === undefined || paused) return;
    const started = Date.now();
    const timer = setTimeout(() => onDismiss(toast.id), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (Date.now() - started));
    };
  }, [duration, paused, onDismiss, toast.id]);

  const Icon = toast.tone === "success" ? CheckIcon : AlertIcon;

  return (
    <div
      role={toast.tone === "danger" ? "alert" : undefined}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
      }}
      className="pointer-events-auto flex w-full gap-3 rounded-card border border-border bg-surface p-4 shadow-float message-in"
    >
      <Icon aria-hidden="true" className={cn("mt-0.5 size-5", iconClass[toast.tone])} />
      <div className="flex min-w-0 flex-1 flex-col gap-1 wrap-break-word">
        <p className="text-base font-medium text-fg">{toast.title}</p>
        {toast.description ? <p className="text-sm text-fg-muted">{toast.description}</p> : null}
        {toast.action ? (
          <div className="pt-1">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                toast.action?.onClick();
                onDismiss(toast.id);
              }}
            >
              {toast.action.label}
            </Button>
          </div>
        ) : null}
      </div>
      {/* As tall as one title line, so the larger button stays centred on it, touch size included. */}
      <div className="-mr-1 flex h-6 items-center">
        <IconButton
          label={copy.dismissNotification}
          icon={<CloseIcon className="size-4" />}
          variant="ghost"
          size="sm"
          onClick={() => onDismiss(toast.id)}
        />
      </div>
    </div>
  );
}
