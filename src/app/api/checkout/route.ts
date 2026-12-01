import { after, NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { hit } from "@/lib/admin/rate-limit";
import { clientInfo } from "@/lib/admin/session";
import { flushOutbox } from "@/lib/email";
import { AttributionSchema, CartSchema, CheckoutError, createCheckout, sweepStaleOrders } from "@/lib/orders";
import { normalizeCode } from "@/lib/promo";
import { assertProductionConfig, clientKeyOf, safeErr, siteUrl } from "@/lib/request";
import { StripeNotConfigured } from "@/lib/stripe";
import { fmt } from "@/i18n/config";
import { getLocale, staticDict } from "@/i18n/server";

export const dynamic = "force-dynamic";

const BodySchema = z.object({
  lines: CartSchema,
  attribution: AttributionSchema,
  /** Jeton aléatoire du navigateur (limite des paiements simultanés quand l'IP est inconnue) */
  clientToken: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/).optional(),
  promoCode: z.string().max(40).optional(),
});

/** Adresse publique du site : SITE_URL obligatoire en production (jamais déduite de l'en-tête Host) */
function siteOrigin(req: NextRequest) {
  return siteUrl(req.nextUrl.origin);
}

export async function POST(req: NextRequest) {
  assertProductionConfig();
  const locale = await getLocale();
  const E = staticDict(locale).errors;
  // Uniquement depuis le site lui-même
  const origin = req.headers.get("origin");
  if (!origin || origin !== siteOrigin(req)) {
    return NextResponse.json({ error: E.refused }, { status: 403 });
  }

  const raw = await req.text();
  if (raw.length > 10_000) return NextResponse.json({ error: E.tooBig }, { status: 413 });
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: E.invalid }, { status: 400 });
  }
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: E.invalidCart }, { status: 400 });

  const { ip } = await clientInfo();
  const clientKey = clientKeyOf(ip, parsed.data.clientToken);
  const byClient = hit(`checkout:${clientKey}`, 10, 10 * 60_000);
  const global = hit("checkout:global", 300, 10 * 60_000);
  if (!byClient.ok || !global.ok) return NextResponse.json({ error: E.tooMany }, { status: 429 });

  // Vérification des paiements abandonnés et envoi des e-mails : après la réponse, sans ralentir le client
  after(async () => {
    await sweepStaleOrders(5).catch(() => {});
    await flushOutbox().catch(() => {});
  });

  try {
    const promoCode = parsed.data.promoCode ? normalizeCode(parsed.data.promoCode) : null;
    if (parsed.data.promoCode && !promoCode) return NextResponse.json({ error: E.promoInvalid }, { status: 409 });
    const { url } = await createCheckout({
      lines: parsed.data.lines,
      attribution: parsed.data.attribution,
      origin: siteOrigin(req),
      clientKey,
      promoCode,
      locale,
    });
    return NextResponse.json({ url });
  } catch (e) {
    if (e instanceof CheckoutError) return NextResponse.json({ error: e.code ? fmt(E[e.code], e.vars) : E.generic }, { status: 409 });
    if (e instanceof StripeNotConfigured) return NextResponse.json({ error: E.notEnabled }, { status: 503 });
    console.error("checkout:", safeErr(e));
    return NextResponse.json({ error: E.generic }, { status: 502 });
  }
}
