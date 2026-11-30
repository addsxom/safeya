import "server-only";
import Stripe from "stripe";

let client: Stripe | null = null;

/**
 * Client Stripe créé à la demande (jamais au build).
 * Par sécurité, seules les clés de TEST (sk_test_ / rk_test_) sont acceptées tant que
 * STRIPE_ALLOW_LIVE n'est pas explicitement réglé à « oui » pour la mise en production.
 */
export function getStripe() {
  if (client) return client;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new StripeNotConfigured();
  const isTest = key.startsWith("sk_test_") || key.startsWith("rk_test_");
  if (!isTest && process.env.STRIPE_ALLOW_LIVE !== "oui") {
    throw new Error("Clé Stripe de production refusée : réglez STRIPE_ALLOW_LIVE=oui uniquement pour le lancement officiel.");
  }
  client = new Stripe(key, { maxNetworkRetries: 2, timeout: 20_000, appInfo: { name: "SAFEYA" } });
  return client;
}

export function stripeConfigured() {
  return !!process.env.STRIPE_SECRET_KEY;
}

export function stripeMode(): "test" | "live" | "absent" {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return "absent";
  return key.includes("_test_") ? "test" : "live";
}

export class StripeNotConfigured extends Error {
  constructor() {
    super("Paiement non configuré (STRIPE_SECRET_KEY manquant).");
  }
}

/** Lien vers le paiement dans le tableau de bord Stripe */
export function dashboardPaymentUrl(paymentIntentId: string) {
  const prefix = stripeMode() === "live" ? "" : "test/";
  return `https://dashboard.stripe.com/${prefix}payments/${encodeURIComponent(paymentIntentId)}`;
}
