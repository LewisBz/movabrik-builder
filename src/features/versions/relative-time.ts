import { LOCALES, type Language } from "@/i18n/language";

// "5 minutes ago" for recent versions, the date once a week has passed. `now` is passed in, so tests fix the clock.
export function relativeTime(time: number, now: number, language: Language = "en"): string {
  const locale = LOCALES[language];
  const seconds = Math.round((time - now) / 1000);
  const elapsed = -seconds;
  if (elapsed < 60) return language === "es" ? "hace un momento" : "just now";
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "always", style: "long" });
  const minutes = Math.round(elapsed / 60);
  if (minutes < 60) return format.format(-minutes, "minute");
  const hours = Math.round(elapsed / 3600);
  if (hours < 24) return format.format(-hours, "hour");
  const days = Math.round(elapsed / 86_400);
  if (days < 7) return format.format(-days, "day");
  return new Date(time).toLocaleDateString(locale, { year: "numeric", month: "short", day: "numeric" });
}

// The exact date and time, for the tooltip and the viewing bar.
export function exactDate(time: number, language: Language = "en"): string {
  return new Date(time).toLocaleString(LOCALES[language], { dateStyle: "medium", timeStyle: "short" });
}
