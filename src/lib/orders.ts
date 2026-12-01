import "server-only";
import { and, asc, eq, inArray, lt, or, isNull, lte, sql } from "drizzle-orm";
import { randomBytes, randomUUID } from "node:crypto";
import type Stripe from "stripe";
import { z } from "zod";
import { db, schema } from "./db";
import { alertEmail, confirmationEmail, enqueueEmail, notifyEmail, recoveryEmail, refundEmail, shippedEmail } from "./email";
import { unsubscribeUrlFor } from "./newsletter";
import { checkPromo, releasePromoUse, reservePromoUse } from "./promo";
import { loadShipping } from "./catalog-server";
import { MAX_PER_LINE } from "./catalog";
import { getStripe, stripeMode } from "./stripe";
import type { Dict } from "@/i18n/dictionaries/fr";
import type { Locale } from "@/i18n/config";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Order = typeof schema.orders.$inferSelect;

/** Durée de réservation du stock pendant le paiement (Stripe impose 30 min minimum) */
const CHECKOUT_MINUTES = 31;
/** Nombre maximum d'articles par commande (limite aussi le stock qu'un seul paiement peut bloquer) */
export const MAX_ORDER_UNITS = 12;
/** Paiements en cours simultanés pour un même client (au-delà, le plus ancien est annulé) */
const MAX_PENDING_PER_CLIENT = 2;

/** Erreur montrée au client : `code` est traduit dans sa langue (dictionnaire « errors »). */
export class CheckoutError extends Error {
  constructor(
    message: string,
    readonly code?: keyof Dict["errors"],
    readonly vars: Record<string, string | number> = {},
  ) {
    super(message);
  }
}

export const CartSchema = z
  .array(
    z.object({
      productId: z.string().min(1).max(60),
      finishId: z.string().min(1).max(60),
      qty: z.number().int().min(1).max(MAX_PER_LINE),
    }),
  )
  .min(1)
  .max(20);

export const AttributionSchema = z
  .object({
    source: z.string().max(60).optional(),
    medium: z.string().max(60).optional(),
    campaign: z.string().max(80).optional(),
    referrer: z.string().max(200).optional(),
  })
  .optional();

const isLive = () => stripeMode() === "live";

async function logEvent(tx: Tx, orderId: number, type: string, message: string, adminId?: number) {
  await tx.insert(schema.orderEvents).values({ orderId, type, message, adminId: adminId ?? null });
}

async function alertOwner(tx: Tx, orderId: number, subject: string, message: string) {
  const to = process.env.ORDER_NOTIFY_EMAIL;
  if (to) await enqueueEmail(tx, { to, ...alertEmail(subject, message), kind: "alert", orderId });
}

/* =========================================================
   1. Création du paiement
   ========================================================= */

/**
 * Vérifie le panier, réserve le stock, crée la commande « en attente de paiement »
 * puis la session Stripe Checkout. Les prix viennent TOUJOURS de la base, jamais du navigateur.
 * `clientKey` (IP ou jeton navigateur, déjà haché) limite le stock qu'un même client peut bloquer.
 */
