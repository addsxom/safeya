"use server";

import { eq, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { audit, requireAdmin } from "@/lib/admin/session";
import { normalizeCode } from "@/lib/promo";
import { FLASH_COOKIE } from "./Flash";

async function done(path: string, error?: string): Promise<never> {
  if (error) {
    (await cookies()).set(FLASH_COOKIE, encodeURIComponent(error), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/admin",
      maxAge: 30,
    });
  }
  redirect(`${path}?${error ? "erreur=1" : "ok=1"}`);
}

/**
 * Date saisie dans l'admin (« AAAA-MM-JJTHH:MM ») interprétée à l'heure de Zurich,
 * quel que soit le fuseau du serveur (heure d'été comprise).
 */
function zurichToDate(v: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(v);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number);
  const asUtc = Date.UTC(y, mo - 1, d, h, mi);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Zurich",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(asUtc));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const zurichAsUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  return new Date(asUtc - (zurichAsUtc - asUtc));
}

const optDate = z
  .string()
  .trim()
  .refine((v) => v === "" || zurichToDate(v) !== null, "Date invalide")
  .transform((v) => (v === "" ? null : zurichToDate(v)));

const optInt = (max: number) =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) <= max), "Nombre invalide")
    .transform((v) => (v === "" ? null : Number(v)));

/* ---------- Influenceurs ---------- */

const InfluencerSchema = z.object({
  name: z.string().trim().min(2, "Nom requis").max(80),
  handle: z.string().trim().max(60),
  network: z.string().trim().max(30),
  commissionPercent: z.coerce.number().int().min(0, "Commission : 0 à 50 %").max(50, "Commission : 0 à 50 %"),
});

export async function createInfluencer(formData: FormData) {
  const { admin } = await requireAdmin({ owner: true });
  const p = InfluencerSchema.safeParse({
    name: formData.get("name"),
    handle: formData.get("handle") ?? "",
    network: formData.get("network") ?? "",
    commissionPercent: formData.get("commissionPercent") || 0,
  });
  if (!p.success) return done("/admin/promos", p.error.issues[0]?.message);
  const [row] = await db
    .insert(schema.influencers)
    .values({ ...p.data, handle: p.data.handle || null, network: p.data.network || null })
    .returning({ id: schema.influencers.id });
  await audit(admin.id, "influencer.create", "influencer", String(row.id));
  return done("/admin/promos");
}

export async function toggleInfluencer(formData: FormData) {
  const { admin } = await requireAdmin({ owner: true });
  const id = z.coerce.number().int().positive().safeParse(formData.get("id"));
  if (!id.success) return done("/admin/promos", "Influenceur introuvable");
  await db.update(schema.influencers).set({ active: sql`NOT ${schema.influencers.active}` }).where(eq(schema.influencers.id, id.data));
  await audit(admin.id, "influencer.toggle", "influencer", String(id.data));
  return done("/admin/promos");
}

/* ---------- Codes promo ---------- */

const PromoSchema = z
  .object({
    code: z.string(),
    kind: z.enum(["percent", "amount"]),
    value: z
      .string()
      .trim()
      .transform((v) => v.replace(",", "."))
      .pipe(z.string().regex(/^\d{1,5}(\.\d{1,2})?$/, "Valeur invalide")),
    minSubtotal: z
      .string()
      .trim()
      .transform((v) => v.replace(",", "."))
      .refine((v) => v === "" || /^\d{1,5}(\.\d{1,2})?$/.test(v), "Minimum d'achat invalide"),
    maxUses: optInt(1_000_000),
    startsAt: optDate,
    endsAt: optDate,
    influencerId: optInt(1_000_000_000),
    note: z.string().trim().max(200),
  })
  .superRefine((d, ctx) => {
    if (d.startsAt && d.endsAt && d.endsAt <= d.startsAt) ctx.addIssue({ code: "custom", message: "La fin doit suivre le début" });
  });

