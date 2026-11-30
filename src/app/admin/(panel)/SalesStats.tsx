import Link from "next/link";
import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { formatCHF } from "@/lib/catalog";
import { stripeMode } from "@/lib/stripe";

const SOLD = ["paid", "preparing", "shipped", "refunded", "returned"] as const;
const chf = (c: number) => formatCHF(c / 100);

/**
 * Statistiques commerciales sur la période : chiffre d'affaires net des remboursements,
 * commandes, panier moyen, meilleures ventes, provenance, marges estimées.
 * Le taux de conversion nécessite la mesure d'audience (étape marketing).
 */
export async function SalesStats({ owner, days }: { owner: boolean; days: number }) {
  const since = new Date(Date.now() - days * 86_400_000);
  // Mode test et production séparés : les ventes de test ne comptent jamais dans les chiffres réels
  const where = and(
    inArray(schema.orders.status, [...SOLD]),
    gte(schema.orders.paidAt, since),
    eq(schema.orders.livemode, stripeMode() === "live"),
  );

  const [totals] = await db
    .select({
      orders: sql<number>`count(*)::int`,
      gross: sql<number>`coalesce(sum(${schema.orders.totalCents}), 0)::int`,
      refunded: sql<number>`coalesce(sum(${schema.orders.refundedCents}), 0)::int`,
      shipping: sql<number>`coalesce(sum(${schema.orders.shippingCents}), 0)::int`,
    })
    .from(schema.orders)
    .where(where);

  const top = await db
    .select({
      name: sql<string>`${schema.orderItems.productName} || ' — ' || ${schema.orderItems.finishName}`,
      qty: sql<number>`sum(${schema.orderItems.quantity})::int`,
      revenue: sql<number>`sum(${schema.orderItems.quantity} * ${schema.orderItems.unitPriceCents})::int`,
    })
    .from(schema.orderItems)
    .innerJoin(schema.orders, eq(schema.orderItems.orderId, schema.orders.id))
    .where(where)
    .groupBy(schema.orderItems.productName, schema.orderItems.finishName)
    .orderBy(sql`sum(${schema.orderItems.quantity}) desc`)
    .limit(8);

  const sources = await db
    .select({
      source: sql<string>`coalesce(nullif(${schema.orders.attribution}->>'source', ''), 'direct')`,
      orders: sql<number>`count(*)::int`,
      revenue: sql<number>`coalesce(sum(${schema.orders.totalCents}), 0)::int`,
    })
    .from(schema.orders)
    .where(where)
    .groupBy(sql`1`)
    .orderBy(sql`3 desc`)
    .limit(8);

  const regions = await db
    .select({
      region: sql<string>`left(${schema.orders.shippingAddress}->>'postalCode', 1)`,
      orders: sql<number>`count(*)::int`,
    })
    .from(schema.orders)
    .where(where)
    .groupBy(sql`1`)
    .orderBy(sql`2 desc`);

  // Marge sur TOUTES les lignes vendues de la période (pas seulement le top)
  const [m] = await db
    .select({
      revenue: sql<number>`coalesce(sum(${schema.orderItems.quantity} * ${schema.orderItems.unitPriceCents}), 0)::int`,
      cost: sql<number>`coalesce(sum(${schema.orderItems.quantity} * ${schema.orderItems.unitCostCents}), 0)::int`,
      missingCost: sql<number>`count(*) filter (where ${schema.orderItems.unitCostCents} is null)::int`,
    })
    .from(schema.orderItems)
    .innerJoin(schema.orders, eq(schema.orderItems.orderId, schema.orders.id))
    .where(where);

  const net = totals.gross - totals.refunded;
  const avg = totals.orders ? totals.gross / totals.orders : 0;
  const productRevenue = m.revenue;
  const productCost = m.cost;
  const costComplete = m.missingCost === 0;

  return (
    <section className="card">
      <div className="page-head" style={{ marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>Ventes{stripeMode() !== "live" ? " (mode test)" : ""}</h2>
        <nav className="head-actions" aria-label="Période">
          {[7, 30, 90, 365].map((d) => (
            <Link key={d} href={`/admin?jours=${d}`} className={`a-btn${d === days ? " a-btn--gold" : ""}`}>
              {d === 365 ? "1 an" : `${d} j`}
            </Link>
          ))}
        </nav>
      </div>
      {totals.orders === 0 ? (
        <p className="muted">Aucune vente sur la période.</p>
      ) : (
        <>
          <div className="kpis">
            <div className="kpi">
              <span>Chiffre d&apos;affaires net</span>
              <strong>{chf(net)}</strong>
              {totals.refunded > 0 && <small>dont remboursé : {chf(totals.refunded)}</small>}
            </div>
            <div className="kpi">
              <span>Commandes</span>
              <strong>{totals.orders}</strong>
            </div>
            <div className="kpi">
              <span>Panier moyen</span>
              <strong>{chf(avg)}</strong>
            </div>
            {owner && (
              <div className="kpi">
                <span>Marge estimée (produits)</span>
                <strong>{costComplete ? chf(productRevenue - productCost) : "—"}</strong>
                {!costComplete && <small>Coûts de revient incomplets</small>}
              </div>
            )}
          </div>
          <div className="cols">
            <div>
              <h3 className="sub">Meilleures ventes</h3>
              <table className="table">
                <tbody>
                  {top.map((t) => (
                    <tr key={t.name}>
                      <td>{t.name}</td>
                      <td>{t.qty}</td>
                      <td>{chf(t.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div>
              <h3 className="sub">Provenance des ventes</h3>
              <table className="table">
                <tbody>
                  {sources.map((s) => (
                    <tr key={s.source}>
                      <td>{s.source}</td>
                      <td>{s.orders}</td>
                      <td>{chf(s.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <h3 className="sub">Régions (1er chiffre du NPA)</h3>
              <p className="muted small">{regions.map((r) => `${r.region ?? "?"}xxx : ${r.orders}`).join(" · ")}</p>
            </div>
          </div>
          <p className="muted small">Taux de conversion : disponible avec la mesure d&apos;audience (étape marketing).</p>
        </>
      )}
    </section>
  );
}
