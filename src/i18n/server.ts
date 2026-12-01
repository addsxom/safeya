import "server-only";
import { eq } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { db, schema } from "@/lib/db";
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, matchAcceptLanguage, type Locale } from "./config";
import { DICTIONARIES, type Dict } from "./dictionaries";
import { isEditableKey, setPath } from "./editable";

/** Langue de la requête : choix enregistré (cookie), sinon langue du navigateur, sinon français */
export const getLocale = cache(async (): Promise<Locale> => {
  const chosen = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(chosen)) return chosen;
  return matchAcceptLanguage((await headers()).get("accept-language"));
});

/** Dictionnaire de la langue, avec les textes modifiés dans l'admin */
export async function getDict(locale?: Locale): Promise<Dict> {
  return loadDict(locale ?? (await getLocale()));
}

const loadDict = cache(async (l: Locale): Promise<Dict> => {
  const base = structuredClone(DICTIONARIES[l] ?? DICTIONARIES[DEFAULT_LOCALE]);
  try {
    const overrides = await db.select().from(schema.siteTexts).where(eq(schema.siteTexts.locale, l));
    for (const o of overrides) {
      if (isEditableKey(o.key) && o.value.trim()) setPath(base as unknown as Record<string, unknown>, o.key, o.value);
    }
  } catch {
    /* base indisponible : textes par défaut */
  }
  return base;
});

/** Dictionnaire sans accès à la requête (e-mails, tâches de fond) */
export function staticDict(locale: string | null | undefined): Dict {
  return DICTIONARIES[isLocale(locale) ? locale : DEFAULT_LOCALE];
}
