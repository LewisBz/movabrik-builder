import { ROUTES } from "@/config/routes";
import { DEFAULT_LANGUAGE, LANGUAGES, type Language } from "./language";

// The pages before the dashboard are kept at the edge, one copy per address, so each language has its own address:
// "/login" and "/es/login". The dashboard has one address and follows the choice kept in the browser.
const LOCALISED: readonly string[] = [ROUTES.home, ROUTES.login, ROUTES.signup, ROUTES.forgotPassword, ROUTES.resetPassword, ROUTES.createStore];

// The address of a page in a language. Pages with a single address come back as they are.
export function localPath(path: string, language: Language): string {
  const { pathname, rest } = split(withoutLanguage(path));
  if (language === DEFAULT_LANGUAGE || !LOCALISED.includes(pathname)) return `${pathname}${rest}`;
  return `/${language}${pathname === "/" ? "" : pathname}${rest}`;
}

// The same page without its language, as ROUTES names it.
export function withoutLanguage(path: string): string {
  const { pathname, rest } = split(path);
  for (const language of LANGUAGES) {
    if (language === DEFAULT_LANGUAGE) continue;
    if (pathname === `/${language}`) return `/${rest}`;
    if (pathname.startsWith(`/${language}/`)) return `${pathname.slice(language.length + 1)}${rest}`;
  }
  return path;
}

function split(path: string): { readonly pathname: string; readonly rest: string } {
  const end = path.search(/[?#]/);
  return end === -1 ? { pathname: path, rest: "" } : { pathname: path.slice(0, end), rest: path.slice(end) };
}