export async function createCheckout(input: {
  lines: z.infer<typeof CartSchema>;
  attribution?: z.infer<typeof AttributionSchema>;
  origin: string;
  clientKey: string;
  promoCode?: string | null;
  locale?: Locale;
}) {
  // Fusion des lignes identiques, puis tri : ordre de verrouillage stable (pas d'interblocage)
  const merged = new Map<string, { productId: string; finishId: string; qty: number }>();
  for (const l of input.lines) {
    const key = `${l.productId}|${l.finishId}`;
    const prev = merged.get(key);
    merged.set(key, { ...l, qty: Math.min(MAX_PER_LINE, (prev?.qty ?? 0) + l.qty) });
  }
  const lines = [...merged.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, l]) => l);
  if (lines.reduce((n, l) => n + l.qty, 0) > MAX_ORDER_UNITS) {
    throw new CheckoutError(`${MAX_ORDER_UNITS} articles maximum par commande.`, "maxUnits", { n: MAX_ORDER_UNITS });
  }

  // Un même client ne bloque pas le stock avec plusieurs paiements ouverts : les plus anciens sont fermés
  const pending = await db
    .select({ id: schema.orders.id })
    .from(schema.orders)
    .where(and(eq(schema.orders.clientKey, input.clientKey), eq(schema.orders.status, "pending_payment")))
    .orderBy(asc(schema.orders.id));
  for (const p of pending.slice(0, Math.max(0, pending.length - MAX_PENDING_PER_CLIENT + 1))) {
    await closePending(p.id, "Remplacée par un nouveau paiement du même client").catch(() => {});
  }

  const shipping = await loadShipping();
  const cancelToken = randomBytes(24).toString("base64url");
  const checkoutKey = randomUUID();

  const order = await db.transaction(async (tx) => {
    const items: (typeof schema.orderItems.$inferInsert)[] = [];
    let subtotal = 0;

    for (const l of lines) {
      const [row] = await tx
        .select({ v: schema.variants, p: schema.products, f: schema.finishes })
        .from(schema.variants)
        .innerJoin(schema.products, eq(schema.variants.productId, schema.products.id))
        .innerJoin(schema.finishes, eq(schema.variants.finishId, schema.finishes.id))
        .where(and(eq(schema.variants.productId, l.productId), eq(schema.variants.finishId, l.finishId)))
        .limit(1);
      if (!row || !row.v.active || !row.p.active) throw new CheckoutError("Article indisponible", "unavailable");

      // Réservation atomique : échoue si le stock est insuffisant
      const reserved = await tx
        .update(schema.variants)
        .set({ stock: sql`${schema.variants.stock} - ${l.qty}` })
        .where(and(eq(schema.variants.id, row.v.id), sql`${schema.variants.stock} >= ${l.qty}`))
        .returning({ id: schema.variants.id });
      if (!reserved.length) {
        throw new CheckoutError("Stock insuffisant", "stock", { name: `${row.p.name} — ${row.f.name}` });
      }

      subtotal += row.p.priceCents * l.qty;
      items.push({
        orderId: 0,
        variantId: row.v.id,
        productId: row.p.id,
        productName: row.p.name,
        finishName: row.f.name,
        sku: row.v.sku,
        unitPriceCents: row.p.priceCents,
        unitCostCents: row.p.costCents,
        quantity: l.qty,
      });
    }

    // Code promo : vérifié et réservé dans la même transaction (jamais au-delà de sa limite d'utilisation)
    let discount = 0;
    let promo: (typeof schema.promoCodes.$inferSelect) | null = null;
    if (input.promoCode) {
      const check = await checkPromo(tx, input.promoCode, subtotal);
      if (!check.ok) throw new CheckoutError("Code promo refusé", check.code, check.vars);
      if (!(await reservePromoUse(tx, check.promo.id))) throw new CheckoutError("Code promo épuisé", "promoGone");
      promo = check.promo;
      discount = check.discountCents;
    }

    const [created] = await tx
      .insert(schema.orders)
      .values({
        number: `TMP-${checkoutKey}`,
        subtotalCents: subtotal,
        discountCents: discount,
        totalCents: subtotal - discount,
        promoCode: promo?.code ?? null,
        promoCodeId: promo?.id ?? null,
        influencerId: promo?.influencerId ?? null,
        reservedUntil: new Date(Date.now() + (CHECKOUT_MINUTES + 5) * 60_000),
        nextSweepAt: new Date(Date.now() + (CHECKOUT_MINUTES + 5) * 60_000),
        attribution: input.attribution ?? null,
        livemode: isLive(),
        locale: input.locale ?? "fr",
        checkoutKey,
        cancelToken,
        clientKey: input.clientKey,
      })
      .returning();
    const number = `SFY-${new Date().getFullYear()}-${String(created.id).padStart(6, "0")}`;
    await tx.update(schema.orders).set({ number }).where(eq(schema.orders.id, created.id));

    await tx.insert(schema.orderItems).values(items.map((i) => ({ ...i, orderId: created.id })));
    for (const i of items) {
      await tx.insert(schema.stockMovements).values({
        variantId: i.variantId!,
        delta: -i.quantity,
        reason: "reservation",
        note: `Commande ${number} (paiement en cours)`,
      });
    }
    await logEvent(tx, created.id, "created", "Commande créée, paiement en attente");
    return { ...created, number, items };
  });

  // Frais de livraison calculés avant le paiement (offerts au-delà du seuil)
  // Seuil de livraison offerte calculé APRÈS remise
  const free = order.subtotalCents - order.discountCents >= Math.round(shipping.freeFromCHF * 100);
  const shippingOptions: Stripe.Checkout.SessionCreateParams.ShippingOption[] = shipping.options.map((o, i) => ({
    shipping_rate_data: {
      type: "fixed_amount",
      display_name: free && i === 0 ? `${o.name} (offerte)` : o.name,
      fixed_amount: { amount: free && i === 0 ? 0 : Math.round(o.priceCHF * 100), currency: "chf" },
      metadata: { option: o.id },
    },
  }));

  try {
    const stripe = getStripe();
    // Remise : coupon Stripe à usage unique, du montant exact calculé par le serveur
    const coupon =
      order.discountCents > 0
        ? await stripe.coupons.create(
            { amount_off: order.discountCents, currency: "chf", duration: "once", max_redemptions: 1, name: `Code ${order.promoCode}` },
            { idempotencyKey: `safeya-coupon-${checkoutKey}` },
          )
        : null;
    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        currency: "chf",
        // Page de paiement Stripe dans la langue du client
        locale: input.locale ?? "fr",
        line_items: order.items.map((i) => ({
          quantity: i.quantity,
          price_data: {
            currency: "chf",
            unit_amount: i.unitPriceCents,
            product_data: { name: `${i.productName} — ${i.finishName}`, metadata: { sku: i.sku } },
          },
        })),
        ...(coupon ? { discounts: [{ coupon: coupon.id }] } : {}),
        shipping_address_collection: { allowed_countries: ["CH"] },
        custom_text: {
          submit: { message: `En payant, vous acceptez nos conditions générales de vente : ${input.origin}/cgv` },
        },
        shipping_options: shippingOptions,
        phone_number_collection: { enabled: true },
        billing_address_collection: "auto",
        client_reference_id: order.number,
        metadata: { order_id: String(order.id), order_number: order.number },
        payment_intent_data: { metadata: { order_id: String(order.id), order_number: order.number } },
        expires_at: Math.floor(Date.now() / 1000) + CHECKOUT_MINUTES * 60,
        success_url: `${input.origin}/commande/confirmee?ref={CHECKOUT_SESSION_ID}`,
        cancel_url: `${input.origin}/commande/annulee?ref=${cancelToken}`,
      },
      { idempotencyKey: `safeya-checkout-${checkoutKey}` },
    );
    await db.update(schema.orders).set({ stripeSessionId: session.id }).where(eq(schema.orders.id, order.id));
    if (!session.url) throw new Error("Session Stripe sans adresse de paiement");
    return { url: session.url, orderNumber: order.number };
  } catch (e) {
    // Échec côté Stripe : la commande est annulée et le stock rendu immédiatement
    await db.transaction((tx) => cancelAndRelease(tx, order.id, "Création du paiement impossible"));
    throw e;
  }
}

