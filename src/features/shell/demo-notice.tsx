import { ButtonLink, CloseIcon, IconButton } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { useLanguage } from "@/i18n/language-context";
import { localPath } from "@/i18n/paths";
import { SHELL_COPY } from "./copy";

const KEY = "movabrik.demo-notice-dismissed";

// Storage can be blocked, and then the notice simply comes back after a reload.
export function isDemoNoticeDismissed(): boolean {
  try {
    return window.sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function dismissDemoNotice(): void {
  try {
    window.sessionStorage.setItem(KEY, "1");
  } catch {
    // Blocked storage: dismissed until the page is loaded again.
  }
}

// One line. The account menu says the same, so dismissing it loses nothing.
export function DemoNotice({ fullBleed, onDismiss }: { readonly fullBleed: boolean; readonly onDismiss: () => void }) {
  const language = useLanguage();
  const copy = SHELL_COPY[language].notice;
  return (
    <div className={`shrink-0 border-b border-border bg-accent-subtle ${fullBleed ? "[@media(max-height:30rem)]:hidden" : ""}`}>
      <div className={`flex items-center gap-2 px-4 text-xs text-fg sm:px-6 sm:py-0.5 sm:text-sm ${fullBleed ? "" : "mx-auto max-w-6xl"}`}>
        <p className="min-w-0 flex-1">
          <span className="sm:hidden">{copy.short}</span>
          <span className="max-sm:hidden">{copy.long}</span>
        </p>
        <ButtonLink href={localPath(ROUTES.signup, language)} variant="ghost" size="sm" className="shrink-0 max-sm:px-2">
          <span aria-hidden="true" className="sm:hidden">
            {copy.createShort}
          </span>
          <span className="max-sm:sr-only">{copy.create}</span>
        </ButtonLink>
        <IconButton label={copy.dismiss} icon={<CloseIcon />} size="sm" className="shrink-0" onClick={onDismiss} />
      </div>
    </div>
  );
}
