"use client";

import { createContext, useContext, type ReactNode } from "react";
import { fmt, INTL_LOCALE, type Locale } from "./config";
import type { Dict } from "./dictionaries/fr";

type Ctx = { t: Dict; locale: Locale; fmt: typeof fmt; intl: string };

const I18nCtx = createContext<Ctx | null>(null);

/** Transmet au navigateur la langue et les textes choisis par le serveur. */
export function I18nProvider({ locale, dict, children }: { locale: Locale; dict: Dict; children: ReactNode }) {
  return <I18nCtx.Provider value={{ t: dict, locale, fmt, intl: INTL_LOCALE[locale] }}>{children}</I18nCtx.Provider>;
}

export function useI18n() {
  const c = useContext(I18nCtx);
  if (!c) throw new Error("useI18n doit être utilisé dans I18nProvider");
  return c;
}