/* =========================================================
   2. Stock et statuts
   ========================================================= */

/** Rend le stock réservé (une seule fois par commande) */
async function releaseStock(tx: Tx, orderId: number, reason: "release" | "return", note: string) {
  const [locked] = await tx
    .update(schema.orders)
    .set({ stockReleased: true, updatedAt: new Date() })
    .where(and(eq(schema.orders.id, orderId), eq(schema.orders.stockReleased, false)))
    .returning({ id: schema.orders.id });
  if (!locked) return false;
  const items = await tx.select().from(schema.orderItems).where(eq(schema.orderItems.orderId, orderId));
  for (const i of items) {
    if (!i.variantId) continue;
    await tx
      .update(schema.variants)
      .set({ stock: sql`${schema.variants.stock} + ${i.quantity}` })
      .where(eq(schema.variants.id, i.variantId));
    await tx.insert(schema.stockMovements).values({ variantId: i.variantId, delta: i.quantity, reason, note });
  }
  return true;
}

/** Annule une commande NON payée et rend son stock */
export async function cancelAndRelease(tx: Tx, orderId: number, why: string) {
  const [o] = await tx
    .update(schema.orders)
    .set({ status: "cancelled", reservedUntil: null, nextSweepAt: null, updatedAt: new Date() })
    .where(and(eq(schema.orders.id, orderId), eq(schema.orders.status, "pending_payment")))
    .returning();
  if (!o) return false;
  await releaseStock(tx, orderId, "release", `Commande ${o.number} : ${why}`);
  if (o.promoCodeId) await releasePromoUse(tx, o.promoCodeId);
  await logEvent(tx, orderId, "cancelled", why);
  return true;
}

