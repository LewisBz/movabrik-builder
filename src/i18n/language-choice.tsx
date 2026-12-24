"use client";

import { choiceClassName } from "@/components/ui/button-styles";
import { LANGUAGES, LANGUAGE_NAMES } from "./language";
import { useLanguage } from "./language-context";
import { saveLanguage } from "./preference";

// The language of the dashboard. Each name is written, and read out, in its own language.
export function LanguageChoice({ label }: { readonly label: string }) {
  const current = useLanguage();
  return (
    <div role="group" aria-label={label} className="flex gap-2">
      {LANGUAGES.map((language) => (
        <button
          key={language}
          type="button"
          lang={language}
          aria-pressed={language === current}
          onClick={() => saveLanguage(language)}
          className={choiceClassName(language === current)}
        >
          {LANGUAGE_NAMES[language]}
        </button>
      ))}
    </div>
  );
}
