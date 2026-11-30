"use client";

/**
 * Provenance de la visite (liens de campagne utm_*, QR codes, réseaux sociaux).
 * Gardée pour la session de navigation uniquement, puis jointe à la commande
 * pour les statistiques « provenance des ventes ». Aucune donnée personnelle.
 */
const KEY = "safeya-attribution";

export function captureAttribution() {
  try {
    if (sessionStorage.getItem(KEY)) return;
    const p = new URLSearchParams(window.location.search);
    const ref = document.referrer ? new URL(document.referrer).hostname : undefined;
    const data = {
      source: p.get("utm_source")?.slice(0, 60) || (ref && ref !== window.location.hostname ? ref.slice(0, 60) : undefined),
      medium: p.get("utm_medium")?.slice(0, 60) || undefined,
      campaign: p.get("utm_campaign")?.slice(0, 80) || undefined,
    };
    sessionStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* stockage indisponible : pas d'attribution */
  }
}

/**
 * Jeton aléatoire propre à ce navigateur (aucune donnée personnelle) : permet au
 * serveur de limiter le nombre de paiements ouverts en même temps par visiteur.
 */
export function browserToken() {
  try {
    let t = localStorage.getItem("safeya-client");
    if (!t || !/^[A-Za-z0-9_-]{16,64}$/.test(t)) {
      const bytes = crypto.getRandomValues(new Uint8Array(18));
      t = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      localStorage.setItem("safeya-client", t);
    }
    return t;
  } catch {
    return undefined;
  }
}

export function readAttribution() {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Record<string, string | undefined>) : undefined;
  } catch {
    return undefined;
  }
}