/**
 * Ferme le paiement Stripe d'une commande en attente puis l'annule.
 * Si Stripe indique que le paiement a abouti entre-temps, la commande n'est PAS annulée.
 */
async function closePending(orderId: number, why: string) {
  const o = await db.query.orders.findFirst({ where: eq(schema.orders.id, orderId) });
  if (!o || o.status !== "pending_payment") return false;
  if (o.stripeSessionId) {
    const stripe = getStripe();
    let s = await stripe.checkout.sessions.retrieve(o.stripeSessionId);
    if (s.status === "open") s = await stripe.checkout.sessions.expire(s.id);
    if (s.status === "complete") return false; // payée : le webhook ou la vérification la confirmera
  }
  return db.transaction((tx) => cancelAndRelease(tx, orderId, why));
}

function addressFrom(session: Stripe.Checkout.Session): schema.Address | null {
  const s = session.collected_information?.shipping_details;
  if (!s?.address) return null;
  return {
    name: s.name ?? "",
    line1: s.address.line1 ?? "",
    line2: s.address.line2,
    postalCode: s.address.postal_code ?? "",
    city: s.address.city ?? "",
    state: s.address.state,
    country: s.address.country ?? "CH",
  };
}

/** Nom du mode de livraison choisi (la notification Stripe ne contient que son identifiant) */
async function shippingNameOf(session: Stripe.Checkout.Session) {
  const rate = session.shipping_cost?.shipping_rate;
  if (!rate) return null;
  if (typeof rate === "object") return rate.display_name ?? null;
  try {
    return (await getStripe().shippingRates.retrieve(rate)).display_name ?? null;
  } catch {
    return null;
  }
}

/** Copie les informations client et montants de la session Stripe sur la commande */
async function syncFromSession(tx: Tx, orderId: number, session: Stripe.Checkout.Session, shippingName: string | null) {
  await tx
    .update(schema.orders)
    .set({
      email: session.customer_details?.email ?? null,
      customerName: session.collected_information?.shipping_details?.name ?? session.customer_details?.name ?? null,
      phone: session.customer_details?.phone ?? null,
      shippingAddress: addressFrom(session),
      shippingMethod: shippingName ?? null,
      shippingCents: session.shipping_cost?.amount_total ?? 0,
      discountCents: session.total_details?.amount_discount ?? 0,
      totalCents: session.amount_total ?? 0,
      stripePaymentIntentId: typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null),
      updatedAt: new Date(),
    })
    .where(eq(schema.orders.id, orderId));
}

/**
 * Paiement confirmé par Stripe. Contrôles de cohérence, puis passage à « payée »
 * (une seule fois) et préparation des e-mails. Un paiement reçu sur une commande
 * déjà annulée déclenche une alerte au propriétaire (à rembourser).
 */
