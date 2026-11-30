"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { flushOutbox } from "@/lib/email";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit, requireAdmin } from "@/lib/admin/session";
import { cancelPending, CheckoutError, refundOrder, setPreparing, setReturned, setShipped } from "@/lib/orders";
import { FLASH_COOKIE } from "../Flash";

const IdSchema = z.coerce.number().int().positive();

async function back(orderId: number, error?: string): Promise<never> {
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
  after(() => flushOutbox().catch(() => {}));
  redirect(`/admin/commandes/${orderId}?${error ? "erreur=1" : "ok=1"}`);
}

function readId(formData: FormData) {
  const p = IdSchema.safeParse(formData.get("orderId"));
  if (!p.success) redirect("/admin/commandes");
  return p.data;
}

export async function markPreparing(formData: FormData) {
  const { admin } = await requireAdmin();
  const id = readId(formData);
  const ok = await setPreparing(id, admin.id);
  await audit(admin.id, "order.preparing", "order", String(id));
  return back(id, ok ? undefined : "Statut déjà modifié.");
}

const ShipSchema = z.object({
  carrier: z.string().trim().min(2, "Transporteur requis").max(40),
  tracking: z.string().trim().regex(/^[A-Za-z0-9.\- ]{4,40}$/, "Numéro de suivi invalide"),
});

export async function markShipped(formData: FormData) {
  const { admin } = await requireAdmin();
  const id = readId(formData);
  const p = ShipSchema.safeParse({ carrier: formData.get("carrier"), tracking: formData.get("tracking") });
  if (!p.success) return back(id, p.error.issues[0]?.message);
  const ok = await setShipped(id, admin.id, p.data.carrier, p.data.tracking.replace(/\s+/g, ""));
  await audit(admin.id, "order.shipped", "order", String(id));
  return back(id, ok ? undefined : "Cette commande ne peut pas être expédiée.");
}

export async function markReturned(formData: FormData) {
  const { admin } = await requireAdmin();
  const id = readId(formData);
  const ok = await setReturned(id, admin.id, formData.get("restock") === "on");
  await audit(admin.id, "order.returned", "order", String(id));
  return back(id, ok ? undefined : "Cette commande ne peut pas être marquée retournée.");
}

export async function cancelOrder(formData: FormData) {
  const { admin } = await requireAdmin();
  const id = readId(formData);
  let ok = false;
  try {
    ok = await cancelPending(id, admin.id);
  } catch {
    return back(id, "Stripe est indisponible, réessayez.");
  }
  await audit(admin.id, "order.cancel", "order", String(id));
  return back(id, ok ? undefined : "Seule une commande en attente de paiement peut être annulée (sinon : remboursement).");
}

const RefundSchema = z.object({
  amount: z
    .string()
    .trim()
    .transform((v) => v.replace(",", "."))
    .pipe(z.string().regex(/^\d{1,6}(\.\d{1,2})?$/, "Montant invalide"))
    .transform((v) => Math.round(Number(v) * 100)),
});

/** Remboursement : réservé au propriétaire (mouvement d'argent) */
export async function refund(formData: FormData) {
  const { admin } = await requireAdmin({ owner: true });
  const id = readId(formData);
  const p = RefundSchema.safeParse({ amount: formData.get("amount") });
  if (!p.success) return back(id, p.error.issues[0]?.message);
  if (formData.get("confirm") !== "on") return back(id, "Cochez la case de confirmation pour rembourser.");
  try {
    await refundOrder(id, admin.id, p.data.amount);
  } catch (e) {
    return back(id, e instanceof CheckoutError ? e.message : "Remboursement impossible pour le moment (Stripe).");
  }
  await audit(admin.id, "order.refund", "order", String(id), { amountCents: p.data.amount });
  return back(id);
}
