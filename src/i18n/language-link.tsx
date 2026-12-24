"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { DEFAULT_LANGUAGE, LANGUAGE_NAMES, LANGUAGES } from "./language";
import { useLanguage } from "./language-context";
import { localPath } from "./paths";
import { saveLanguage } from "./preference";

// The query is read in the browser only: the page is cached without it, so the first paint has the address without it.
const readSearch = () => window.location.search;
const noSearch = () => "";
const subscribeToSearch = () => () => undefined;

// Switches the public pages to the other language. The link names that language in itself, keeps the address of the
// page and its query (such as ?next=), and remembers the choice for the dashboard.
export function LanguageLink() {
  const current = useLanguage();
  const pathname = usePathname();
  const search = useSyncExternalStore(subscribeToSearch, readSearch, noSearch);
  const other = LANGUAGES.find((language) => language !== current) ?? DEFAULT_LANGUAGE;
  return (
    <Link
      href={localPath(`${pathname}${search}`, other)}
      lang={other}
      hrefLang={other}
      prefetch={false}
      onClick={() => saveLanguage(other)}
      className="inline-flex min-h-8 items-center rounded-control px-1 text-xs font-medium text-fg-muted underline underline-offset-4 hover:text-fg sm:px-2 sm:text-sm pointer-coarse:min-h-11 pointer-coarse:min-w-11"
    >
      {LANGUAGE_NAMES[other]}
    </Link>
  );
}
