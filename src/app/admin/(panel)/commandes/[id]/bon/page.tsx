import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/session";
import { PrintButton } from "./PrintButton";

/** Bon de livraison imprimable (à glisser dans le colis). Sans prix. */
export default async function PackingSlip({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const orderId = Number((await params).id);
  if (!Number.isInteger(orderId) || orderId <= 0) notFound();
  const order = await db.query.orders.findFirst({ where: eq(schema.orders.id, orderId) });
  if (!order || !order.shippingAddress) notFound();
  const items = await db.select().from(schema.orderItems).where(eq(schema.orderItems.orderId, orderId)).orderBy(asc(schema.orderItems.id));
  const a = order.shippingAddress;

  return (
    <div className="slip">
      <PrintButton />
      <header className="slip-head">
        <div>
          <strong className="slip-logo">SAFEYA</strong>
          <div className="small">Ta liberté n&apos;a pas d&apos;heure.</div>
        </div>
        <div className="slip-meta">
          <div>Bon de livraison</div>
          <strong>{order.number}</strong>
          <div className="small">{(order.paidAt ?? order.createdAt).toLocaleDateString("fr-CH")}</div>
        </div>
      </header>
      <section className="slip-address">
        <div className="small">Destinataire</div>
        <p>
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
          {a.country === "CH" ? "Suisse" : a.country}
        </p>
      </section>
      <table className="slip-table">
        <thead>
          <tr>
            <th>Article</th>
            <th>Référence</th>
            <th>Qté</th>
            <th>Contrôle</th>
          </tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id}>
              <td>
                {i.productName} — {i.finishName}
              </td>
              <td>{i.sku}</td>
              <td>{i.quantity}</td>
              <td>☐</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="small">Merci pour votre confiance. En cas d&apos;urgence, contactez toujours les secours : 117, 144 ou 112.</p>
    </div>
  );
}
