import "server-only";
import { and, asc, eq, inArray, isNull, lt, lte, or } from "drizzle-orm";
import { db, schema } from "./db";
import { formatCHF } from "./catalog";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Order = typeof schema.orders.$inferSelect;
type Item = typeof schema.orderItems.$inferSelect;

/* ---------- Mise en forme ---------- */

function esc(s: string | null | undefined) {
  return (s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

const chf = (cents: number) => formatCHF(cents / 100);

function layout(title: string, bodyHtml: string) {
  return `<!doctype html><html lang="fr"><body style="margin:0;background:#f8f3ec;font-family:Arial,Helvetica,sans-serif;color:#151316">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:16px;padding:32px">
<tr><td style="text-align:center;letter-spacing:6px;color:#9c7845;font-size:13px">SAFEYA</td></tr>
<tr><td><h1 style="font-family:Georgia,serif;font-style:italic;font-weight:normal;font-size:28px;margin:18px 0">${esc(title)}</h1>${bodyHtml}</td></tr>
<tr><td style="padding-top:24px;font-size:12px;color:#8a8486">Ta liberté n'a pas d'heure. — SAFEYA, Suisse<br>En cas d'urgence, appelez le 117, le 144 ou le 112.</td></tr>
</table></td></tr></table></body></html>`;
}

function itemsTable(items: Item[], order: Order) {
  const rows = items
    .map(
      (i) =>
        `<tr><td style="padding:6px 0">${esc(i.productName)} — ${esc(i.finishName)} × ${i.quantity}</td><td align="right">${chf(i.unitPriceCents * i.quantity)}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" style="font-size:14px;border-top:1px solid #eee;margin:16px 0">${rows}
<tr><td style="padding:6px 0;color:#666">Livraison</td><td align="right">${order.shippingCents === 0 ? "Offerte" : chf(order.shippingCents)}</td></tr>
${order.discountCents ? `<tr><td style="padding:6px 0;color:#666">Remise</td><td align="right">−${chf(order.discountCents)}</td></tr>` : ""}
<tr><td style="padding:10px 0;font-weight:bold;border-top:1px solid #eee">Total payé</td><td align="right" style="font-weight:bold;border-top:1px solid #eee">${chf(order.totalCents)}</td></tr></table>`;
}

function itemsText(items: Item[], order: Order) {
  return [
    ...items.map((i) => `- ${i.productName} — ${i.finishName} x ${i.quantity} : ${chf(i.unitPriceCents * i.quantity)}`),
    `Livraison : ${order.shippingCents === 0 ? "offerte" : chf(order.shippingCents)}`,
    `Total payé : ${chf(order.totalCents)}`,
  ].join("\n");
}

function addressText(order: Order) {
  const a = order.shippingAddress;
  if (!a) return "";
  return [a.name, a.line1, a.line2, `${a.postalCode} ${a.city}`, a.country].filter(Boolean).join("\n");
}

/* ---------- Messages ---------- */

export function confirmationEmail(order: Order, items: Item[]) {
  const subject = `Votre commande SAFEYA ${order.number} est confirmée`;
  const html = layout(
    "Merci pour votre commande",
    `<p>Bonjour ${esc(order.customerName ?? "")},</p>
<p>Nous avons bien reçu votre paiement. Votre commande <strong>${esc(order.number)}</strong> est en préparation ; vous recevrez un e-mail avec le numéro de suivi dès son expédition.</p>
${itemsTable(items, order)}
<p style="font-size:14px"><strong>Livraison à :</strong><br>${esc(addressText(order)).replace(/\n/g, "<br>")}</p>`,
  );
  const text = `Bonjour ${order.customerName ?? ""},\n\nNous avons bien reçu votre paiement. Votre commande ${order.number} est en préparation.\n\n${itemsText(items, order)}\n\nLivraison à :\n${addressText(order)}\n\nSAFEYA`;
  return { subject, html, text };
}

export function shippedEmail(order: Order) {
  const subject = `Votre commande SAFEYA ${order.number} est expédiée`;
  const html = layout(
    "Votre colis est en route",
    `<p>Bonjour ${esc(order.customerName ?? "")},</p>
<p>Votre commande <strong>${esc(order.number)}</strong> a été remise à ${esc(order.carrier ?? "notre transporteur")}.</p>
<p>Numéro de suivi : <strong>${esc(order.trackingNumber ?? "")}</strong></p>`,
  );
  const text = `Bonjour ${order.customerName ?? ""},\n\nVotre commande ${order.number} a été remise à ${order.carrier ?? "notre transporteur"}.\nNuméro de suivi : ${order.trackingNumber ?? ""}\n\nSAFEYA`;
  return { subject, html, text };
}

export function refundEmail(order: Order, amountCents: number) {
  const subject = `Remboursement de votre commande SAFEYA ${order.number}`;
  const html = layout(
    "Remboursement effectué",
    `<p>Bonjour ${esc(order.customerName ?? "")},</p>
<p>Nous avons remboursé <strong>${chf(amountCents)}</strong> sur votre commande <strong>${esc(order.number)}</strong>. Le montant apparaîtra sur votre moyen de paiement sous quelques jours ouvrables.</p>`,
  );
  const text = `Bonjour ${order.customerName ?? ""},\n\nNous avons remboursé ${chf(amountCents)} sur votre commande ${order.number}.\n\nSAFEYA`;
  return { subject, html, text };
}

export function notifyEmail(order: Order, items: Item[]) {
  const subject = `Nouvelle commande ${order.number} — ${chf(order.totalCents)}`;
  const text = `Nouvelle commande payée.\n\n${order.customerName ?? ""} <${order.email ?? ""}>\n\n${itemsText(items, order)}\n\nLivraison (${order.shippingMethod ?? ""}) :\n${addressText(order)}`;
  return { subject, text, html: layout(`Commande ${order.number}`, `<pre style="font-family:Arial;white-space:pre-wrap">${esc(text)}</pre>`) };
}

/** Relance d'un paiement abandonné : envoyée uniquement aux inscrits confirmés de la newsletter */
export function recoveryEmail(orderNumber: string, shopUrl: string, unsubscribeUrl: string | null) {
  const subject = "Votre sélection SAFEYA vous attend";
  const unsub = unsubscribeUrl ? ` <a href="${esc(unsubscribeUrl)}">Se désinscrire</a>` : "";
  const html = layout(
    "Votre sélection vous attend",
    `<p>Bonjour,</p><p>Vous n'avez pas terminé votre commande. Votre panier est conservé sur l'appareil utilisé.</p>
<p><a href="${esc(shopUrl)}" style="display:inline-block;background:#151316;color:#f8f3ec;padding:12px 22px;border-radius:999px;text-decoration:none">Retourner sur la boutique</a></p>
<p style="font-size:12px;color:#8a8486">Vous recevez ce rappel unique car vous êtes inscrit à la newsletter SAFEYA (réf. ${esc(orderNumber)}).${unsub}</p>`,
  );
  const text = `Bonjour,

Vous n'avez pas terminé votre commande. Votre panier est conservé sur l'appareil utilisé :
${shopUrl}

Rappel unique, envoyé car vous êtes inscrit à la newsletter SAFEYA.${unsubscribeUrl ? `
Désinscription : ${unsubscribeUrl}` : ""}`;
  return { subject, html, text };
}

/** Confirmation d'inscription à la newsletter (double opt-in) */
export function newsletterConfirmEmail(confirmUrl: string, unsubscribeUrl: string) {
  const subject = "Confirmez votre inscription à la newsletter SAFEYA";
  const html = layout(
    "Plus qu'un clic",
    `<p>Confirmez votre inscription pour recevoir les nouveautés SAFEYA (lancement, éditions limitées, actions SAFEYA Together). Pas plus d'un e-mail par mois.</p>
<p><a href="${esc(confirmUrl)}" style="display:inline-block;background:#151316;color:#f8f3ec;padding:12px 22px;border-radius:999px;text-decoration:none">Confirmer mon inscription</a></p>
<p style="font-size:12px;color:#8a8486">Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : vous ne serez pas inscrit. <a href="${esc(unsubscribeUrl)}">Ne plus recevoir d'e-mails</a></p>`,
  );
  const text = `Confirmez votre inscription à la newsletter SAFEYA :\n${confirmUrl}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.\nDésinscription : ${unsubscribeUrl}`;
  return { subject, html, text };
}

/** Alerte interne au propriétaire (anomalie de paiement, contestation…) */
export function alertEmail(subject: string, message: string) {
  return { subject: `[SAFEYA] ${subject}`, text: message, html: layout(subject, `<p>${esc(message)}</p>`) };
}

/* ---------- File d'envoi ---------- */

export async function enqueueEmail(
  tx: Tx,
  mail: { to: string; subject: string; text: string; html: string; kind: string; orderId?: number },
) {
  await tx.insert(schema.emailOutbox).values({ ...mail, status: "pending" });
}

/**
 * Envoie les e-mails en attente. Sans RESEND_API_KEY (cas local), rien ne part :
 * les e-mails sont seulement marqués « enregistrés » et visibles dans l'admin.
 */
const MAX_ATTEMPTS = 6;

export async function flushOutbox(limit = 20) {
  const now = new Date();
  // En attente, ou en échec à réessayer (délai croissant, 6 tentatives au maximum)
  const pending = await db
    .select()
    .from(schema.emailOutbox)
    .where(
      or(
        eq(schema.emailOutbox.status, "pending"),
        and(
          eq(schema.emailOutbox.status, "failed"),
          lt(schema.emailOutbox.attempts, MAX_ATTEMPTS),
          or(isNull(schema.emailOutbox.nextAttemptAt), lte(schema.emailOutbox.nextAttemptAt, now)),
        ),
      ),
    )
    .orderBy(asc(schema.emailOutbox.id))
    .limit(limit);
  if (!pending.length) return;

  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    await db
      .update(schema.emailOutbox)
      .set({ status: "logged" })
      .where(and(inArray(schema.emailOutbox.id, pending.map((p) => p.id)), eq(schema.emailOutbox.status, "pending")));
    return;
  }

  for (const mail of pending) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": `safeya-mail-${mail.id}` },
        body: JSON.stringify({ from, to: [mail.to], subject: mail.subject, html: mail.html, text: mail.text }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await db
        .update(schema.emailOutbox)
        .set({ status: "sent", sentAt: new Date(), error: null, attempts: mail.attempts + 1 })
        .where(eq(schema.emailOutbox.id, mail.id));
    } catch (e) {
      const attempts = mail.attempts + 1;
      await db
        .update(schema.emailOutbox)
        .set({
          status: "failed",
          attempts,
          // Nouvel essai dans 2, 4, 8, 16… minutes
          nextAttemptAt: new Date(Date.now() + 2 ** attempts * 60_000),
          error: String((e as Error).message).slice(0, 300),
        })
        .where(eq(schema.emailOutbox.id, mail.id));
    }
  }
}
