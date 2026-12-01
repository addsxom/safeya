import { NextResponse, type NextRequest } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { hit } from "@/lib/admin/rate-limit";
import { clientInfo } from "@/lib/admin/session";
import { db, schema } from "@/lib/db";
import { CartSchema } from "@/lib/orders";
import { checkPromo, describePromo, normalizeCode } from "@/lib/promo";
import { clientKeyOf, siteUrl } from "@/lib/request";
import { fmt } from "@/i18n/config";
import { getLocale, staticDict } from "@/i18n/server";

export const dynamic = "force-dynamic";

const BodySchema = z.object({ code: z.string().max(40), lines: CartSchema, clientToken: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/).optional() });

/**
 * Aperçu d'un code promo pour le panier (rien n'est réservé ici : la vérification
 * définitive a lieu au paiement). Limité pour empêcher de deviner des codes.
 */
export async function POST(req: NextRequest) {
  const E = staticDict(await getLocale()).errors;
  const origin = req.headers.get("origin");
  const expected = siteUrl(req.nextUrl.origin);
  if (origin !== expected) return NextResponse.json({ error: E.refused }, { status: 403 });

  const raw = await req.text();
  if (raw.length > 10_000) return NextResponse.json({ error: E.invalid }, { status: 413 });
  let parsed;
  try {
    parsed = BodySchema.safeParse(JSON.parse(raw));
  } catch {
    return NextResponse.json({ error: E.invalid }, { status: 400 });
  }
  if (!parsed.success) return NextResponse.json({ error: E.invalid }, { status: 400 });

  const { ip } = await clientInfo();
  const key = clientKeyOf(ip, parsed.data.clientToken);
  if (!hit(`promo:${key}`, 8, 15 * 60_000).ok || !hit("promo:global", 200, 15 * 60_000).ok) {
    return NextResponse.json({ error: E.promoTooMany }, { status: 429 });
  }

  const code = normalizeCode(parsed.data.code);
  if (!code) return NextResponse.json({ error: E.promoInvalid }, { status: 404 });

  // Sous-total recalculé à partir des prix en base
  const productIds = [...new Set(parsed.data.lines.map((l) => l.productId))];
  const prices = await db
    .select({ id: schema.products.id, price: schema.products.priceCents })
    .from(schema.products)
    .where(and(inArray(schema.products.id, productIds), eq(schema.products.active, true)));
  const subtotal = parsed.data.lines.reduce((n, l) => n + (prices.find((p) => p.id === l.productId)?.price ?? 0) * l.qty, 0);

  const check = await checkPromo(db, code, subtotal);
  if (!check.ok) return NextResponse.json({ error: fmt(E[check.code], check.vars) }, { status: 404 });
  return NextResponse.json({ code, label: describePromo(check.promo), discountCents: check.discountCents });
}
