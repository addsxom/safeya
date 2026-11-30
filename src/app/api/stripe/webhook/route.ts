import { after, NextResponse, type NextRequest } from "next/server";
import { flushOutbox } from "@/lib/email";
import { handleStripeEvent } from "@/lib/orders";
import { safeErr } from "@/lib/request";
import { getStripe } from "@/lib/stripe";

export const dynamic = "force-dynamic";

/**
 * Webhook Stripe : la signature est vérifiée sur le corps BRUT avant tout traitement.
 * En cas d'erreur interne on répond 500 pour que Stripe renvoie l'événement.
 * Les e-mails partent après la réponse (Stripe n'attend pas).
 */
export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = req.headers.get("stripe-signature");
  if (!secret || !signature) return new NextResponse("Webhook non configuré", { status: 400 });

  const body = await req.text();
  if (body.length > 1_000_000) return new NextResponse("Trop volumineux", { status: 413 });
  let event;
  try {
    event = getStripe().webhooks.constructEvent(body, signature, secret);
  } catch {
    return new NextResponse("Signature invalide", { status: 400 });
  }

  try {
    await handleStripeEvent(event);
  } catch (e) {
    console.error("stripe webhook:", event.type, safeErr(e));
    return new NextResponse("Erreur de traitement", { status: 500 });
  }
  after(() => flushOutbox().catch(() => {}));
  return NextResponse.json({ received: true });
}
