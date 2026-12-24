import type { ReactNode } from "react";
import { Badge, DesktopIcon, SmartphoneIcon, type BadgeTone } from "@/components/ui";
import type { DraftStatus } from "./editor-state";
import type { DeviceChoice } from "./editor-workspace";

export const STATUS_COPY: Record<DraftStatus, { readonly label: string; readonly tone: BadgeTone }> = {
  saved: { label: "Draft saved", tone: "success" },
  unsaved: { label: "Unsaved changes", tone: "warning" },
  unpublished: { label: "Unpublished changes", tone: "warning" },
};

const DEVICES: readonly { readonly value: DeviceChoice; readonly label: string; readonly width: string }[] = [
  { value: "phone", label: "Phone", width: "390 px wide" },
  { value: "desktop", label: "Desktop", width: "1200 px wide" },
];

// A narrow screen shows one view at a time: the two panels of the side column, and the preview.
export type EditorView = "assistant" | "versions" | "preview";

const VIEWS: readonly { readonly value: EditorView; readonly label: string }[] = [
  { value: "assistant", label: "Assistant" },
  { value: "versions", label: "Versions" },
  { value: "preview", label: "Preview" },
];

const SEGMENT =
  "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-control px-3 text-sm font-medium transition-colors duration-fast ease-out pointer-coarse:min-h-11 pointer-coarse:min-w-11";

const segment = (pressed: boolean) => `${SEGMENT} ${pressed ? "bg-ink text-on-ink" : "text-fg-muted hover:bg-surface-sunken hover:text-fg"}`;

// One bar for the whole editor: the title and the state of the draft, then the switches. Narrow screens choose
// a view here and keep the state in the store menu; the size switch floats over the preview.
export function TopBar({
  status,
  device,
  onDeviceChange,
  view,
  onViewChange,
  publish,
}: {
  readonly status: DraftStatus;
  readonly device: DeviceChoice;
  readonly onDeviceChange: (device: DeviceChoice) => void;
  readonly view: EditorView;
  readonly onViewChange: (view: EditorView) => void;
  // The publish control, placed at the end of the bar.
  readonly publish: ReactNode;
}) {
  const copy = STATUS_COPY[status];
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border bg-surface px-3 py-0.5 sm:px-6 lg:gap-x-3 lg:py-1">
      <h1 id="builder-title" className="font-display text-2xl leading-8 font-semibold text-fg max-lg:sr-only">
        Builder
      </h1>
      <Badge tone={copy.tone} className="max-lg:hidden">
        {copy.label}
      </Badge>

      <div role="group" aria-label="Show" className="flex min-w-48 flex-1 rounded-control border border-border-strong p-0.5 sm:max-w-sm lg:hidden">
        {VIEWS.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={view === item.value}
            onClick={() => onViewChange(item.value)}
            className={`flex-1 px-1! ${segment(view === item.value)}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div
        role="group"
        aria-label="Preview size"
        className={`inline-flex rounded-control border border-border-strong bg-surface p-0.5 max-lg:fixed max-lg:bottom-4 max-lg:left-1/2 max-lg:z-20 max-lg:-translate-x-1/2 max-lg:shadow-float lg:ml-auto ${
          view === "preview" ? "" : "max-lg:hidden"
        }`}
      >
        {DEVICES.map((item) => {
          const Icon = item.value === "phone" ? SmartphoneIcon : DesktopIcon;
          return (
            <button
              key={item.value}
              type="button"
              aria-pressed={device === item.value}
              title={item.width}
              onClick={() => onDeviceChange(item.value)}
              className={segment(device === item.value)}
            >
              <Icon aria-hidden="true" className="size-4" />
              {item.label}
            </button>
          );
        })}
      </div>
      <div data-slot="publish" className="ml-auto flex items-center py-0.5 lg:ml-0 lg:py-1">
        {publish}
      </div>
    </div>
  );
}
