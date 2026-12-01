import Link from "next/link";
import { and, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/session";
import { formatCHF } from "@/lib/catalog";
import { sweepStaleOrders } from "@/lib/orders";
import { sendDueReviewInvites } from "@/lib/reviews";
import { flushOutbox } from "@/lib/email";
import { stripeMode } from "@/lib/stripe";
import { after } from "next/server";
import { STATUS } from "./labels";

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ statut?: string; q?: string }> }) {
  await requireAdmin();
  const { statut, q } = await searchParams;
  if (stripeMode() !== "absent") after(() => sweepStaleOrders(10).catch(() => {}));
  after(() => sendDueReviewInvites(20).then((n) => (n ? flushOutbox() : undefined)).catch(() => {}));

  const filters: SQL[] = [];
  if (statut && Object.hasOwn(STATUS, statut)) filters.push(eq(schema.orders.status, statut as (typeof schema.orders.$inferSelect)["status"]));
  const term = (q ?? "").trim().slice(0, 80);
  if (term) {
    const like = `%${term.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    filters.push(or(ilike(schema.orders.number, like), ilike(schema.orders.email, like), ilike(schema.orders.customerName, like))!);
  }

  const orders = await db
    .select()
    .from(schema.orders)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(schema.orders.createdAt))
    .limit(200);

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Commandes</h1>
          <p className="muted">Paiements par Stripe ({stripeMode() === "test" ? "mode test" : stripeMode() === "live" ? "production" : "non configuré"}).</p>
        </div>
        <div className="head-actions">
          <a className="a-btn" href="/admin/export/commandes">
            Exporter (CSV comptable)
          </a>
        </div>
      </header>

      <form className="card inline-form" method="get">
        <input name="q" defaultValue={term} placeholder="N° de commande, e-mail ou nom" aria-label="Recherche" style={{ maxWidth: 320 }} />
        <select name="statut" defaultValue={statut ?? ""} aria-label="Statut">
          <option value="">Tous les statuts</option>
          {Object.entries(STATUS).map(([k, s]) => (
            <option key={k} value={k}>
              {s.label}
            </option>
          ))}
        </select>
        <button className="a-btn" type="submit">
          Filtrer
        </button>
      </form>

      <div className="card">
        {orders.length === 0 ? (
          <p className="muted">Aucune commande.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Commande</th>
                <th>Date</th>
                <th>Client</th>
                <th>Total</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>
                    <Link href={`/admin/commandes/${o.id}`} className="strong-link">
                      {o.number}
                    </Link>
                    {!o.livemode && <span className="pill small"> test</span>}
                  </td>
                  <td>{o.createdAt.toLocaleString("fr-CH")}</td>
                  <td>
                    {o.customerName ?? <span className="muted">—</span>}
                    <div className="muted small">{o.email ?? ""}</div>
                  </td>
                  <td>
                    {formatCHF(o.totalCents / 100)}
                    {o.refundedCents > 0 && <div className="muted small">remboursé {formatCHF(o.refundedCents / 100)}</div>}
                  </td>
                  <td>
                    <span className={`pill pill--${STATUS[o.status].tone}`}>{STATUS[o.status].label}</span>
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
