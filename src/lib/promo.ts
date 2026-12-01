import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "./db";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Promo = typeof schema.promoCodes.$inferSelect;

/** Montant minimum restant à payer sur les articles après remise (exigence Stripe) */
const MIN_PAYABLE_CENTS = 100;

export function normalizeCode(raw: unknown) {
  if (typeof raw !== "string") return null;
  const code = raw.trim().toUpperCase().replace(/\s+/g, "");
  return /^[A-Z0-9-]{3,30}$/.test(code) ? code : null;
}

export function discountFor(promo: Pick<Promo, "kind" | "value">, subtotalCents: number) {
  const raw = promo.kind === "percent" ? Math.round((subtotalCents * promo.value) / 100) : promo.value;
  return Math.max(0, Math.min(raw, subtotalCents - MIN_PAYABLE_CENTS));
}

export function describePromo(promo: Pick<Promo, "kind" | "value">) {
  return promo.kind === "percent" ? `−${promo.value} %` : `−${(promo.value / 100).toFixed(2)} CHF`;
}

/**
 * Vérifie un code pour un sous-total donné. Ne réserve rien.
 * Message volontairement générique : ne révèle pas si un code existe mais a expiré.
 */
export async function checkPromo(executor: Tx | typeof db, code: string, subtotalCents: number) {
  const now = new Date();
  const [row] = await executor
    .select({ p: schema.promoCodes, inf: schema.influencers })
    .from(schema.promoCodes)
    .leftJoin(schema.influencers, eq(schema.promoCodes.influencerId, schema.influencers.id))
    .where(eq(schema.promoCodes.code, code))
    .limit(1);
  const p = row?.p;
  const invalid = { ok: false as const, code: "promoInvalid" as const, vars: {} as Record<string, string | number> };
  if (!p || !p.active) return invalid;
  if (row.inf && !row.inf.active) return invalid;
  if (p.startsAt && p.startsAt > now) return invalid;
  if (p.endsAt && p.endsAt < now) return invalid;
  if (p.maxUses !== null && p.uses >= p.maxUses) return invalid;
  if (subtotalCents < p.minSubtotalCents) {
    return { ok: false as const, code: "promoMin" as const, vars: { amount: `${(p.minSubtotalCents / 100).toFixed(2)} CHF` } as Record<string, string | number> };
  }
  const discountCents = discountFor(p, subtotalCents);
  if (discountCents <= 0) return invalid;
  return { ok: true as const, promo: p, discountCents };
}

/** Réserve une utilisation (atomique : jamais au-delà de max_uses) */
export async function reservePromoUse(tx: Tx, promoId: number) {
  const done = await tx
    .update(schema.promoCodes)
    .set({ uses: sql`${schema.promoCodes.uses} + 1` })
    .where(
      and(
        eq(schema.promoCodes.id, promoId),
        sql`(${schema.promoCodes.maxUses} IS NULL OR ${schema.promoCodes.uses} < ${schema.promoCodes.maxUses})`,
      ),
    )
    .returning({ id: schema.promoCodes.id });
  return done.length > 0;
}

/** Rend une utilisation (paiement abandonné) */
export async function releasePromoUse(tx: Tx, promoId: number) {
  await tx
    .update(schema.promoCodes)
    .set({ uses: sql`GREATEST(0, ${schema.promoCodes.uses} - 1)` })
    .where(eq(schema.promoCodes.id, promoId));
}
