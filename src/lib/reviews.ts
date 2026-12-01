import "server-only";
import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, lte, sql } from "drizzle-orm";
import { db, schema } from "./db";
import { enqueueEmail, reviewInviteEmail } from "./email";
import { newToken, sha256 } from "./security";

export type PublicReview = {
  id: number;
  productId: string;
  rating: number;
  title: string | null;
  body: string;
  authorName: string;
  reply: string | null;
  publishedAt: Date | null;
};

/** Avis publiés (achats vérifiés et modérés uniquement), d'un produit ou de tous */
export async function publishedReviews(productId?: string, limit = 20): Promise<PublicReview[]> {
  return db
    .select({
      id: schema.reviews.id,
      productId: schema.reviews.productId,
      rating: schema.reviews.rating,
      title: schema.reviews.title,
      body: schema.reviews.body,
      authorName: schema.reviews.authorName,
      reply: schema.reviews.reply,
      publishedAt: schema.reviews.publishedAt,
    })
    .from(schema.reviews)
    .where(and(eq(schema.reviews.status, "published"), productId ? eq(schema.reviews.productId, productId) : undefined))
    .orderBy(desc(schema.reviews.publishedAt))
    .limit(limit);
}

export async function reviewSummary(productId?: string) {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int`, avg: sql<number | null>`avg(${schema.reviews.rating})::float` })
    .from(schema.reviews)
    .where(and(eq(schema.reviews.status, "published"), productId ? eq(schema.reviews.productId, productId) : undefined));
  return { count: row?.n ?? 0, average: row?.avg ? Math.round(row.avg * 10) / 10 : null };
}

/* =========================================================
   Invitations et dépôt d'avis (achats vérifiés)
   ========================================================= */

/** Délai entre l'expédition et l'invitation, et durée de validité du lien */
export const REVIEW_INVITE_DELAY_DAYS = 7;
export const REVIEW_LINK_DAYS = 90;
const REVIEWABLE = ["shipped"] as const;

/**
 * Envoie les invitations arrivées à échéance : un seul e-mail par commande,
 * avec un jeton dont seule l'empreinte est conservée.
 */
export async function sendDueReviewInvites(limit = 20) {
  const site = process.env.SITE_URL?.replace(/\/+$/, "");
  if (!site) return 0;
  const due = await db
    .select({ id: schema.orders.id })
    .from(schema.orders)
    .where(
      and(
        lte(schema.orders.reviewInviteAt, new Date()),
        isNull(schema.orders.reviewInvitedAt),
        isNotNull(schema.orders.email),
        eq(schema.orders.status, "shipped"),
        // En production : pas d'invitation pour les commandes passées avec les clés de test
        process.env.NODE_ENV === "production" ? eq(schema.orders.livemode, true) : undefined,
      ),
    )
    .orderBy(asc(schema.orders.reviewInviteAt))
    .limit(limit);
  let sent = 0;
  for (const { id } of due) {
    const token = newToken();
    const done = await db.transaction(async (tx) => {
      const [o] = await tx
        .update(schema.orders)
        .set({ reviewInvitedAt: new Date(), reviewTokenHash: sha256(token) })
        .where(and(eq(schema.orders.id, id), isNull(schema.orders.reviewInvitedAt), eq(schema.orders.status, "shipped")))
        .returning();
      if (!o?.email) return false;
      await enqueueEmail(tx, { to: o.email, ...reviewInviteEmail(o, `${site}/avis?t=${token}`), kind: "review_invite", orderId: o.id });
      return true;
    });
    if (done) sent++;
  }
  return sent;
}

export type ReviewableItem = { productId: string; productName: string; finishName: string; reviewed: boolean };

/** Commande correspondant à un lien d'avis encore valide, avec les produits à noter */
export async function findReviewOrder(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const order = await db.query.orders.findFirst({
    where: and(
      eq(schema.orders.reviewTokenHash, sha256(token)),
      inArray(schema.orders.status, [...REVIEWABLE]),
      gt(schema.orders.reviewInvitedAt, new Date(Date.now() - REVIEW_LINK_DAYS * 86_400_000)),
    ),
  });
  if (!order) return null;
  const [items, done] = await Promise.all([
    db
      .select({ productId: schema.orderItems.productId, productName: schema.orderItems.productName, finishName: schema.orderItems.finishName })
      .from(schema.orderItems)
      .where(eq(schema.orderItems.orderId, order.id)),
    db.select({ productId: schema.reviews.productId }).from(schema.reviews).where(eq(schema.reviews.orderId, order.id)),
  ]);
  const reviewed = new Set(done.map((d) => d.productId));
  const seen = new Set<string>();
  const list: ReviewableItem[] = [];
  for (const it of items) {
    if (seen.has(it.productId)) continue;
    seen.add(it.productId);
    list.push({ ...it, reviewed: reviewed.has(it.productId) });
  }
  return { order, items: list };
}

export type ReviewInput = { productId: string; rating: number; title: string | null; body: string };

/** Enregistre les avis (en attente de modération) ; un seul avis par produit et par commande */
export async function submitReviews(token: string, authorName: string, entries: ReviewInput[]) {
  const found = await findReviewOrder(token);
  if (!found) return { ok: false as const };
  const allowed = new Set(found.items.filter((i) => !i.reviewed).map((i) => i.productId));
  const rows = entries.filter((e) => allowed.has(e.productId));
  if (rows.length === 0) return { ok: true as const, count: 0 };
  const inserted = await db
    .insert(schema.reviews)
    .values(rows.map((r) => ({ ...r, orderId: found.order.id, authorName, locale: found.order.locale })))
    .onConflictDoNothing()
    .returning({ id: schema.reviews.id });
  return { ok: true as const, count: inserted.length };
}
