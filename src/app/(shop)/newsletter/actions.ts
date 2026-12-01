"use server";

import { redirect } from "next/navigation";
import { hit } from "@/lib/admin/rate-limit";
import { confirmSubscription, unsubscribe } from "@/lib/newsletter";

const TOKEN = /^[A-Za-z0-9_-]{43}$/;

/** Confirmation par un clic volontaire (les antivirus de messagerie ouvrent les liens, pas les boutons) */
export async function confirmAction(formData: FormData) {
  const t = String(formData.get("t") ?? "");
  const ok = TOKEN.test(t) && hit(`nl-confirm:${t}`, 5, 10 * 60_000).ok && hit("nl-confirm:global", 300, 10 * 60_000).ok && (await confirmSubscription(t));
  redirect(`/newsletter/confirmer?etat=${ok ? "ok" : "invalide"}`);
}

export async function unsubscribeAction(formData: FormData) {
  const t = String(formData.get("t") ?? "");
  const ok = TOKEN.test(t) && hit(`nl-unsub:${t}`, 5, 10 * 60_000).ok && hit("nl-unsub:global", 300, 10 * 60_000).ok && (await unsubscribe(t));
  redirect(`/newsletter/desinscription?etat=${ok ? "ok" : "invalide"}`);
}
