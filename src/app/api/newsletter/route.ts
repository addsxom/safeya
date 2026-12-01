import { after, NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { hit } from "@/lib/admin/rate-limit";
import { clientInfo } from "@/lib/admin/session";
import { flushOutbox } from "@/lib/email";
import { requestSubscription } from "@/lib/newsletter";
import { clientKeyOf, safeErr, siteUrl } from "@/lib/request";
import { getLocale, staticDict } from "@/i18n/server";

export const dynamic = "force-dynamic";

const BodySchema = z.object({
  email: z.string().trim().toLowerCase().max(200).email(),
  source: z.enum(["accueil", "together", "pied-de-page"]).default("accueil"),
  clientToken: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/).optional(),
  /** Champ piège invisible : rempli uniquement par les robots */
  website: z.string().max(200).optional(),
});

export async function POST(req: NextRequest) {
  const locale = await getLocale();
  const E = staticDict(locale).errors;
  const expected = siteUrl(req.nextUrl.origin);
  if (req.headers.get("origin") !== expected) return NextResponse.json({ error: E.refused }, { status: 403 });

  let parsed;
  try {
    const raw = await req.text();
    if (raw.length > 2_000) return NextResponse.json({ error: E.invalid }, { status: 413 });
    parsed = BodySchema.safeParse(JSON.parse(raw));
  } catch {
    return NextResponse.json({ error: E.invalid }, { status: 400 });
  }
  if (!parsed.success) return NextResponse.json({ error: E.invalidEmail }, { status: 400 });

  const ok = NextResponse.json({ ok: true });
  if (parsed.data.website) return ok; // robot : réponse normale, rien n'est fait

  const { ip } = await clientInfo();
  const key = clientKeyOf(ip, parsed.data.clientToken);
  if (!hit(`newsletter:${key}`, 5, 60 * 60_000).ok || !hit("newsletter:global", 300, 60 * 60_000).ok) {
    return NextResponse.json({ error: E.newsletterTooMany }, { status: 429 });
  }

  try {
    await requestSubscription(parsed.data.email, parsed.data.source, expected, locale);
  } catch (e) {
    console.error("newsletter:", safeErr(e));
    return NextResponse.json({ error: E.newsletterDown }, { status: 500 });
  }
  after(() => flushOutbox().catch(() => {}));
  return ok;
}
