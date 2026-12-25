import type { Metadata } from "next";
import { ROUTES } from "@/config/routes";
import type { Language } from "@/i18n/language";
import { localPath } from "@/i18n/paths";
import { AUTH_COPY } from "./copy";

type Screen = "login" | "signup" | "forgotPassword" | "resetPassword" | "createStore";

// The title of a sign-in page is the one its heading shows, in the language of its address.
export function authMetadata(screen: Screen, language: Language): Metadata {
  return {
    title: AUTH_COPY[language][screen].title,
    alternates: { canonical: localPath(ROUTES[screen], language) },
  };
}