async function confirmPayment(tx: Tx, orderId: number, session: Stripe.Checkout.Session, shippingName: string | null) {
  const current = await tx.query.orders.findFirst({ where: eq(schema.orders.id, orderId) });
  if (!current) return;
  if (current.status !== "pending_payment") {
    if (current.status === "cancelled") {
      await logEvent(tx, orderId, "anomaly", "Paiement reçu sur une commande annulée : à rembourser");
      await alertOwner(tx, orderId, `Paiement reçu sur la commande annulée ${current.number}`, "Le client a payé une commande déjà annulée (stock rendu). Remboursez-la depuis l'admin ou Stripe.");
    }
    return;
  }
  // Montant attendu = sous-total moins la remise calculée PAR LE SERVEUR (jamais celle déclarée ailleurs)
  if (session.currency !== "chf" || (session.amount_total ?? 0) < current.totalCents) {
    await logEvent(tx, orderId, "anomaly", `Montant ou devise inattendus (${session.amount_total} ${session.currency})`);
    await alertOwner(tx, orderId, `Anomalie de paiement sur ${current.number}`, "Le montant payé ne correspond pas à la commande. Vérifiez dans Stripe avant d'expédier.");
    return;
  }

  await syncFromSession(tx, orderId, session, shippingName);
  const [o] = await tx
    .update(schema.orders)
    .set({ status: "paid", paidAt: new Date(), reservedUntil: null, nextSweepAt: null, updatedAt: new Date() })
    .where(and(eq(schema.orders.id, orderId), eq(schema.orders.status, "pending_payment")))
    .returning();
  if (!o) return;
  const items = await tx.select().from(schema.orderItems).where(eq(schema.orderItems.orderId, orderId));
  // Le stock a déjà été déduit à la réservation : la vente devient simplement définitive
  await logEvent(tx, orderId, "paid", `Paiement confirmé : ${(o.totalCents / 100).toFixed(2)} CHF`);
  if (o.email) await enqueueEmail(tx, { to: o.email, ...confirmationEmail(o, items), kind: "confirmation", orderId });
  const notify = process.env.ORDER_NOTIFY_EMAIL;
  if (notify) await enqueueEmail(tx, { to: notify, ...notifyEmail(o, items), kind: "notification", orderId });
}

const isPaid = (s: Stripe.Checkout.Session) => s.payment_status === "paid" || s.payment_status === "no_payment_required";

