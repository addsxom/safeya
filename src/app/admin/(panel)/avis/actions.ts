"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { audit, requireAdmin } from "@/lib/admin/session";
import { FLASH_COOKIE } from "../Flash";

const IdSchema = z.coerce.number().int().positive();
const StatusSchema = z.enum(["published", "rejected", "pending"]);
const ReplySchema = z
  .string()
  .transform((v) => v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim())
  .pipe(z.string().max(1000, "Réponse trop longue (1000 caractères max.)"));

async function back(filter: string, error?: string): Promise<never> {
  if (error) {
    (await cookies()).set(FLASH_COOKIE, encodeURIComponent(error), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/admin",
      maxAge: 30,
    });
  }
  revalidatePath("/", "layout");
  const f = StatusSchema.safeParse(filter).success ? filter : "pending";
  redirect(`/admin/avis?statut=${f}&${error ? "erreur=1" : "ok=1"}`);
}

/** Publier, refuser ou remettre en attente un avis */
export async function moderateReview(formData: FormData) {
  const { admin } = await requireAdmin();
  const filter = String(formData.get("filter") ?? "");
  const id = IdSchema.safeParse(formData.get("id"));
  const status = StatusSchema.safeParse(formData.get("status"));
  if (!id.success || !status.success) return back(filter, "Demande invalide.");
  const [r] = await db
    .update(schema.reviews)
    .set({ status: status.data, publishedAt: status.data === "published" ? new Date() : null })
    .where(and(eq(schema.reviews.id, id.data), ne(schema.reviews.status, status.data)))
    .returning({ id: schema.reviews.id });
  if (!r) return back(filter, "Avis introuvable ou déjà dans ce statut.");
  await audit(admin.id, "review.moderate", "review", String(id.data), { status: status.data });
  return back(filter);
}

/** Réponse publique de SAFEYA sous un avis (vide = supprimer la réponse) */
export async function replyReview(formData: FormData) {
  const { admin } = await requireAdmin();
  const filter = String(formData.get("filter") ?? "");
  const id = IdSchema.safeParse(formData.get("id"));
  const reply = ReplySchema.safeParse(String(formData.get("reply") ?? ""));
  if (!id.success) return back(filter, "Demande invalide.");
  if (!reply.success) return back(filter, reply.error.issues[0]?.message);
  const [r] = await db
    .update(schema.reviews)
    .set({ reply: reply.data || null })
    .where(eq(schema.reviews.id, id.data))
    .returning({ id: schema.reviews.id });
  if (!r) return back(filter, "Avis introuvable.");
  await audit(admin.id, "review.reply", "review", String(id.data));
  return back(filter);
}
