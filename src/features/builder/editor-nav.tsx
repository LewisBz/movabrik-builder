import type { ComponentType } from "react";
import { ClockIcon, EyeIcon, Icon, SparkleIcon, type IconProps } from "@/components/ui/icons";
import { useCopy } from "@/i18n/language-context";
import { TOP_BAR_COPY } from "./top-bar-copy";

// Drawn here: only the editor uses them, so no other screen downloads them.
function LayersIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 4l9 4.5-9 4.5-9-4.5L12 4zM3 13l9 4.5 9-4.5M3 17l9 4.5 9-4.5" />
    </Icon>
  );
}

function PaletteIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3a9 9 0 1 0 0 18c1.2 0 2-.8 2-1.8 0-1.4-1.2-1.6-1.2-2.8 0-1 .8-1.7 1.9-1.7H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3zM7.5 11.5h.01M10.5 7.5h.01M15.5 8h.01" />
    </Icon>
  );
}

export type EditorView = "assistant" | "sections" | "design" | "versions" | "preview";

const VIEWS: readonly { readonly value: EditorView; readonly Icon: ComponentType<IconProps> }[] = [
  { value: "assistant", Icon: SparkleIcon },
  { value: "sections", Icon: LayersIcon },
  { value: "design", Icon: PaletteIcon },
  { value: "versions", Icon: ClockIcon },
  { value: "preview", Icon: EyeIcon },
];

// The one switch of a narrow screen, at the bottom as in phone editors: the panels of the editor and the preview.
// A wide screen shows the tabs of the side column beside the preview instead.
export function EditorNav({ view, onViewChange }: { readonly view: EditorView; readonly onViewChange: (view: EditorView) => void }) {
  const copy = useCopy(TOP_BAR_COPY);
  return (
    <div
      role="group"
      aria-label={copy.show}
      data-bottom-bar
      className="grid shrink-0 grid-cols-5 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {VIEWS.map(({ value, Icon }) => {
        const pressed = view === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={pressed}
            onClick={() => onViewChange(value)}
            className={`flex min-h-13 min-w-0 flex-col items-center justify-center gap-0.5 border-t-2 text-xs font-medium transition-colors duration-fast ease-out ${
              pressed ? "border-ink text-fg forced-colors:border-[Highlight]" : "border-transparent text-fg-muted hover:text-fg forced-colors:border-[Canvas]"
            }`}
          >
            <Icon className="size-5" />
            {copy.views[value]}
          </button>
        );
      })}
    </div>
  );
}
