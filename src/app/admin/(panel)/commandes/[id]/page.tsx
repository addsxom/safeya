import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/session";
import { formatCHF } from "@/lib/catalog";
import { dashboardPaymentUrl } from "@/lib/stripe";
import { Flash, type FlashParams } from "../../Flash";
import { cancelOrder, markPreparing, markReturned, markShipped, refund } from "../actions";
import { CARRIERS, STATUS } from "../labels";

const chf = (c: number) => formatCHF(c / 100);

export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: FlashParams }) {
  const { admin } = await requireAdmin();
  const { id } = await params;
  const flash = await searchParams;
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId <= 0) notFound();

  const order = await db.query.orders.findFirst({ where: eq(schema.orders.id, orderId) });
  if (!order) notFound();
  const [items, events, emails] = await Promise.all([
    db.select().from(schema.orderItems).where(eq(schema.orderItems.orderId, orderId)).orderBy(asc(schema.orderItems.id)),
    db
      .select({ e: schema.orderEvents, email: schema.adminUsers.email })
      .from(schema.orderEvents)
      .leftJoin(schema.adminUsers, eq(schema.orderEvents.adminId, schema.adminUsers.id))
      .where(eq(schema.orderEvents.orderId, orderId))
      .orderBy(desc(schema.orderEvents.createdAt)),
    db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.orderId, orderId)).orderBy(desc(schema.emailOutbox.id)),
  ]);

  const a = order.shippingAddress;
  const s = STATUS[order.status];
  const remaining = order.totalCents - order.refundedCents;
  const canRefund = admin.role === "owner" && !!order.stripePaymentIntentId && remaining > 0 && ["paid", "preparing", "shipped", "returned", "refunded"].includes(order.status);
  const cost = items.reduce((n, i) => n + (i.unitCostCents ?? 0) * i.quantity, 0);
  const costKnown = items.every((i) => i.unitCostCents !== null);

  return (
    <>
      <header className="page-head">
        <div>
          <Link href="/admin/commandes" className="muted small">
            ← Commandes
          </Link>
          <h1>
            Commande {order.number} {!order.livemode && <span className="pill">TEST</span>}
          </h1>
          <p className="muted">
            <span className={`pill pill--${s.tone}`}>{s.label}</span> · créée le {order.createdAt.toLocaleString("fr-CH")}
          </p>
        </div>
        <div className="head-actions">
          {["paid", "preparing", "shipped"].includes(order.status) && (
            <a className="a-btn" href={`/admin/commandes/${order.id}/bon`} target="_blank" rel="noreferrer">
              Bon de livraison
            </a>
          )}
          {order.stripePaymentIntentId && (
            <a className="a-btn" href={dashboardPaymentUrl(order.stripePaymentIntentId)} target="_blank" rel="noreferrer">
              Voir dans Stripe ↗
            </a>
          )}
        </div>
      </header>
      <Flash {...flash} />

      <div className="cols">
        <section className="card">
          <h2>Articles</h2>
          <table className="table">
            <tbody>
              {items.map((i) => (
                <tr key={i.id}>
                  <td>
                    {i.productName} — {i.finishName}
                    <div className="muted small">
                      <code>{i.sku}</code>
                    </div>
                  </td>
                  <td>× {i.quantity}</td>
                  <td>{chf(i.unitPriceCents * i.quantity)}</td>
                </tr>
              ))}
              <tr>
                <td colSpan={2} className="muted">
                  Livraison {order.shippingMethod ? `(${order.shippingMethod})` : ""}
                </td>
                <td>{chf(order.shippingCents)}</td>
              </tr>
              {order.discountCents > 0 && (
                <tr>
                  <td colSpan={2} className="muted">
                    Remise{order.promoCode ? ` (${order.promoCode})` : ""}
                  </td>
                  <td>−{chf(order.discountCents)}</td>
                </tr>
              )}
              <tr>
                <td colSpan={2}>
                  <strong>Total payé</strong>
                </td>
                <td>
                  <strong>{chf(order.totalCents)}</strong>
                </td>
              </tr>
              {order.refundedCents > 0 && (
                <tr>
                  <td colSpan={2} className="neg">
                    Remboursé
                  </td>
                  <td className="neg">−{chf(order.refundedCents)}</td>
                </tr>
              )}
              {admin.role === "owner" && (
                <tr>
                  <td colSpan={2} className="muted">
                    Marge estimée (hors livraison)
                  </td>
                  <td className="muted">{costKnown ? chf(items.reduce((n, i) => n + i.unitPriceCents * i.quantity, 0) - cost) : "coût à saisir"}</td>
                </tr>
              )}
            </tbody>
          </table>
        </section>

        <section className="card">
          <h2>Client</h2>
          {order.email ? (
            <>
              <p>
                <strong>{order.customerName}</strong>
                <br />
                <a href={`mailto:${order.email}`}>{order.email}</a>
                {order.phone && (
                  <>
                    <br />
                    {order.phone}
                  </>
                )}
              </p>
              {a && (
                <p className="muted">
                  {a.name}
                  <br />
                  {a.line1}
                  {a.line2 && (
                    <>
                      <br />
                      {a.line2}
                    </>
                  )}
                  <br />
                  {a.postalCode} {a.city}
                  <br />
                  {a.country}
                </p>
              )}
            </>
          ) : (
            <p className="muted">Informations disponibles après le paiement.</p>
          )}
          {order.attribution && Object.values(order.attribution).some(Boolean) && (
            <p className="muted small">
              Provenance : {[order.attribution.source, order.attribution.medium, order.attribution.campaign].filter(Boolean).join(" · ")}
            </p>
          )}
          {order.trackingNumber && (
            <p>
              Suivi : {order.carrier} <code>{order.trackingNumber}</code>
            </p>
          )}
        </section>
      </div>

      <section className="card">
        <h2>Traitement</h2>
        {order.status === "pending_payment" && (
          <form action={cancelOrder} className="inline-form">
            <input type="hidden" name="orderId" value={order.id} />
            <span className="muted">Le client n&apos;a pas encore payé. Le stock est réservé jusqu&apos;à la fin du paiement.</span>
            <button className="a-btn" type="submit">
              Annuler et libérer le stock
            </button>
          </form>
        )}
        {order.status === "paid" && (
          <form action={markPreparing} className="inline-form">
            <input type="hidden" name="orderId" value={order.id} />
            <button className="a-btn a-btn--gold" type="submit">
              Passer en préparation
            </button>
          </form>
        )}
        {(order.status === "paid" || order.status === "preparing") && (
          <form action={markShipped} className="inline-form" style={{ marginTop: 14 }}>
            <input type="hidden" name="orderId" value={order.id} />
            <select name="carrier" aria-label="Transporteur" defaultValue="La Poste">
              {CARRIERS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <input name="tracking" placeholder="Numéro de suivi" required maxLength={40} aria-label="Numéro de suivi" style={{ maxWidth: 240 }} />
            <button className="a-btn a-btn--gold" type="submit">
              Marquer expédiée et prévenir le client
            </button>
          </form>
        )}
        {(order.status === "shipped" || order.status === "refunded") && (
          <form action={markReturned} className="inline-form" style={{ marginTop: 14 }}>
            <input type="hidden" name="orderId" value={order.id} />
            <label className="check-inline">
              <input type="checkbox" name="restock" /> Remettre les articles en stock
            </label>
            <button className="a-btn" type="submit">
              Marquer retournée
            </button>
          </form>
        )}
        {["cancelled", "returned"].includes(order.status) && <p className="muted">Commande close.</p>}

        {canRefund && (
          <form action={refund} className="refund-box">
            <input type="hidden" name="orderId" value={order.id} />
            <h3>Rembourser</h3>
            <p className="muted small">
              Remboursement via Stripe sur le moyen de paiement du client. Maximum : {chf(remaining)}. Un remboursement total
              d&apos;une commande non expédiée remet automatiquement les articles en stock ; pour une commande expédiée, ils
              reviennent en stock à la réception du retour.
            </p>
            <div className="inline-form">
              <input name="amount" defaultValue={(remaining / 100).toFixed(2)} inputMode="decimal" aria-label="Montant en CHF" style={{ maxWidth: 140 }} />
              <span>CHF</span>
            </div>
            <label className="check-inline" style={{ marginTop: 10 }}>
              <input type="checkbox" name="confirm" required /> Je confirme ce remboursement (action définitive)
            </label>
            <div style={{ marginTop: 12 }}>
              <button className="a-btn" type="submit">
                Rembourser
              </button>
            </div>
          </form>
        )}
      </section>

      <div className="cols">
        <section className="card">
          <h2>Historique</h2>
          <ul className="timeline">
            {events.map(({ e, email }) => (
              <li key={e.id}>
                <span className="muted small">{e.createdAt.toLocaleString("fr-CH")}</span>
                <span>{e.message}</span>
                {email && <span className="muted small">par {email}</span>}
              </li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h2>E-mails</h2>
          {emails.length === 0 ? (
            <p className="muted">Aucun e-mail.</p>
          ) : (
            <ul className="timeline">
              {emails.map((m) => (
                <li key={m.id}>
                  <span className="muted small">
                    {m.createdAt.toLocaleString("fr-CH")} · {m.status === "logged" ? "enregistré (non envoyé en local)" : m.status === "sent" ? "envoyé" : m.status === "failed" ? "échec" : "en attente"}
                  </span>
                  <span>{m.subject}</span>
                  <span className="muted small">à {m.to}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
