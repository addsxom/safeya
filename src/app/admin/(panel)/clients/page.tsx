import Link from "next/link";
import { and, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { stripeMode } from "@/lib/stripe";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/session";
import { formatCHF } from "@/lib/catalog";

/** Clients = acheteurs ayant payé au moins une commande (regroupés par e-mail). */
export default async function CustomersPage() {
  // Données personnelles : réservé au propriétaire
  await requireAdmin({ owner: true });
  const rows = await db
    .select({
      email: schema.orders.email,
      name: sql<string>`max(${schema.orders.customerName})`,
      orders: sql<number>`count(*)::int`,
      spent: sql<number>`sum(${schema.orders.totalCents} - ${schema.orders.refundedCents})::int`,
      last: sql<Date>`max(${schema.orders.paidAt})`,
      lastId: sql<number>`max(${schema.orders.id})`,
    })
    .from(schema.orders)
    .where(
      and(
        isNotNull(schema.orders.email),
        inArray(schema.orders.status, ["paid", "preparing", "shipped", "refunded", "returned"]),
        eq(schema.orders.livemode, stripeMode() === "live"),
      ),
    )
    .groupBy(schema.orders.email)
    .orderBy(sql`max(${schema.orders.paidAt}) desc`)
    .limit(500);

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Clients</h1>
          <p className="muted">
            Données personnelles : à n&apos;utiliser que pour le traitement des commandes et le service client. Pour les
            envois marketing, seule l&apos;inscription à la newsletter (avec consentement) fait foi.
          </p>
        </div>
      </header>
      <div className="card">
        {rows.length === 0 ? (
          <p className="muted">Aucun client pour l&apos;instant.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Client</th>
                <th>Commandes</th>
                <th>Total dépensé (net)</th>
                <th>Dernier achat</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.email}>
                  <td>
                    {r.name}
                    <div className="muted small">{r.email}</div>
                  </td>
                  <td>{r.orders}</td>
                  <td>{formatCHF(r.spent / 100)}</td>
                  <td>
                    <Link href={`/admin/commandes/${r.lastId}`}>{r.last ? new Date(r.last).toLocaleDateString("fr-CH") : "—"}</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
