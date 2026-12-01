import { NextResponse, type NextRequest } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { hit } from "@/lib/admin/rate-limit";
import { db, schema } from "@/lib/db";
import { siteUrl } from "@/lib/request";

export const dynamic = "force-dynamic";

/**
 * QR codes de campagne : /q/<slug> compte le scan puis redirige vers une page
 * INTERNE du site avec les paramètres utm (aucune redirection vers un autre site).
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const origin = siteUrl(req.nextUrl.origin);
  const home = new URL("/", origin);
  if (!/^[a-z0-9-]{2,40}$/.test(slug)) return NextResponse.redirect(home);

  const c = await db.query.campaigns.findFirst({ where: and(eq(schema.campaigns.slug, slug), eq(schema.campaigns.active, true)) });
  if (!c) return NextResponse.redirect(home);

  // Comptage limité (un rechargement en boucle ne gonfle pas les chiffres)
  const ua = (req.headers.get("user-agent") ?? "").slice(0, 80);
  // Statistique indicative : dédoublonnage approximatif + plafond global d'écritures en base
  if (hit(`qr:${slug}:${ua}:${req.headers.get("x-forwarded-for") ?? ""}`, 1, 30 * 60_000).ok && hit("qr:global", 3000, 30 * 60_000).ok) {
    await db.update(schema.campaigns).set({ scans: sql`${schema.campaigns.scans} + 1` }).where(eq(schema.campaigns.id, c.id));
  }

  const target = c.target.startsWith("/") && !c.target.startsWith("//") ? c.target : "/";
  const url = new URL(target, origin);
  url.searchParams.set("utm_source", c.source);
  url.searchParams.set("utm_medium", c.medium);
  url.searchParams.set("utm_campaign", c.campaign);
  return NextResponse.redirect(url, 302);
}
