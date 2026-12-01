import "server-only";
import { and, eq, gt, sql } from "drizzle-orm";
import { db, schema } from "./db";
import { enqueueEmail, newsletterConfirmEmail } from "./email";
import { decryptSecret, encryptSecret, newToken, sha256 } from "./security";

/** Validité du lien de confirmation */
const CONFIRM_DAYS = 7;
/** Plafond d'e-mails de confirmation par adresse sur 30 jours (anti-bombardement d'un tiers) */
const MAX_CONFIRM_SENDS = 3;
/** Pas de nouvel e-mail à une adresse désinscrite récemment */
const UNSUB_COOLDOWN_DAYS = 30;
/** Plafond global d'e-mails de confirmation par heure (en base : valable pour tous les processus) */
const GLOBAL_HOURLY_CAP = 200;

const DAY = 86_400_000;

/** Lien de désinscription personnel d'un inscrit (pour la relance et les futurs envois) */
export function unsubscribeUrlFor(sub: { unsubTokenEnc: string | null }, site: string) {
  if (!sub.unsubTokenEnc) return null;
  return `${site}/newsletter/desinscription?t=${decryptSecret(sub.unsubTokenEnc)}`;
}

/**
 * Demande d'inscription. Réponse identique quelle que soit la situation de l'adresse :
 * on ne révèle jamais qui est inscrit. Plusieurs garde-fous limitent les e-mails envoyés.
 */
export async function requestSubscription(email: string, source: string, site: string, locale = "fr") {
  const [recent] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.emailOutbox)
    .where(and(eq(schema.emailOutbox.kind, "newsletter_confirm"), gt(schema.emailOutbox.createdAt, new Date(Date.now() - 3_600_000))));
  if (recent.n >= GLOBAL_HOURLY_CAP) return;

  const confirmToken = newToken();
  const confirmUrl = `${site}/newsletter/confirmer?t=${confirmToken}`;

  await db.transaction(async (tx) => {
    const existing = await tx.query.newsletterSubscribers.findFirst({ where: eq(schema.newsletterSubscribers.email, email) });
    if (existing?.status === "confirmed") return; // déjà inscrit : aucun e-mail
    if (existing?.status === "unsubscribed" && existing.unsubscribedAt && Date.now() - existing.unsubscribedAt.getTime() < UNSUB_COOLDOWN_DAYS * DAY) {
      return; // désinscrit récemment : on respecte son choix
    }

    // Au moins 10 minutes entre deux e-mails de confirmation pour une même adresse
    if (existing?.status === "pending" && Date.now() - existing.createdAt.getTime() < 10 * 60_000) return;
    // Plafond par adresse : 3 e-mails de confirmation par fenêtre de 30 jours
    const windowOpen = existing?.confirmWindowStart && Date.now() - existing.confirmWindowStart.getTime() < 30 * DAY;
    if (existing && windowOpen && existing.confirmSends >= MAX_CONFIRM_SENDS) return;

    // Jeton de désinscription : conservé s'il existe, sinon créé (distinct du jeton de confirmation)
    let unsubToken = existing?.unsubTokenEnc ? decryptSecret(existing.unsubTokenEnc) : null;
    const unsubFields = unsubToken ? {} : (() => {
      unsubToken = newToken();
      return { unsubTokenHash: sha256(unsubToken), unsubTokenEnc: encryptSecret(unsubToken) };
    })();
    const unsubscribeUrl = `${site}/newsletter/desinscription?t=${unsubToken}`;

    if (existing) {
      await tx
        .update(schema.newsletterSubscribers)
        .set({
          status: "pending",
          tokenHash: sha256(confirmToken),
          source,
          createdAt: new Date(),
          unsubscribedAt: null,
          confirmSends: windowOpen ? existing.confirmSends + 1 : 1,
          confirmWindowStart: windowOpen ? existing.confirmWindowStart : new Date(),
          ...unsubFields,
        })
        .where(eq(schema.newsletterSubscribers.id, existing.id));
    } else {
      await tx.insert(schema.newsletterSubscribers).values({
        email,
        tokenHash: sha256(confirmToken),
        source,
        status: "pending",
        confirmSends: 1,
        confirmWindowStart: new Date(),
        ...unsubFields,
      });
    }
    await enqueueEmail(tx, { to: email, ...newsletterConfirmEmail(locale, confirmUrl, unsubscribeUrl), kind: "newsletter_confirm" });
  });
}

/**
 * Confirmation : uniquement une demande EN ATTENTE et de moins de 7 jours.
 * La date de confirmation (preuve du consentement) n'est jamais réécrite.
 */
export async function confirmSubscription(token: string) {
  const [row] = await db
    .update(schema.newsletterSubscribers)
    .set({ status: "confirmed", confirmedAt: new Date() })
    .where(
      and(
        eq(schema.newsletterSubscribers.tokenHash, sha256(token)),
        eq(schema.newsletterSubscribers.status, "pending"),
        gt(schema.newsletterSubscribers.createdAt, new Date(Date.now() - CONFIRM_DAYS * DAY)),
      ),
    )
    .returning({ id: schema.newsletterSubscribers.id });
  return !!row;
}

/** Désinscription par le jeton DÉDIÉ (le jeton de confirmation ne permet pas de se désinscrire, et inversement) */
export async function unsubscribe(token: string) {
  const [row] = await db
    .update(schema.newsletterSubscribers)
    .set({ status: "unsubscribed", unsubscribedAt: new Date() })
    .where(eq(schema.newsletterSubscribers.unsubTokenHash, sha256(token)))
    .returning({ id: schema.newsletterSubscribers.id });
  return !!row;
}
