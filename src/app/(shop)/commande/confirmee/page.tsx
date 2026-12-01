import type { Metadata } from "next";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { after } from "next/server";
import { fmt } from "@/i18n/config";
import { getDict } from "@/i18n/server";
import { hit } from "@/lib/admin/rate-limit";
import { formatCHF } from "@/lib/catalog";
import { db, schema } from "@/lib/db";
import { flushOutbox } from "@/lib/email";
import { reconcileSession } from "@/lib/orders";
import { ClearCart } from "./ClearCart";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDict();
  return { title: `${t.order.confirmed1} — SAFEYA`, robots: { index: false } };
}

export default async function ConfirmedPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const t = await getDict();
  const O = t.order;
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
              <p className="eyebrow">{O.eyebrowOrder}</p>
              <h1 className="display h2">{O.notFound}</h1>
              <p className="lead">{O.notFoundLead}</p>
            </>
          ) : paid ? (
            <>
              <ClearCart orderNumber={order.number} valueCHF={order.totalCents / 100} />
              <p className="eyebrow">{O.eyebrowThanks}</p>
              <h1 className="display h2">
                {O.confirmed1} <span className="gold-text">{O.confirmed2}</span>
              </h1>
              <p className="lead">{fmt(O.confirmedLead, { number: order.number })}</p>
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
                    <span>
                      {O.discount}
                      {order.promoCode ? ` (${order.promoCode})` : ""}
                    </span>
                    <span>−{formatCHF(order.discountCents / 100)}</span>
                  </li>
                )}
                <li>
                  <span>{O.shipping}</span>
                  <span>{order.shippingCents === 0 ? O.free : formatCHF(order.shippingCents / 100)}</span>
                </li>
                <li className="order-total">
                  <span>{O.totalPaid}</span>
                  <span>{formatCHF(order.totalCents / 100)}</span>
                </li>
              </ul>
            </>
          ) : order.status === "pending_payment" ? (
            <>
              <p className="eyebrow">{O.eyebrowPayment}</p>
              <h1 className="display h2">{O.pendingTitle}</h1>
              <p className="lead">{fmt(O.pendingLead, { number: order.number })}</p>
            </>
          ) : (
            <>
              <p className="eyebrow">{O.eyebrowPayment}</p>
              <h1 className="display h2">{O.failedTitle}</h1>
              <p className="lead">{O.failedLead}</p>
            </>
          )}
          <Link href="/" className="btn btn--gold" style={{ marginTop: 28 }}>
            {t.common.backToShop}
          </Link>
        </div>
      </div>
    </main>
  );
}
