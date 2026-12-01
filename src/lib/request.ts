import "server-only";
import { createHash } from "node:crypto";

/**
 * Clé anonyme identifiant un client pour limiter les abus (réservations de stock…).
 * IP fiable si un proxy de confiance est déclaré (IPv6 regroupée par /64),
 * sinon jeton aléatoire du navigateur. Seule une empreinte est conservée.
 */
export function clientKeyOf(ip: string | null, browserToken: string | undefined) {
  let raw: string;
  if (ip) {
    raw = ip.includes(":") ? `ip6:${ip.split(":").slice(0, 4).join(":")}` : `ip4:${ip}`;
  } else {
    raw = `nav:${(browserToken ?? "").slice(0, 64) || "inconnu"}`;
  }
  return createHash("sha256").update(raw).digest("hex").slice(0, 32);
}

/** Message d'erreur sûr pour les journaux (jamais les paramètres SQL : données client) */
export function safeErr(e: unknown) {
  const err = e as { name?: string; code?: string; cause?: { code?: string }; type?: string };
  return [err?.name, err?.type, err?.code ?? err?.cause?.code].filter(Boolean).join(" ") || "erreur";
}

/**
 * Adresse publique du site. En production : SITE_URL uniquement (jamais l'en-tête Host,
 * que le visiteur contrôle). En local : l'adresse de la requête.
 */
export function siteUrl(reqOrigin: string) {
  assertProductionConfig();
  return process.env.SITE_URL?.replace(/\/+$/, "") || reqOrigin;
}

/** Réglages obligatoires en production */
export function assertProductionConfig() {
  if (process.env.NODE_ENV !== "production") return;
  if (!process.env.SITE_URL) throw new Error("SITE_URL manquant");
  if (process.env.TRUSTED_PROXY_HOPS === undefined) throw new Error("TRUSTED_PROXY_HOPS manquant (0 si aucun proxy)");
}
