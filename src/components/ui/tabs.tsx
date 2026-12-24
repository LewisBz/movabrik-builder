"use client";

import {
  createContext,
  useContext,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "./cn";

export type TabItem = {
  value: string;
  label: ReactNode;
  disabled?: boolean;
};

type TabsContextValue = { active: string; baseId: string };

const TabsContext = createContext<TabsContextValue | null>(null);

const tabId = (baseId: string, value: string) => `${baseId}-tab-${value}`;
const panelId = (baseId: string, value: string) => `${baseId}-panel-${value}`;

export type TabsProps = {
  label: string;
  items: readonly TabItem[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  children?: ReactNode;
  className?: string;
};

export function Tabs({ label, items, value, defaultValue, onValueChange, children, className }: TabsProps) {
  const baseId = useId();
  const enabledIndexes = items.flatMap((item, index) => (item.disabled ? [] : [index]));
  const firstEnabled = items[enabledIndexes[0] ?? -1]?.value ?? "";
  const [uncontrolled, setUncontrolled] = useState(defaultValue ?? firstEnabled);
  const active = value ?? uncontrolled;
  const tabStop = items.some((item) => item.value === active && !item.disabled) ? active : firstEnabled;
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const select = (index: number) => {
    const item = items[index];
    if (!item) return;
    if (value === undefined) setUncontrolled(item.value);
    onValueChange?.(item.value);
    tabRefs.current[index]?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const position = enabledIndexes.indexOf(index);
    const last = enabledIndexes.length - 1;
    let target: number | undefined;
    switch (event.key) {
      case "ArrowRight":
        target = enabledIndexes[position >= last ? 0 : position + 1];
        break;
      case "ArrowLeft":
        target = enabledIndexes[position <= 0 ? last : position - 1];
        break;
      case "Home":
        target = enabledIndexes[0];
        break;
      case "End":
        target = enabledIndexes[last];
        break;
      default:
        return;
    }
    event.preventDefault();
    if (target !== undefined) select(target);
  };

  return (
    <TabsContext.Provider value={{ active, baseId }}>
      <div className={className}>
        <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-border">
          {items.map((item, index) => {
            const selected = item.value === active;
            return (
              <button
                key={item.value}
                ref={(element) => {
                  tabRefs.current[index] = element;
                }}
                type="button"
                role="tab"
                id={tabId(baseId, item.value)}
                aria-selected={selected}
                aria-controls={panelId(baseId, item.value)}
                tabIndex={item.value === tabStop ? 0 : -1}
                disabled={item.disabled}
                onClick={() => select(index)}
                onKeyDown={(event) => handleKeyDown(event, index)}
                className={cn(
                  "-mb-px min-h-11 border-b-2 px-3 text-base font-medium whitespace-nowrap transition-colors duration-fast ease-out sm:px-4",
                  selected ? "border-ink text-fg" : "border-transparent text-fg-muted hover:text-fg",
                  item.disabled && "cursor-not-allowed opacity-50",
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        {children}
      </div>
    </TabsContext.Provider>
  );
}

export function TabPanel({
  value,
  children,
  className,
}: Readonly<{ value: string; children: ReactNode; className?: string }>) {
  const context = useContext(TabsContext);
  const selected = context?.active === value;
  const baseId = context?.baseId ?? "";

  return (
    <div
      role="tabpanel"
      id={panelId(baseId, value)}
      aria-labelledby={tabId(baseId, value)}
      tabIndex={0}
      hidden={!selected}
      className={cn("py-6", className)}
    >
      {children}
    </div>
  );
}
