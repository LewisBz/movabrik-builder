import type { ComponentType, ReactNode } from "react";
import { Badge, DesktopIcon, IconButton, SmartphoneIcon, type BadgeTone } from "@/components/ui";
import { Icon, type IconProps } from "@/components/ui/icons";
import { useCopy } from "@/i18n/language-context";
import type { DraftStatus } from "./editor-state";
import type { DeviceChoice } from "./editor-workspace";
import { TOP_BAR_COPY } from "./top-bar-copy";

export const STATUS_TONE: Record<DraftStatus, BadgeTone> = {
  saved: "success",
  unsaved: "warning",
  unpublished: "warning",
};

// Drawn here: only the editor uses them, so no other screen downloads them.
function TabletIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6.5 3h11A1.5 1.5 0 0 1 19 4.5v15a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5v-15A1.5 1.5 0 0 1 6.5 3zM11 18h2" />
    </Icon>
  );
}

function UndoIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
    </Icon>
  );
}

const DEVICE_ICONS: Record<DeviceChoice, ComponentType<IconProps>> = { phone: SmartphoneIcon, tablet: TabletIcon, desktop: DesktopIcon };

export interface EditSteps {
  // Null when there is nothing to undo, or to redo.
  readonly undo: (() => void) | null;
  readonly redo: (() => void) | null;
}

const SEGMENT =
  "inline-flex min-h-8 items-center justify-center gap-1.5 rounded-control border px-3 text-sm font-medium transition-colors duration-fast ease-out pointer-coarse:min-h-11 pointer-coarse:min-w-11";

const segment = (pressed: boolean) => `${SEGMENT} ${pressed ? "border-ink bg-surface text-fg" : "border-transparent text-fg-muted hover:text-fg"}`;

// One bar for the whole editor: the title, the state of the draft and the actions on it. On a narrow screen the
// size switch and undo float over the preview, above the bottom bar.
export function TopBar({
  status,
  device,
  onDeviceChange,
  previewShown,
  steps,
  publish,
}: {
  readonly status: DraftStatus;
  readonly device: DeviceChoice;
  readonly onDeviceChange: (device: DeviceChoice) => void;
  // A narrow screen shows the preview.
  readonly previewShown: boolean;
  readonly steps: EditSteps;
  // The save and publish controls, placed at the end of the bar.
  readonly publish: ReactNode;
}) {
  const copy = useCopy(TOP_BAR_COPY);
  const devices: readonly { readonly value: DeviceChoice; readonly label: string; readonly width: string }[] = [
    { value: "phone", label: copy.phone, width: copy.phoneWidth },
    { value: "tablet", label: copy.tablet, width: copy.tabletWidth },
    { value: "desktop", label: copy.desktop, width: copy.desktopWidth },
  ];
  return (
    <div className="flex items-center gap-2 border-b border-border bg-surface px-3 py-1 max-[359px]:px-2 sm:px-6 lg:gap-3">
      <h1 id="builder-title" data-focus-home tabIndex={-1} className="font-display text-2xl leading-8 font-semibold text-fg max-lg:sr-only">
        {copy.title}
      </h1>
      {/* On the narrowest screens the save buttons take this place: they say the same. */}
      <Badge tone={STATUS_TONE[status]} className={status === "unsaved" ? "max-sm:sr-only" : ""}>
        {copy.status[status]}
      </Badge>

      <div
        className={`flex items-center gap-1 max-lg:fixed max-lg:bottom-[4.5rem] max-lg:left-1/2 max-lg:z-20 max-lg:-translate-x-1/2 max-lg:rounded-[8px] max-lg:bg-surface-sunken max-lg:shadow-float short:right-3 short:left-auto short:translate-x-0 lg:ml-auto lg:gap-3 ${
          previewShown ? "" : "max-lg:hidden"
        }`}
      >
        <div role="group" aria-label={copy.history} className="flex">
          {(["undo", "redo"] as const).map((step) => (
            <IconButton
              key={step}
              size="sm"
              label={copy[step]}
              title={copy[step]}
              icon={<UndoIcon className={`size-4 ${step === "redo" ? "-scale-x-100" : ""}`} />}
              // It keeps the focus when the last step is undone.
              aria-disabled={steps[step] === null || undefined}
              className="aria-disabled:cursor-not-allowed aria-disabled:opacity-35 aria-disabled:hover:bg-transparent"
              onClick={() => steps[step]?.()}
            />
          ))}
        </div>
        <div role="group" aria-label={copy.previewSize} className="inline-flex rounded-[8px] bg-surface-sunken p-0.5">
          {devices.map((item) => {
            const DeviceIcon = DEVICE_ICONS[item.value];
            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={device === item.value}
                title={item.width}
                onClick={() => onDeviceChange(item.value)}
                className={segment(device === item.value)}
              >
                <DeviceIcon className="size-4" />
                {/* With their names they do not fit on a phone, nor beside the other buttons of a small computer. */}
                <span className="max-sm:sr-only short:sr-only lg:max-2xl:sr-only">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div data-slot="publish" className="ml-auto flex items-center py-0.5 lg:ml-0 lg:py-1">
        {publish}
      </div>
    </div>
  );
}
