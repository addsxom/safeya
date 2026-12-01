"use client";

/**
 * Consentement aux cookies et traceurs (nLPD suisse, RGPD si visiteurs européens).
 * Par défaut : rien d'autre que le strict nécessaire. Le choix est gardé 6 mois.
 */
export type Consent = { v: 1; analytics: boolean; marketing: boolean; at: string };

const KEY = "safeya-consent";
const MAX_AGE_MS = 182 * 86_400_000;
export const CONSENT_EVENT = "safeya:consent";
export const OPEN_CONSENT_EVENT = "safeya:consent-open";

export function readConsent(): Consent | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const c = JSON.parse(raw) as Consent;
    if (c.v !== 1 || Date.now() - new Date(c.at).getTime() > MAX_AGE_MS) return null;
    return c;
  } catch {
    return null;
  }
}

export function saveConsent(choice: { analytics: boolean; marketing: boolean }) {
  const previous = readConsent();
  const c: Consent = { v: 1, ...choice, at: new Date().toISOString() };
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    /* stockage indisponible : le bandeau réapparaîtra */
  }
  // Retrait d'un consentement : suppression des cookies des outils, puis rechargement
  if (previous && ((previous.analytics && !c.analytics) || (previous.marketing && !c.marketing))) {
    clearTrackerCookies(!c.analytics, !c.marketing);
    window.location.reload();
    return;
  }
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: c }));
}

/** Supprime les cookies déposés par Google Analytics (_ga, _gid…), Meta (_fbp, _fbc) et TikTok (_ttp) */
function clearTrackerCookies(analytics: boolean, marketing: boolean) {
  const patterns = [...(analytics ? [/^_ga/, /^_gid$/, /^_gat/] : []), ...(marketing ? [/^_fbp$/, /^_fbc$/, /^_ttp$/, /^_tt_/] : [])];
  const host = window.location.hostname;
  const domains = ["", host, `.${host}`, `.${host.split(".").slice(-2).join(".")}`];
  for (const part of document.cookie.split(";")) {
    const name = part.split("=")[0]?.trim();
    if (!name || !patterns.some((p) => p.test(name))) continue;
    for (const d of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/${d ? `; domain=${d}` : ""}`;
    }
  }
}

export function openConsentSettings() {
  window.dispatchEvent(new Event(OPEN_CONSENT_EVENT));
}

/** Événement de suivi (n'est transmis qu'aux outils autorisés et chargés) */
export function track(name: "add_to_cart" | "begin_checkout" | "purchase", data: Record<string, unknown> = {}) {
  window.dispatchEvent(new CustomEvent("safeya:track", { detail: { name, data } }));
}
