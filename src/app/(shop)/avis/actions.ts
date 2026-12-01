"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { hit } from "@/lib/admin/rate-limit";
import { clientInfo } from "@/lib/admin/session";
import { submitReviews, type ReviewInput } from "@/lib/reviews";

const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const clean = (v: string) => v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();

const Entry = z.object({
  productId: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().transform(clean).pipe(z.string().max(100)),
  body: z.string().transform(clean).pipe(z.string().min(10).max(2000)),
});
const Name = z.string().transform(clean).pipe(z.string().min(2).max(40));

/** Saisie renvoyée au formulaire après une erreur (jamais le jeton dans l'adresse) */
export type ReviewFormState = { error: boolean; attempt: number; values: Record<string, string> };

/** Dépôt des avis d'une commande (lien personnel reçu par e-mail) */
export async function submitReviewAction(prev: ReviewFormState, formData: FormData): Promise<ReviewFormState> {
  const token = String(formData.get("t") ?? "");
  if (!TOKEN.test(token)) redirect("/avis?etat=invalide");

  const values: Record<string, string> = {};
  for (const [k, v] of formData.entries()) {
    if (typeof v === "string" && k !== "t" && /^(author|productId|(rating|title|body|skip)_[a-z0-9-]{1,60})$/.test(k)) values[k] = v.slice(0, 2000);
  }
  const fail = (): ReviewFormState => ({ error: true, attempt: prev.attempt + 1, values });

  // Limites par lien et par client (pas de compteur global : un inconnu ne peut pas bloquer les autres clients)
  const { ip } = await clientInfo();
  if (!hit(`review:${token}`, 10, 10 * 60_000).ok || (ip && !hit(`review-ip:${ip}`, 20, 10 * 60_000).ok)) return fail();

  const name = Name.safeParse(String(formData.get("author") ?? ""));
  if (!name.success) return fail();

  const ids = formData.getAll("productId").map(String).slice(0, 20);
  const entries: ReviewInput[] = [];
  for (const id of ids) {
    if (formData.get(`skip_${id}`) === "on") continue;
    const p = Entry.safeParse({
      productId: id,
      rating: formData.get(`rating_${id}`),
      title: String(formData.get(`title_${id}`) ?? ""),
      body: String(formData.get(`body_${id}`) ?? ""),
    });
    if (!p.success) return fail();
    entries.push({ ...p.data, title: p.data.title || null });
  }
  if (entries.length === 0) return fail();

  const res = await submitReviews(token, name.data, entries);
  redirect(`/avis?etat=${res.ok ? "merci" : "invalide"}`);
}
