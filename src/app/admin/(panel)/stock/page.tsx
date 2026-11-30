import { asc, desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/session";
import { addStockMovement } from "../actions";
import { Flash, type FlashParams } from "../Flash";
import { REASONS } from "../labels";

export default async function StockPage({ searchParams }: { searchParams: FlashParams }) {
  await requireAdmin();
  const flash = await searchParams;

  const rows = await db
    .select({ v: schema.variants, product: schema.products.name, finish: schema.finishes })
    .from(schema.variants)
    .innerJoin(schema.products, eq(schema.variants.productId, schema.products.id))
    .innerJoin(schema.finishes, eq(schema.variants.finishId, schema.finishes.id))
    .orderBy(asc(schema.products.sort), asc(schema.finishes.sort));

  const history = await db
    .select({
      m: schema.stockMovements,
      sku: schema.variants.sku,
      admin: schema.adminUsers.email,
    })
    .from(schema.stockMovements)
    .innerJoin(schema.variants, eq(schema.stockMovements.variantId, schema.variants.id))
    .leftJoin(schema.adminUsers, eq(schema.stockMovements.adminId, schema.adminUsers.id))
    .orderBy(desc(schema.stockMovements.createdAt))
    .limit(40);

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Stock</h1>
          <p className="muted">
            Chaque entrée ou sortie est tracée avec son motif et son lot. Une déclinaison à 0 est automatiquement
            indisponible à la vente.
          </p>
        </div>
        <div className="head-actions">
          <a className="a-btn" href="/admin/export/stock">
            Exporter le stock (CSV)
          </a>
          <a className="a-btn" href="/admin/export/mouvements">
            Exporter les mouvements (CSV)
          </a>
        </div>
      </header>
      <Flash {...flash} />

      <section className="card">
        <h2>Niveaux de stock</h2>
        <table className="table">
          <thead>
            <tr>
              <th>Produit</th>
              <th>Référence</th>
              <th>Stock</th>
              <th>Mouvement</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ v, product, finish }) => {
              const tone = v.stock <= 0 ? "out" : v.stock <= v.lowStockThreshold ? "low" : "ok";
              return (
                <tr key={v.id} className={v.active ? undefined : "row-muted"}>
                  <td>
                    <span className="swatch-dot" style={{ background: finish.body }} /> {product} — {finish.name}
                    {!v.active && <span className="muted small"> (hors vente)</span>}
                  </td>
                  <td>
                    <code>{v.sku}</code>
                  </td>
                  <td>
                    <span className={`pill pill--${tone}`}>{v.stock}</span>
                  </td>
                  <td>
                    <form action={addStockMovement} className="move-form">
                      <input type="hidden" name="variantId" value={v.id} />
                      <input type="hidden" name="back" value="/admin/stock" />
                      <select name="direction" aria-label="Sens" defaultValue="in">
                        <option value="in">+ Entrée</option>
                        <option value="out">− Sortie</option>
                      </select>
                      <input name="quantity" type="number" min={1} defaultValue={1} aria-label="Quantité" required />
                      <select name="reason" aria-label="Motif" defaultValue="restock">
                        {Object.entries(REASONS).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                      <input name="lot" placeholder="Lot" maxLength={60} aria-label="Numéro de lot" />
                      <input name="note" placeholder="Note" maxLength={300} aria-label="Note" />
                      <button className="a-btn" type="submit">
                        Valider
                      </button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="card">
        <h2>Historique récent</h2>
        <table className="table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Référence</th>
              <th>Quantité</th>
              <th>Motif</th>
              <th>Lot</th>
              <th>Note</th>
              <th>Par</th>
            </tr>
          </thead>
          <tbody>
            {history.map(({ m, sku, admin }) => (
              <tr key={m.id}>
                <td>{m.createdAt.toLocaleString("fr-CH")}</td>
                <td>
                  <code>{sku}</code>
                </td>
                <td className={m.delta > 0 ? "pos" : "neg"}>{m.delta > 0 ? `+${m.delta}` : m.delta}</td>
                <td>{REASONS[m.reason]}</td>
                <td>{m.lot ?? "—"}</td>
                <td>{m.note ?? ""}</td>
                <td className="muted small">{admin ?? "système"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <p className="muted small">
        À venir : inventaire des emballages et des accessoires de coffrets, et liaison avec un prestataire logistique.
      </p>
    </>
  );
}
