import type { ReactNode } from "react";
import { cn } from "./cn";
import { AlertIcon, CheckIcon } from "./icons";

export type NoticeTone = "info" | "success" | "warning" | "danger";

const containers: Record<NoticeTone, string> = {
  info: "border-border bg-surface-sunken",
  success: "border-success-text/30 bg-success-subtle",
  warning: "border-warning-text/30 bg-warning-subtle",
  danger: "border-danger-text/30 bg-danger-subtle",
};

const iconColors: Record<NoticeTone, string> = {
  info: "text-fg-muted",
  success: "text-success-text",
  warning: "text-warning-text",
  danger: "text-danger-text",
};

export type NoticeProps = {
  tone?: NoticeTone;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
};

export function Notice({ tone = "info", title, children, action, className }: NoticeProps) {
  const urgent = tone === "warning" || tone === "danger";
  const Icon = tone === "success" ? CheckIcon : AlertIcon;

  return (
    <div
      role={urgent ? "alert" : "status"}
      className={cn("flex gap-3 rounded-card border p-4", containers[tone], className)}
    >
      <Icon aria-hidden="true" className={cn("mt-0.5 size-5", iconColors[tone])} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="font-medium text-fg">{title}</p>
        {children ? <div className="text-sm text-fg-muted">{children}</div> : null}
        {action ? <div className="pt-1">{action}</div> : null}
      </div>
    </div>
  );
}
