import Link from "next/link";
import { asc, desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/session";
import { formatCHF } from "@/lib/catalog";
import type { FlashParams } from "./Flash";
import { REASONS } from "./labels";

export default async function Dashboard({ searchParams }: { searchParams: FlashParams }) {
  const { admin } = await requireAdmin();
  const { refus } = await searchParams;

  const rows = await db
    .select({
      variantId: schema.variants.id,
      sku: schema.variants.sku,
      stock: schema.variants.stock,
      low: schema.variants.lowStockThreshold,
      active: schema.variants.active,
      productId: schema.products.id,
      product: schema.products.name,
      productActive: schema.products.active,
      priceCents: schema.products.priceCents,
      costCents: schema.products.costCents,
      finish: schema.finishes.name,
    })
    .from(schema.variants)
    .innerJoin(schema.products, eq(schema.variants.productId, schema.products.id))
    .innerJoin(schema.finishes, eq(schema.variants.finishId, schema.finishes.id))
    .orderBy(asc(schema.variants.stock));

  const selling = rows.filter((r) => r.active && r.productActive);
  const out = selling.filter((r) => r.stock <= 0);
  const low = selling.filter((r) => r.stock > 0 && r.stock <= r.low);
  const units = selling.reduce((n, r) => n + r.stock, 0);
  const retailValue = selling.reduce((n, r) => n + r.stock * r.priceCents, 0) / 100;
  const costValue = selling.reduce((n, r) => n + r.stock * (r.costCents ?? 0), 0) / 100;
  const missingCost = new Set(selling.filter((r) => r.costCents === null).map((r) => r.product));

  const recent = await db
    .select({
      at: schema.stockMovements.createdAt,
      delta: schema.stockMovements.delta,
      reason: schema.stockMovements.reason,
      sku: schema.variants.sku,
    })
    .from(schema.stockMovements)
    .innerJoin(schema.variants, eq(schema.stockMovements.variantId, schema.variants.id))
    .orderBy(desc(schema.stockMovements.createdAt))
    .limit(6);

  return (
    <>
      <header className="page-head">
        <h1>Tableau de bord</h1>
        <p className="muted">Bonjour{admin.name ? ` ${admin.name}` : ""}. Vue d&apos;ensemble du catalogue et du stock.</p>
      </header>
      {refus && <p className="flash flash--error">Cette page est réservée au propriétaire du compte.</p>}

      <section className="kpis">
        <div className="kpi">
          <span>Déclinaisons en vente</span>
          <strong>{selling.length}</strong>
        </div>
        <div className="kpi">
          <span>Unités en stock</span>
          <strong>{units}</strong>
        </div>
        <div className="kpi">
          <span>Valeur du stock (prix de vente)</span>
          <strong>{formatCHF(retailValue)}</strong>
        </div>
        {admin.role === "owner" && (
          <div className="kpi">
            <span>Valeur du stock (coût)</span>
            <strong>{missingCost.size ? "—" : formatCHF(costValue)}</strong>
            {missingCost.size > 0 && <small>Coût manquant : {[...missingCost].join(", ")}</small>}
          </div>
        )}
      </section>

      <section className="card">
        <h2>Alertes de stock</h2>
        {out.length === 0 && low.length === 0 ? (
          <p className="muted">Aucune alerte.</p>
        ) : (
          <ul className="alerts">
            {out.map((r) => (
              <li key={r.variantId} className="alert alert--out">
                <strong>Rupture</strong> {r.product} — {r.finish} <code>{r.sku}</code>
                <span className="muted"> · vente bloquée automatiquement</span>
              </li>
            ))}
            {low.map((r) => (
              <li key={r.variantId} className="alert alert--low">
                <strong>Stock faible ({r.stock})</strong> {r.product} — {r.finish} <code>{r.sku}</code>
              </li>
            ))}
          </ul>
        )}
        <Link href="/admin/stock" className="a-btn">
          Gérer le stock
        </Link>
      </section>

      <section className="card">
        <h2>Ventes</h2>
        <p className="muted">
          Chiffre d&apos;affaires, commandes, panier moyen, taux de conversion et produits les plus vendus apparaîtront ici
          dès que le paiement sera en place (étape suivante).
        </p>
      </section>

      <section className="card">
        <h2>Derniers mouvements de stock</h2>
        {recent.length === 0 ? (
          <p className="muted">Aucun mouvement.</p>
        ) : (
          <table className="table">
            <tbody>
              {recent.map((m, i) => (
                <tr key={i}>
                  <td>{m.at.toLocaleString("fr-CH")}</td>
                  <td>
                    <code>{m.sku}</code>
                  </td>
                  <td className={m.delta > 0 ? "pos" : "neg"}>{m.delta > 0 ? `+${m.delta}` : m.delta}</td>
                  <td>{REASONS[m.reason]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
