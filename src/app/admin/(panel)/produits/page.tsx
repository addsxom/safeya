import Link from "next/link";
import { asc } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/session";
import { formatCHF } from "@/lib/catalog";
import { Flash, type FlashParams } from "../Flash";

export default async function ProductsPage({ searchParams }: { searchParams: FlashParams }) {
  const { admin } = await requireAdmin();
  const flash = await searchParams;
  const [products, variants] = await Promise.all([
    db.select().from(schema.products).orderBy(asc(schema.products.sort), asc(schema.products.name)),
    db.select().from(schema.variants),
  ]);

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Produits</h1>
          <p className="muted">Prix, textes, couleurs et visibilité dans la boutique.</p>
        </div>
        <Link href="/admin/produits/nouveau" className="a-btn a-btn--gold">
          Nouveau produit
        </Link>
      </header>
      <Flash {...flash} />
      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Produit</th>
              <th>Gamme</th>
              <th>Prix</th>
              {admin.role === "owner" && <th>Marge estimée</th>}
              <th>Couleurs</th>
              <th>Stock</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => {
              const pv = variants.filter((v) => v.productId === p.id && v.active);
              const stock = pv.reduce((n, v) => n + v.stock, 0);
              const margin = p.costCents !== null ? (p.priceCents - p.costCents) / 100 : null;
              return (
                <tr key={p.id}>
                  <td>
                    <Link href={`/admin/produits/${p.id}`} className="strong-link">
                      {p.name}
                    </Link>
                    <div className="muted small">/{p.slug}</div>
                  </td>
                  <td>{p.line}</td>
                  <td>
                    {formatCHF(p.priceCents / 100)}
                    {p.provisional && <div className="muted small">provisoire</div>}
                  </td>
                  {admin.role === "owner" && (
                    <td>
                      {margin === null ? (
                        <span className="muted">coût à saisir</span>
                      ) : (
                        <>
                          {formatCHF(margin)} <span className="muted small">({Math.round((margin / (p.priceCents / 100)) * 100)} %)</span>
                        </>
                      )}
                    </td>
                  )}
                  <td>{pv.length}</td>
                  <td>{stock}</td>
                  <td>{p.active ? <span className="pill pill--ok">En ligne</span> : <span className="pill">Masqué</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
