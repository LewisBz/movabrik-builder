"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button, ButtonLink, CheckIcon, ExternalLinkIcon, IconButton, MenuIcon, useDisclosure, useToast } from "@/components/ui";
import type { Result, Store } from "@/contract";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { FirstPublishDialog, LiveDialog, StoreSettingsDialog, type DialogAnswer, type DialogProblem } from "./publish-dialogs";
import { publishFailureMessage } from "./publish-messages";
import type { PublishResult } from "./publish-flow";
import { publicAddress } from "./copy-address";
import { publishAction } from "./publish-state";
import { PUBLISH_COPY } from "./publish-copy";

export interface StoreSettingsChanges {
  readonly name?: string;
  readonly whatsappPhone?: string | null;
}

export interface PublishControlProps {
  readonly store: Store;
  // The state of the draft in words. Narrow screens show it inside the menu.
  readonly status: string;
  // Unsaved changes exist: publishing saves them first.
  readonly dirty: boolean;
  // A build, restore or publish is running.
  readonly busy: boolean;
  // An earlier version is open in the preview. Publishing still sends the draft, and the button says so.
  readonly viewingOlder: boolean;
  readonly onPublish: (whatsappPhone?: string | null) => Promise<PublishResult>;
  readonly onSaveSettings: (changes: StoreSettingsChanges) => Promise<Result<Store>>;
}

// The publish slot of the top bar. Its one main action follows the draft: publish it when it differs from the
// published version, show a quiet state when it does not, and link to the store when one is published.
export function PublishControl(props: PublishControlProps) {
  const { store, status, dirty, busy, viewingOlder, onPublish, onSaveSettings } = props;
  const language = useLanguage();
  const copy = useCopy(PUBLISH_COPY);
  const toast = useToast();
  const { open: menuOpen, setOpen: setMenuOpen, root: menuRoot, trigger: menuTrigger } = useDisclosure();
  const menuId = useId();
  const [dialog, setDialog] = useState<"first" | "settings" | null>(null);
  const [openings, setOpenings] = useState(0);
  const openDialog = (which: "first" | "settings") => {
    setOpenings((count) => count + 1);
    setDialog(which);
  };
  const [live, setLive] = useState(false);
  const [savedFirst, setSavedFirst] = useState(false);
  const [publishing, setPublishing] = useState(false);
  // Read at the moment of a click, so a second click while a publish runs is refused.
  const inFlight = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const action = publishAction({ publishedRevId: store.publishedRevId, draftRevId: store.draftRevId, dirty, busy: busy || publishing });
  const address = publicAddress(store.slug);

  // Shared by all three publish paths. Returns what happened; the words are read when they are shown.
  async function publish(whatsappPhone: string | null | undefined): Promise<PublishResult> {
    if (inFlight.current) return { kind: "busy" };
    inFlight.current = true;
    setPublishing(true);
    const result = await onPublish(whatsappPhone);
    inFlight.current = false;
    setPublishing(false);
    if (result.kind === "published") {
      setSavedFirst(result.savedFirst === true);
      setLive(true);
    }
    return result;
  }

  async function publishFromButton() {
    const message = publishFailureMessage(await publish(undefined), language);
    // After leaving the page, for example by signing out, there is no one to tell.
    if (message !== null && mounted.current) toast.show({ tone: "danger", title: copy.notPublished, description: message });
  }

  function publishFromFirstDialog(whatsappPhone: string | null | undefined): DialogAnswer {
    return publish(whatsappPhone).then((result): DialogProblem | null => {
      if (result.kind === "published") {
        setDialog(null);
        return null;
      }
      return { kind: "publish", failure: result };
    });
  }

  function saveSettings(changes: StoreSettingsChanges): DialogAnswer {
    return onSaveSettings(changes).then((result): DialogProblem | null => {
      if (result.ok) {
        setDialog(null);
        toast.show({ tone: "success", title: copy.settingsSaved });
        return null;
      }
      return { kind: "settings", error: result.error };
    });
  }

  const mainButton = () =>
    action.kind === "first" ? (
      <Button size="sm" onClick={() => openDialog("first")}>
        {copy.publish}
      </Button>
    ) : (
      <Button
        size="sm"
        loading={action.kind === "busy" && publishing}
        disabled={action.kind === "busy"}
        title={viewingOlder ? copy.publishDraftTitle : undefined}
        onClick={() => void publishFromButton()}
      >
        {viewingOlder ? (
          // One element, so the space between the words survives the button's flex layout.
          <span>
            {copy.publish} <span className="max-sm:sr-only">{copy.draft}</span>
          </span>
        ) : (
          copy.publish
        )}
      </Button>
    );

  const viewStore = () =>
    store.publishedRevId === null ? null : (
      <ButtonLink
        href={`/s/${store.slug}`}
        target="_blank"
        rel="noopener noreferrer"
        variant="ghost"
        size="sm"
        icon={<ExternalLinkIcon aria-hidden="true" className="size-4" />}
      >
        {copy.viewStore}
      </ButtonLink>
    );

  return (
    <div className="flex items-center gap-2">
      {/* Below this width they are in the menu: with a published store and unsaved edits the bar has five buttons. */}
      <div className="flex items-center gap-2 max-xl:hidden">
        {viewStore()}
        <Button variant="secondary" size="sm" onClick={() => openDialog("settings")}>
          {copy.storeSettings}
        </Button>
      </div>
      {action.kind === "published" ? (
        <span className="inline-flex min-h-8 items-center gap-1.5 px-1 text-sm font-medium text-success-text max-sm:gap-1 max-sm:px-0 max-sm:text-xs pointer-coarse:min-h-11">
          <CheckIcon aria-hidden="true" className="size-4" />
          {copy.published}
        </span>
      ) : (
        mainButton()
      )}
      <div ref={menuRoot} className="relative xl:hidden">
        <IconButton
          ref={menuTrigger}
          label={copy.storeMenu}
          icon={<MenuIcon />}
          variant="secondary"
          size="sm"
          aria-expanded={menuOpen}
          aria-controls={menuId}
          onClick={() => setMenuOpen((value) => !value)}
        />
        {menuOpen ? (
          <div id={menuId} className="absolute right-0 z-30 mt-2 flex w-64 origin-top-right flex-col items-stretch gap-2 rounded-card panel-in border border-border bg-surface p-3 shadow-float">
            <p className="px-1 text-sm text-fg-muted">{status}</p>
            {viewStore()}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                // The dialog gives focus back to the button that stays on screen.
                menuTrigger.current?.focus();
                setMenuOpen(false);
                openDialog("settings");
              }}
            >
              {copy.storeSettings}
            </Button>
          </div>
        ) : null}
      </div>

      {/* Keyed by opening: each time a dialog opens it starts from the store as it is now, not from an earlier open. */}
      <FirstPublishDialog
        key={`first-${openings}`}
        open={dialog === "first"}
        address={address}
        storedPhone={store.whatsappPhone}
        busy={publishing}
        onClose={() => setDialog(null)}
        onPublish={publishFromFirstDialog}
      />
      <StoreSettingsDialog
        key={`settings-${openings}`}
        open={dialog === "settings"}
        name={store.name}
        storedPhone={store.whatsappPhone}
        busy={publishing}
        onClose={() => setDialog(null)}
        onSave={saveSettings}
      />
      <LiveDialog
        open={live}
        address={address}
        storeName={store.name}
        savedNote={savedFirst ? copy.savedFirstNote : undefined}
        onClose={() => setLive(false)}
      />
    </div>
  );
}
