import type { Metadata } from "next";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { formatCHF } from "@/lib/catalog";
import { after } from "next/server";
import { hit } from "@/lib/admin/rate-limit";
import { flushOutbox } from "@/lib/email";
import { reconcileSession } from "@/lib/orders";
import { ClearCart } from "./ClearCart";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Commande confirmée — SAFEYA", robots: { index: false } };

export default async function ConfirmedPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  const sessionId = typeof ref === "string" && /^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(ref) ? ref : null;

  // Vérification directe auprès de Stripe, limitée (pas d'appels en boucle en rafraîchissant)
  if (sessionId && hit(`reconcile:${sessionId}`, 5, 5 * 60_000).ok && hit("reconcile:global", 300, 5 * 60_000).ok) {
    await reconcileSession(sessionId);
    after(() => flushOutbox().catch(() => {}));
  }
  const order = sessionId ? await db.query.orders.findFirst({ where: eq(schema.orders.stripeSessionId, sessionId) }) : null;
  const items = order ? await db.select().from(schema.orderItems).where(eq(schema.orderItems.orderId, order.id)) : [];

  // Une commande remboursée ou retournée a bien été payée : on affiche son récapitulatif
  const paid = order && ["paid", "preparing", "shipped", "refunded", "returned"].includes(order.status);

  return (
    <main className="order-page">
      <div className="container">
        <div className="order-card glass">
          {!order ? (
            <>
              <p className="eyebrow">Commande</p>
              <h1 className="display h2">Commande introuvable</h1>
              <p className="lead">Si vous avez payé, vous recevrez un e-mail de confirmation dans quelques minutes.</p>
            </>
          ) : paid ? (
            <>
              <ClearCart orderNumber={order.number} valueCHF={order.totalCents / 100} />
              <p className="eyebrow">Merci</p>
              <h1 className="display h2">
                Commande <span className="gold-text">confirmée.</span>
              </h1>
              <p className="lead">
                Votre commande <strong>{order.number}</strong> est enregistrée. Un e-mail de confirmation vous a été envoyé
                {order.email ? " à l'adresse indiquée lors du paiement" : ""}.
              </p>
              <ul className="order-lines">
                {items.map((i) => (
                  <li key={i.id}>
                    <span>
                      {i.productName} — {i.finishName} × {i.quantity}
                    </span>
                    <span>{formatCHF((i.unitPriceCents * i.quantity) / 100)}</span>
                  </li>
                ))}
                {order.discountCents > 0 && (
                  <li>
                    <span>Remise{order.promoCode ? ` (${order.promoCode})` : ""}</span>
                    <span>−{formatCHF(order.discountCents / 100)}</span>
                  </li>
                )}
                <li>
                  <span>Livraison</span>
                  <span>{order.shippingCents === 0 ? "Offerte" : formatCHF(order.shippingCents / 100)}</span>
                </li>
                <li className="order-total">
                  <span>Total payé</span>
                  <span>{formatCHF(order.totalCents / 100)}</span>
                </li>
              </ul>
            </>
          ) : order.status === "pending_payment" ? (
            <>
              <p className="eyebrow">Paiement</p>
              <h1 className="display h2">Paiement en cours de confirmation</h1>
              <p className="lead">
                Votre banque n&apos;a pas encore confirmé le paiement de la commande <strong>{order.number}</strong>. Vous recevrez un
                e-mail dès qu&apos;il sera validé. Vous pouvez actualiser cette page dans un instant.
              </p>
            </>
          ) : (
            <>
              <p className="eyebrow">Paiement</p>
              <h1 className="display h2">Paiement non abouti</h1>
              <p className="lead">Aucun montant n&apos;a été débité. Votre panier est toujours disponible.</p>
            </>
          )}
          <Link href="/" className="btn btn--gold" style={{ marginTop: 28 }}>
            Retour à la boutique
          </Link>
        </div>
      </div>
    </main>
  );
}
