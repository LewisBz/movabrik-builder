import { Badge, DesktopIcon, SmartphoneIcon, type BadgeTone } from "@/components/ui";
import type { DraftStatus } from "./editor-state";
import type { DeviceChoice, PaneChoice } from "./editor-workspace";

export const STATUS_COPY: Record<DraftStatus, { readonly label: string; readonly short?: string; readonly tone: BadgeTone }> = {
  saved: { label: "Draft saved", tone: "success" },
  unsaved: { label: "Unsaved changes", tone: "warning" },
  "published-older": { label: "Published version is older than the draft", short: "Unpublished changes", tone: "warning" },
};

const DEVICES: readonly { readonly value: DeviceChoice; readonly label: string; readonly width: string }[] = [
  { value: "phone", label: "Phone", width: "390 px wide" },
  { value: "desktop", label: "Desktop", width: "1200 px wide" },
];

const PANES: readonly { readonly value: PaneChoice; readonly label: string }[] = [
  { value: "assistant", label: "Assistant" },
  { value: "preview", label: "Preview" },
];

const SEGMENT =
  "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-control px-3 text-sm font-medium transition-colors duration-fast ease-out pointer-coarse:min-h-11 pointer-coarse:min-w-11";

const segment = (pressed: boolean) => `${SEGMENT} ${pressed ? "bg-ink text-on-ink" : "text-fg-muted hover:bg-surface-sunken hover:text-fg"}`;

// One bar for the whole editor: the title and the state of the draft, then the switches. Narrow screens choose
// a pane here; the size switch belongs to the preview, and there it floats over it.
export function TopBar({
  status,
  device,
  onDeviceChange,
  pane,
  onPaneChange,
}: {
  readonly status: DraftStatus;
  readonly device: DeviceChoice;
  readonly onDeviceChange: (device: DeviceChoice) => void;
  readonly pane: PaneChoice;
  readonly onPaneChange: (pane: PaneChoice) => void;
}) {
  const copy = STATUS_COPY[status];
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border bg-surface px-4 py-1 sm:px-6">
      <h1 id="builder-title" className="font-display text-2xl leading-8 font-semibold text-fg max-lg:sr-only">
        Builder
      </h1>
      <Badge tone={copy.tone}>
        {copy.short === undefined ? (
          copy.label
        ) : (
          <>
            <span aria-hidden="true" className="sm:hidden">
              {copy.short}
            </span>
            <span className="max-sm:sr-only">{copy.label}</span>
          </>
        )}
      </Badge>

      <div role="group" aria-label="Show" className="ml-auto inline-flex rounded-control border border-border-strong p-0.5 lg:hidden">
        {PANES.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={pane === item.value}
            onClick={() => onPaneChange(item.value)}
            className={segment(pane === item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div
        role="group"
        aria-label="Preview size"
        className={`inline-flex rounded-control border border-border-strong bg-surface p-0.5 max-lg:fixed max-lg:bottom-4 max-lg:left-1/2 max-lg:z-20 max-lg:-translate-x-1/2 max-lg:shadow-float lg:ml-auto ${
          pane === "preview" ? "" : "max-lg:hidden"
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
      {/* Reserved for the publish action of the next module. */}
      <div data-slot="publish" className="flex items-center empty:hidden" />
    </div>
  );
}