function orderIdFromSession(session: Stripe.Checkout.Session) {
  const id = Number(session.metadata?.order_id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/* =========================================================
   3. Webhooks Stripe (signature déjà vérifiée par la route)
   ========================================================= */

export async function handleStripeEvent(event: Stripe.Event) {
  // Environnements séparés : un événement de test n'agit jamais sur la boutique réelle, et inversement
  if (event.livemode !== isLive()) return;

  // Appels réseau faits AVANT la transaction (elle doit rester courte)
  const shippingName =
    event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded"
      ? await shippingNameOf(event.data.object)
      : null;

  await db.transaction(async (tx) => {
    // Un même événement n'est appliqué qu'une fois (Stripe peut le renvoyer)
    const fresh = await tx
      .insert(schema.stripeEvents)
      .values({ id: event.id, type: event.type })
      .onConflictDoNothing()
      .returning({ id: schema.stripeEvents.id });
    if (!fresh.length) return;

    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
      case "checkout.session.async_payment_failed":
      case "checkout.session.expired": {
        const session = event.data.object;
        const orderId = orderIdFromSession(session);
        if (!orderId) return;
        const order = await tx.query.orders.findFirst({ where: eq(schema.orders.id, orderId) });
        // La session doit être exactement celle enregistrée pour cette commande
        if (!order || order.stripeSessionId !== session.id) return;

        if (event.type === "checkout.session.expired") {
          const cancelled = await cancelAndRelease(tx, orderId, "Paiement non finalisé (session expirée)");
          // Relance : uniquement si l'adresse est inscrite ET confirmée à la newsletter (consentement prouvé)
          const email = session.customer_details?.email?.toLowerCase();
          if (cancelled && email) {
            const sub = await tx.query.newsletterSubscribers.findFirst({ where: eq(schema.newsletterSubscribers.email, email) });
            const site = process.env.SITE_URL?.replace(/\/+$/, "");
            if (sub?.status === "confirmed" && site) {
              await enqueueEmail(tx, { to: email, ...recoveryEmail(order.locale, order.number, `${site}/`, unsubscribeUrlFor(sub, site)), kind: "recovery", orderId });
              await logEvent(tx, orderId, "recovery", "E-mail de relance envoyé (inscrit à la newsletter)");
            }
          }
        } else if (event.type === "checkout.session.async_payment_failed") {
          await cancelAndRelease(tx, orderId, "Paiement refusé");
        } else if (isPaid(session)) {
          await confirmPayment(tx, orderId, session, shippingName);
        } else {
          await logEvent(tx, orderId, "payment_processing", "Paiement en cours de traitement par la banque");
        }
        return;
      }
      case "charge.refunded": {
        const charge = event.data.object;
        const pi = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
        if (!pi) return;
        const order = await tx.query.orders.findFirst({ where: eq(schema.orders.stripePaymentIntentId, pi) });
        if (!order) return;
        // Le total remboursé ne fait que croître (pas d'écrasement par un événement plus ancien)
        const [u] = await tx
          .update(schema.orders)
          .set({ refundedCents: sql`LEAST(${schema.orders.totalCents}, GREATEST(${schema.orders.refundedCents}, ${charge.amount_refunded}))`, updatedAt: new Date() })
          .where(eq(schema.orders.id, order.id))
          .returning();
        if (u && u.refundedCents >= u.totalCents && u.totalCents > 0 && ["paid", "preparing", "shipped"].includes(u.status)) {
          await tx.update(schema.orders).set({ status: "refunded" }).where(eq(schema.orders.id, order.id));
        }
        if (u && u.refundedCents !== order.refundedCents) {
          await logEvent(tx, order.id, "refund_confirmed", `Remboursement confirmé par Stripe : ${(u.refundedCents / 100).toFixed(2)} CHF au total`);
        }
        return;
      }
      case "charge.dispute.created": {
        const dispute = event.data.object;
        const pi = typeof dispute.payment_intent === "string" ? dispute.payment_intent : dispute.payment_intent?.id;
        const order = pi ? await tx.query.orders.findFirst({ where: eq(schema.orders.stripePaymentIntentId, pi) }) : null;
        if (!order) return;
        await logEvent(tx, order.id, "dispute", `Contestation ouverte par le client (${dispute.reason}) : répondre dans Stripe`);
        await alertOwner(tx, order.id, `Contestation de paiement sur ${order.number}`, "Le client conteste le paiement auprès de sa banque. Répondez dans le tableau de bord Stripe avant l'échéance.");
        return;
      }
      default:
        return;
    }
  });
}

/* =========================================================
   4. Commandes restées en attente
   ========================================================= */

/**
 * Filet de sécurité si un webhook n'arrive pas : vérifie auprès de Stripe les commandes
 * en attente dont la réservation a expiré. Chaque commande est revue avec un délai
 * croissant (jamais bloquante pour les suivantes). À lancer hors des requêtes publiques.
 */
export async function sweepStaleOrders(limit = 10) {
  const now = new Date();
  const stale = await db
    .select()
    .from(schema.orders)
    .where(
      and(
        eq(schema.orders.status, "pending_payment"),
        lt(schema.orders.reservedUntil, now),
        or(isNull(schema.orders.nextSweepAt), lte(schema.orders.nextSweepAt, now)),
      ),
    )
    .orderBy(asc(schema.orders.nextSweepAt))
    .limit(limit);

  for (const o of stale) {
    // Prochain passage : délai croissant (5 min, 10 min, 20 min… plafonné à 6 h)
    const delayMin = Math.min(360, 5 * 2 ** Math.min(o.sweepAttempts, 7));
    await db
      .update(schema.orders)
      .set({ sweepAttempts: sql`${schema.orders.sweepAttempts} + 1`, nextSweepAt: new Date(Date.now() + delayMin * 60_000) })
      .where(eq(schema.orders.id, o.id));
    try {
      if (!o.stripeSessionId || o.livemode !== isLive()) {
        // Pas de paiement ouvert, ou paiement créé dans l'autre environnement (test/production)
        await db.transaction((tx) => cancelAndRelease(tx, o.id, o.stripeSessionId ? "Paiement d'un autre environnement Stripe" : "Paiement jamais ouvert"));
        continue;
      }
      const stripe = getStripe();
      let session: Stripe.Checkout.Session;
      try {
        session = await stripe.checkout.sessions.retrieve(o.stripeSessionId);
      } catch (e) {
        if ((e as { code?: string }).code === "resource_missing") {
          await db.transaction((tx) => cancelAndRelease(tx, o.id, "Paiement introuvable chez Stripe"));
        }
        continue;
      }
      if (session.status === "open") session = await stripe.checkout.sessions.expire(session.id);
      const shippingName = session.status === "complete" && isPaid(session) ? await shippingNameOf(session) : null;
      await db.transaction(async (tx) => {
        if (session.status === "complete" && isPaid(session)) await confirmPayment(tx, o.id, session, shippingName);
        else if (session.status === "expired") await cancelAndRelease(tx, o.id, "Paiement non finalisé (vérification automatique)");
        // complete + unpaid : paiement différé en cours, nouvel essai plus tard
      });
    } catch {
      /* Stripe indisponible : nouvel essai au prochain passage */
    }
  }
}

/**
 * Au retour sur la page de confirmation : si le webhook n'est pas encore arrivé,
 * on interroge Stripe directement pour confirmer le paiement.
 */
export async function reconcileSession(sessionId: string) {
  const o = await db.query.orders.findFirst({ where: eq(schema.orders.stripeSessionId, sessionId) });
  if (!o || o.status !== "pending_payment" || o.livemode !== isLive()) return;
  try {
    const session = await getStripe().checkout.sessions.retrieve(sessionId);
    if (session.status !== "complete" || !isPaid(session)) return;
    const shippingName = await shippingNameOf(session);
    await db.transaction((tx) => confirmPayment(tx, o.id, session, shippingName));
  } catch {
    /* Le webhook prendra le relais */
  }
}

/** Retour « paiement annulé » : ferme le paiement et rend le stock tout de suite (jeton secret requis) */
export async function cancelByToken(token: string) {
  const o = await db.query.orders.findFirst({ where: eq(schema.orders.cancelToken, token) });
  if (!o || o.status !== "pending_payment" || o.livemode !== isLive()) return false;
  try {
    return await closePending(o.id, "Paiement abandonné par le client");
  } catch {
    return false;
  }
}

/* =========================================================
   5. Actions de l'administration
   ========================================================= */

export async function setPreparing(orderId: number, adminId: number) {
  return db.transaction(async (tx) => {
    const [o] = await tx
      .update(schema.orders)
      .set({ status: "preparing", updatedAt: new Date() })
      .where(and(eq(schema.orders.id, orderId), eq(schema.orders.status, "paid")))
      .returning();
    if (!o) return false;
    await logEvent(tx, orderId, "preparing", "Commande en préparation", adminId);
    return true;
  });
}

export async function setShipped(orderId: number, adminId: number, carrier: string, trackingNumber: string) {
  return db.transaction(async (tx) => {
    const [o] = await tx
      .update(schema.orders)
      .set({
        status: "shipped",
        carrier,
        trackingNumber,
        shippedAt: new Date(),
        // Invitation à laisser un avis une semaine après l'expédition (une seule fois par commande)
        reviewInviteAt: sql`coalesce(${schema.orders.reviewInviteAt}, now() + interval '7 days')`,
        updatedAt: new Date(),
      })
      .where(and(eq(schema.orders.id, orderId), inArray(schema.orders.status, ["paid", "preparing"])))
      .returning();
    if (!o) return false;
    await logEvent(tx, orderId, "shipped", `Expédiée avec ${carrier}, suivi ${trackingNumber}`, adminId);
    if (o.email) await enqueueEmail(tx, { to: o.email, ...shippedEmail(o), kind: "shipped", orderId });
    return true;
  });
}

/** Colis revenu : les articles peuvent être remis en stock (contrôlés en bon état) */
export async function setReturned(orderId: number, adminId: number, restock: boolean) {
  return db.transaction(async (tx) => {
    const [o] = await tx
      .update(schema.orders)
      .set({ status: "returned", updatedAt: new Date() })
      .where(and(eq(schema.orders.id, orderId), inArray(schema.orders.status, ["shipped", "refunded"])))
      .returning();
    if (!o) return false;
    if (restock) await releaseStock(tx, orderId, "return", `Retour commande ${o.number}`);
    await logEvent(tx, orderId, "returned", restock ? "Colis retourné, articles remis en stock" : "Colis retourné (articles non remis en stock)", adminId);
    return true;
  });
}

/** Annulation manuelle d'une commande non payée (ferme aussi le paiement Stripe) */
export async function cancelPending(orderId: number, adminId: number) {
  const done = await closePending(orderId, "Annulée par l'administration");
  if (done) await db.insert(schema.orderEvents).values({ orderId, type: "admin_cancel", message: "Annulation manuelle", adminId });
  return done;
}

/**
 * Remboursement complet ou partiel via Stripe.
 * - Effets (historique, e-mail, stock) appliqués une seule fois par remboursement Stripe.
 * - Stock : rendu automatiquement uniquement pour un remboursement TOTAL d'une commande non
 *   expédiée. Une commande expédiée revient en stock lors de son retour (bouton « retournée »).
 */
export async function refundOrder(orderId: number, adminId: number, amountCents: number) {
  const o = await db.query.orders.findFirst({ where: eq(schema.orders.id, orderId) });
  if (!o || !o.stripePaymentIntentId) throw new CheckoutError("Commande sans paiement Stripe.");
  if (o.livemode !== isLive()) throw new CheckoutError("Commande d'un autre environnement Stripe (test/production).");
  if (!["paid", "preparing", "shipped", "returned", "refunded"].includes(o.status)) throw new CheckoutError("Cette commande ne peut pas être remboursée.");
  const remaining = o.totalCents - o.refundedCents;
  if (amountCents <= 0 || amountCents > remaining) throw new CheckoutError(`Montant maximum remboursable : ${(remaining / 100).toFixed(2)} CHF.`);

  const refund = await getStripe().refunds.create(
    { payment_intent: o.stripePaymentIntentId, amount: amountCents, reason: "requested_by_customer", metadata: { order_id: String(o.id) } },
    // Clé d'idempotence : un double clic ne rembourse pas deux fois
    { idempotencyKey: `safeya-refund-${o.checkoutKey ?? o.id}-${o.refundedCents}-${amountCents}` },
  );
  if (refund.status === "failed" || refund.status === "canceled") throw new CheckoutError("Remboursement refusé par Stripe.");

  await db.transaction(async (tx) => {
    const fresh = await tx
      .insert(schema.refunds)
      .values({ id: refund.id, orderId: o.id, amountCents: refund.amount, adminId })
      .onConflictDoNothing()
      .returning({ id: schema.refunds.id });
    if (!fresh.length) return; // déjà appliqué

    // Total = somme des remboursements connus (jamais en baisse, même si le webhook est passé avant)
    const [u] = await tx
      .update(schema.orders)
      .set({
        refundedCents: sql`LEAST(${schema.orders.totalCents}, GREATEST(${schema.orders.refundedCents}, (SELECT COALESCE(SUM(amount_cents), 0) FROM refunds WHERE order_id = ${o.id})))`,
        updatedAt: new Date(),
      })
      .where(eq(schema.orders.id, o.id))
      .returning();
    const full = u.refundedCents >= u.totalCents;
    const notShipped = u.status === "paid" || u.status === "preparing";
    if (full && ["paid", "preparing", "shipped"].includes(u.status)) {
      await tx.update(schema.orders).set({ status: "refunded" }).where(eq(schema.orders.id, o.id));
    }
    const restocked = full && notShipped ? await releaseStock(tx, o.id, "return", `Commande ${o.number} remboursée avant expédition`) : false;
    await logEvent(
      tx,
      o.id,
      "refund",
      `${full ? "Remboursement total" : "Remboursement partiel"} : ${(refund.amount / 100).toFixed(2)} CHF${restocked ? " (articles remis en stock)" : ""}`,
      adminId,
    );
    if (o.email) await enqueueEmail(tx, { to: o.email, ...refundEmail(o, refund.amount), kind: "refund", orderId: o.id });
  });
}

export type { Order };