export async function createPromo(formData: FormData) {
  const { admin } = await requireAdmin({ owner: true });
  const p = PromoSchema.safeParse({
    code: formData.get("code") ?? "",
    kind: formData.get("kind"),
    value: formData.get("value") ?? "",
    minSubtotal: formData.get("minSubtotal") ?? "",
    maxUses: formData.get("maxUses") ?? "",
    startsAt: formData.get("startsAt") ?? "",
    endsAt: formData.get("endsAt") ?? "",
    influencerId: formData.get("influencerId") ?? "",
    note: formData.get("note") ?? "",
  });
  if (!p.success) return done("/admin/promos", p.error.issues[0]?.message);
  const d = p.data;
  const code = normalizeCode(d.code);
  if (!code) return done("/admin/promos", "Code : 3 à 30 lettres, chiffres ou tirets");
  const value = d.kind === "percent" ? Math.round(Number(d.value)) : Math.round(Number(d.value) * 100);
  if (d.kind === "percent" && (value < 1 || value > 90)) return done("/admin/promos", "Pourcentage : entre 1 et 90");
  if (d.kind === "amount" && value <= 0) return done("/admin/promos", "Montant : supérieur à 0");
  if (d.influencerId !== null) {
    const inf = await db.query.influencers.findFirst({ where: eq(schema.influencers.id, d.influencerId) });
    if (!inf) return done("/admin/promos", "Influenceur introuvable");
  }
  const inserted = await db
    .insert(schema.promoCodes)
    .values({
      code,
      kind: d.kind,
      value,
      minSubtotalCents: d.minSubtotal ? Math.round(Number(d.minSubtotal) * 100) : 0,
      maxUses: d.maxUses,
      startsAt: d.startsAt,
      endsAt: d.endsAt,
      influencerId: d.influencerId,
      note: d.note || null,
    })
    .onConflictDoNothing()
    .returning({ id: schema.promoCodes.id });
  if (!inserted.length) return done("/admin/promos", "Ce code existe déjà");
  await audit(admin.id, "promo.create", "promo", code, { kind: d.kind, value });
  return done("/admin/promos");
}

export async function togglePromo(formData: FormData) {
  const { admin } = await requireAdmin({ owner: true });
  const id = z.coerce.number().int().positive().safeParse(formData.get("id"));
  if (!id.success) return done("/admin/promos", "Code introuvable");
  await db.update(schema.promoCodes).set({ active: sql`NOT ${schema.promoCodes.active}` }).where(eq(schema.promoCodes.id, id.data));
  await audit(admin.id, "promo.toggle", "promo", String(id.data));
  return done("/admin/promos");
}

/* ---------- Campagnes QR ---------- */

const CampaignSchema = z.object({
  name: z.string().trim().min(2, "Nom requis").max(80),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,40}$/, "Adresse courte : minuscules, chiffres, tirets"),
  source: z.string().trim().toLowerCase().regex(/^[a-z0-9_-]{2,40}$/, "Source : ex. affiche, salon, flyer"),
  campaign: z.string().trim().toLowerCase().regex(/^[a-z0-9_-]{2,60}$/, "Campagne : ex. lancement-2027"),
  target: z
    .string()
    .trim()
    .regex(/^\/[A-Za-z0-9/_#.-]*$/, "Page d'arrivée : chemin du site, ex. /together")
    .refine((v) => !v.startsWith("//") && !v.includes(".."), "Page d'arrivée invalide"),
});

export async function createCampaign(formData: FormData) {
  const { admin } = await requireAdmin({ owner: true });
  const p = CampaignSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug"),
    source: formData.get("source"),
    campaign: formData.get("campaign"),
    target: formData.get("target") || "/",
  });
  if (!p.success) return done("/admin/campagnes", p.error.issues[0]?.message);
  const inserted = await db.insert(schema.campaigns).values({ ...p.data, medium: "qr" }).onConflictDoNothing().returning({ id: schema.campaigns.id });
  if (!inserted.length) return done("/admin/campagnes", "Cette adresse courte existe déjà");
  await audit(admin.id, "campaign.create", "campaign", p.data.slug);
  return done("/admin/campagnes");
}

export async function toggleCampaign(formData: FormData) {
  const { admin } = await requireAdmin({ owner: true });
  const id = z.coerce.number().int().positive().safeParse(formData.get("id"));
  if (!id.success) return done("/admin/campagnes", "Campagne introuvable");
  await db.update(schema.campaigns).set({ active: sql`NOT ${schema.campaigns.active}` }).where(eq(schema.campaigns.id, id.data));
  await audit(admin.id, "campaign.toggle", "campaign", String(id.data));
  return done("/admin/campagnes");
}
