import type { Locale } from "../config";
import { de } from "./de";
import { en } from "./en";
import { fr, type Dict } from "./fr";
import { it } from "./it";

export type { Dict };

/** Dictionnaires de base (sans les textes modifiés dans l'admin) */
export const DICTIONARIES: Record<Locale, Dict> = { fr, de, it, en };
