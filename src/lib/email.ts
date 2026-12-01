import "server-only";
import { and, asc, eq, inArray, isNull, lt, lte, or, sql } from "drizzle-orm";
import { db, schema } from "./db";
import { formatCHF } from "./catalog";
import { fmt } from "@/i18n/config";
import type { Dict } from "@/i18n/dictionaries/fr";
import { staticDict } from "@/i18n/server";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Order = typeof schema.orders.$inferSelect;
type Item = typeof schema.orderItems.$inferSelect;

/* ---------- Mise en forme ---------- */

function esc(s: string | null | undefined) {
  return (s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

const chf = (cents: number) => formatCHF(cents / 100);

const BUTTON = "display:inline-block;background:#151316;color:#f8f3ec;padding:12px 22px;border-radius:999px;text-decoration:none";

/** Gabarit commun, dans la langue du destinataire */
function layout(t: Dict, lang: string, title: string, bodyHtml: string) {
  return `<!doctype html><html lang="${esc(lang)}"><body style="margin:0;background:#f8f3ec;font-family:Arial,Helvetica,sans-serif;color:#151316">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:16px;padding:32px">
<tr><td style="text-align:center;letter-spacing:6px;color:#9c7845;font-size:13px">SAFEYA</td></tr>
<tr><td><h1 style="font-family:Georgia,serif;font-style:italic;font-weight:normal;font-size:28px;margin:18px 0">${esc(title)}</h1>${bodyHtml}</td></tr>
<tr><td style="padding-top:24px;font-size:12px;color:#8a8486">${esc(t.email.footer)}<br>${esc(t.email.emergency)}</td></tr>
</table></td></tr></table></body></html>`;
}

function hello(t: Dict, name: string | null | undefined) {
  return name ? fmt(t.email.hello, { name }) : t.email.helloAnon;
}

function itemsTable(t: Dict, items: Item[], order: Order) {
  const rows = items
    .map(
      (i) =>
        `<tr><td style="padding:6px 0">${esc(i.productName)} — ${esc(i.finishName)} × ${i.quantity}</td><td align="right">${chf(i.unitPriceCents * i.quantity)}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" style="font-size:14px;border-top:1px solid #eee;margin:16px 0">${rows}
<tr><td style="padding:6px 0;color:#666">${esc(t.email.shipping)}</td><td align="right">${order.shippingCents === 0 ? esc(t.email.free) : chf(order.shippingCents)}</td></tr>
${order.discountCents ? `<tr><td style="padding:6px 0;color:#666">${esc(t.email.discount)}</td><td align="right">−${chf(order.discountCents)}</td></tr>` : ""}
<tr><td style="padding:10px 0;font-weight:bold;border-top:1px solid #eee">${esc(t.email.totalPaid)}</td><td align="right" style="font-weight:bold;border-top:1px solid #eee">${chf(order.totalCents)}</td></tr></table>`;
}

function itemsText(t: Dict, items: Item[], order: Order) {
  return [
    ...items.map((i) => `- ${i.productName} — ${i.finishName} x ${i.quantity} : ${chf(i.unitPriceCents * i.quantity)}`),
    `${t.email.shipping} : ${order.shippingCents === 0 ? t.email.free : chf(order.shippingCents)}`,
    ...(order.discountCents ? [`${t.email.discount} : −${chf(order.discountCents)}`] : []),
    `${t.email.totalPaid} : ${chf(order.totalCents)}`,
  ].join("\n");
}

function addressText(order: Order) {
  const a = order.shippingAddress;
  if (!a) return "";
  return [a.name, a.line1, a.line2, `${a.postalCode} ${a.city}`, a.country].filter(Boolean).join("\n");
}

/* ---------- Messages aux clients (dans leur langue) ---------- */

export function confirmationEmail(order: Order, items: Item[]) {
  const t = staticDict(order.locale);
  const E = t.email.confirmation;
  const subject = fmt(E.subject, { number: order.number });
  const html = layout(
    t,
    order.locale,
    E.title,
    `<p>${esc(hello(t, order.customerName))}</p>
<p>${esc(fmt(E.body, { number: order.number }))}</p>
${itemsTable(t, items, order)}
<p style="font-size:14px"><strong>${esc(t.email.shipTo)}</strong><br>${esc(addressText(order)).replace(/\n/g, "<br>")}</p>`,
  );
  const text = `${hello(t, order.customerName)}\n\n${fmt(E.body, { number: order.number })}\n\n${itemsText(t, items, order)}\n\n${t.email.shipTo}\n${addressText(order)}\n\nSAFEYA`;
  return { subject, html, text };
}

export function shippedEmail(order: Order) {
  const t = staticDict(order.locale);
  const E = t.email.shipped;
  const carrier = order.carrier ?? E.carrierFallback;
  const body = fmt(E.body, { number: order.number, carrier });
  const tracking = fmt(E.tracking, { tracking: order.trackingNumber ?? "" });
  const html = layout(t, order.locale, E.title, `<p>${esc(hello(t, order.customerName))}</p><p>${esc(body)}</p><p><strong>${esc(tracking)}</strong></p>`);
  const text = `${hello(t, order.customerName)}\n\n${body}\n${tracking}\n\nSAFEYA`;
  return { subject: fmt(E.subject, { number: order.number }), html, text };
}

export function refundEmail(order: Order, amountCents: number) {
  const t = staticDict(order.locale);
  const E = t.email.refund;
  const body = fmt(E.body, { amount: chf(amountCents), number: order.number });
  const html = layout(t, order.locale, E.title, `<p>${esc(hello(t, order.customerName))}</p><p>${esc(body)}</p>`);
  return { subject: fmt(E.subject, { number: order.number }), html, text: `${hello(t, order.customerName)}\n\n${body}\n\nSAFEYA` };
}

/** Relance d'un paiement abandonné : envoyée uniquement aux inscrits confirmés de la newsletter */
export function recoveryEmail(locale: string, orderNumber: string, shopUrl: string, unsubscribeUrl: string | null) {
  const t = staticDict(locale);
  const E = t.email.recovery;
  const why = fmt(E.why, { number: orderNumber });
  const unsub = unsubscribeUrl ? ` <a href="${esc(unsubscribeUrl)}">${esc(E.unsubscribe)}</a>` : "";
  const html = layout(
    t,
    locale,
    E.title,
    `<p>${esc(t.email.helloAnon)}</p><p>${esc(E.body)}</p>
<p><a href="${esc(shopUrl)}" style="${BUTTON}">${esc(E.cta)}</a></p>
<p style="font-size:12px;color:#8a8486">${esc(why)}${unsub}</p>`,
  );
  const text = `${t.email.helloAnon}\n\n${E.body}\n${shopUrl}\n\n${why}${unsubscribeUrl ? `\n${E.unsubscribe} : ${unsubscribeUrl}` : ""}`;
  return { subject: E.subject, html, text };
}

/** Confirmation d'inscription à la newsletter (double opt-in) */
export function newsletterConfirmEmail(locale: string, confirmUrl: string, unsubscribeUrl: string) {
  const t = staticDict(locale);
  const E = t.email.newsletterConfirm;
  const html = layout(
    t,
    locale,
    E.title,
    `<p>${esc(E.body)}</p>
<p><a href="${esc(confirmUrl)}" style="${BUTTON}">${esc(E.cta)}</a></p>
<p style="font-size:12px;color:#8a8486">${esc(E.ignore)} <a href="${esc(unsubscribeUrl)}">${esc(E.unsubscribe)}</a></p>`,
  );
  const text = `${E.body}\n${confirmUrl}\n\n${E.ignore}\n${E.unsubscribe} : ${unsubscribeUrl}`;
  return { subject: E.subject, html, text };
}

/** Invitation à laisser un avis (une seule fois, quelques jours après l'expédition) */
export function reviewInviteEmail(order: Order, reviewUrl: string) {
  const t = staticDict(order.locale);
  const E = t.email.reviewInvite;
  const body = fmt(E.body, { number: order.number });
  const html = layout(
    t,
    order.locale,
    E.title,
    `<p>${esc(hello(t, order.customerName))}</p><p>${esc(body)}</p>
<p><a href="${esc(reviewUrl)}" style="${BUTTON}">${esc(E.cta)}</a></p>
<p style="font-size:12px;color:#8a8486">${esc(E.note)}</p>`,
  );
  const text = `${hello(t, order.customerName)}\n\n${body}\n${reviewUrl}\n\n${E.note}`;
  return { subject: fmt(E.subject, { number: order.number }), html, text };
}

/* ---------- Messages internes (en français) ---------- */

export function notifyEmail(order: Order, items: Item[]) {
  const t = staticDict("fr");
  const subject = `Nouvelle commande ${order.number} — ${chf(order.totalCents)}`;
  const text = `Nouvelle commande payée (langue du client : ${order.locale}).\n\n${order.customerName ?? ""} <${order.email ?? ""}>\n\n${itemsText(t, items, order)}\n\nLivraison (${order.shippingMethod ?? ""}) :\n${addressText(order)}`;
  return { subject, text, html: layout(t, "fr", `Commande ${order.number}`, `<pre style="font-family:Arial;white-space:pre-wrap">${esc(text)}</pre>`) };
}

/** Alerte interne au propriétaire (anomalie de paiement, contestation…) */
export function alertEmail(subject: string, message: string) {
  return { subject: `[SAFEYA] ${subject}`, text: message, html: layout(staticDict("fr"), "fr", subject, `<p>${esc(message)}</p>`) };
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

/**
 * Les liens personnels (avis, confirmation, désinscription) ne restent pas lisibles dans
 * la base ni dans l'admin une fois l'e-mail parti : le jeton est remplacé par « masqué ».
 */
const TOKEN_IN_URL = "([?&]t=)[A-Za-z0-9_-]{43}";
const redacted = () => ({
  text: sql`regexp_replace(${schema.emailOutbox.text}, ${TOKEN_IN_URL}, ${"\\1masqué"}, 'g')`,
  html: sql`regexp_replace(${schema.emailOutbox.html}, ${TOKEN_IN_URL}, ${"\\1masqué"}, 'g')`,
});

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
      .set({ status: "logged", ...redacted() })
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
        .set({ status: "sent", sentAt: new Date(), error: null, attempts: mail.attempts + 1, ...redacted() })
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
          // Dernier essai échoué : le lien personnel n'a plus de raison de rester lisible
          ...(attempts >= MAX_ATTEMPTS ? redacted() : {}),
        })
        .where(eq(schema.emailOutbox.id, mail.id));
    }
  }
}
