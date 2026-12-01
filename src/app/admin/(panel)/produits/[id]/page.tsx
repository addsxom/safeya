import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/session";
import type { Spec } from "@/lib/db/schema";
import { addVariant, updateProduct, updateVariant } from "../../actions";
import { Flash, type FlashParams } from "../../Flash";
import { ProductTranslations } from "./Translations";

const specText = (s: Spec[]) => s.map((x) => `${x.label} | ${x.value}${x.pending ? " | à valider" : ""}`).join("\n");
const money = (cents: number | null) => (cents === null ? "" : (cents / 100).toFixed(2));

export default async function EditProductPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: FlashParams }) {
  const { admin } = await requireAdmin();
  const { id } = await params;
  const flash = await searchParams;

  const product = await db.query.products.findFirst({ where: eq(schema.products.id, id) });
  if (!product) notFound();
  const [variants, finishes, others] = await Promise.all([
    db
      .select({ v: schema.variants, finish: schema.finishes })
      .from(schema.variants)
      .innerJoin(schema.finishes, eq(schema.variants.finishId, schema.finishes.id))
      .where(eq(schema.variants.productId, id))
      .orderBy(asc(schema.finishes.sort)),
    db.select().from(schema.finishes).orderBy(asc(schema.finishes.sort)),
    db.select({ id: schema.products.id, name: schema.products.name }).from(schema.products),
  ]);
  const d = product.details;
  const used = new Set(variants.map((r) => r.v.finishId));
  const available = finishes.filter((f) => !used.has(f.id));

  return (
    <>
      <header className="page-head">
        <div>
          <Link href="/admin/produits" className="muted small">
            ← Produits
          </Link>
          <h1>{product.name}</h1>
          <p className="muted">
            {product.active ? (
              <a href={`/produits/${product.slug}`} target="_blank" rel="noreferrer">
                Voir la fiche en ligne ↗
              </a>
            ) : (
              "Masqué dans la boutique"
            )}
          </p>
        </div>
      </header>
      <Flash {...flash} />

      <form action={updateProduct} className="card">
        <input type="hidden" name="id" value={product.id} />
        <h2>Informations</h2>
        <div className="form-grid">
          <label className="field">
            <span>Nom</span>
            <input name="name" defaultValue={product.name} required maxLength={120} />
          </label>
          <label className="field">
            <span>Adresse de la fiche</span>
            <input name="slug" defaultValue={product.slug} required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={80} />
          </label>
          <label className="field">
            <span>Gamme</span>
            <select name="line" defaultValue={product.line}>
              <option>Essential</option>
              <option>Connect</option>
              <option>Coffret</option>
            </select>
          </label>
          <label className="field">
            <span>Badge (facultatif)</span>
            <input name="badge" defaultValue={product.badge ?? ""} maxLength={40} placeholder="Édition limitée" />
          </label>
          <label className="field">
            <span>Prix TTC (CHF)</span>
            <input name="price" defaultValue={money(product.priceCents)} required inputMode="decimal" />
          </label>
          {admin.role === "owner" && (
            <label className="field">
              <span>Coût de revient (CHF, privé)</span>
              <input name="cost" defaultValue={money(product.costCents)} inputMode="decimal" placeholder="Pour les marges" />
            </label>
          )}
          <label className="field">
            <span>Ordre d&apos;affichage</span>
            <input name="sort" type="number" min={0} max={999} defaultValue={product.sort} />
          </label>
        </div>
        <div className="checks">
          <label>
            <input type="checkbox" name="active" defaultChecked={product.active} /> En ligne dans la boutique
          </label>
          <label>
            <input type="checkbox" name="provisional" defaultChecked={product.provisional} /> Prix et caractéristiques provisoires
          </label>
          <label>
            <input type="checkbox" name="dark" defaultChecked={product.dark} /> Carte sombre sur l&apos;accueil
          </label>
        </div>

        <h2>Textes</h2>
        <label className="field">
          <span>Accroche</span>
          <input name="pitch" defaultValue={product.pitch} maxLength={300} />
        </label>
        <label className="field">
          <span>Description</span>
          <textarea name="description" defaultValue={product.description} rows={4} maxLength={4000} />
        </label>
        <div className="form-grid">
          <label className="field">
            <span>Points forts (un par ligne, 6 max.)</span>
            <textarea name="highlights" defaultValue={d.highlights.join("\n")} rows={4} />
          </label>
          <label className="field">
            <span>Contenu du coffret (un par ligne)</span>
            <textarea name="contents" defaultValue={(d.contents ?? []).join("\n")} rows={4} />
          </label>
        </div>

        <h2>Caractéristiques</h2>
        <p className="muted small">
          Une ligne par caractéristique : <code>Libellé | Valeur</code>. Ajoutez <code>| à valider</code> pour toute valeur non
          encore vérifiée : elle s&apos;affichera comme « en cours de validation ». Ne publiez jamais une performance ou une
          certification non validée.
        </p>
        <div className="form-grid">
          <label className="field">
            <span>Caractéristiques techniques</span>
            <textarea name="specs" defaultValue={specText(d.specs)} rows={6} />
          </label>
          <label className="field">
            <span>Tests de résistance</span>
            <textarea name="tests" defaultValue={specText(d.tests)} rows={6} />
          </label>
          <label className="field">
            <span>Autonomie</span>
            <textarea name="battery" defaultValue={specText(d.battery)} rows={3} />
          </label>
          <label className="field">
            <span>Matériaux (un par ligne)</span>
            <textarea name="materials" defaultValue={d.materials.join("\n")} rows={3} />
          </label>
          <label className="field">
            <span>Instructions d&apos;utilisation (une étape par ligne)</span>
            <textarea name="usage" defaultValue={d.usage.join("\n")} rows={5} />
          </label>
          <div>
            <label className="field">
              <span>Packaging</span>
              <textarea name="packaging" defaultValue={d.packaging} rows={2} />
            </label>
            <label className="field">
              <span>Garantie</span>
              <textarea name="warranty" defaultValue={d.warranty} rows={2} />
            </label>
          </div>
        </div>

        <h2>Produits complémentaires</h2>
        <div className="checks">
          {others
            .filter((o) => o.id !== product.id)
            .map((o) => (
              <label key={o.id}>
                <input type="checkbox" name="related" value={o.id} defaultChecked={d.related.includes(o.id)} /> {o.name}
              </label>
            ))}
        </div>

        <div className="form-actions sticky-actions">
          <button className="a-btn a-btn--gold" type="submit">
            Enregistrer
          </button>
        </div>
      </form>

      <ProductTranslations
        id={product.id}
        fr={{ name: product.name, badge: product.badge, pitch: product.pitch, description: product.description, details: d }}
        translations={product.translations ?? {}}
      />

      <section className="card">
        <h2>Couleurs, références et visuels</h2>
        <p className="muted small">
          Images : PNG détouré déposé dans <code>public/produits/…</code> (ex. <code>/produits/essential/ivoire-face.png</code>).
          Le stock se gère dans l&apos;onglet Stock, pour garder la trace de chaque mouvement.
        </p>
        {variants.map(({ v, finish }) => (
          <form key={v.id} action={updateVariant} className="variant-row">
            <input type="hidden" name="variantId" value={v.id} />
            <span className="swatch-dot" style={{ background: finish.body }} title={finish.name} />
            <div className="variant-name">
              <strong>{finish.name}</strong>
              <span className="muted small">Stock : {v.stock}</span>
            </div>
            <label className="field">
              <span>Référence</span>
              <input name="sku" defaultValue={v.sku} required maxLength={40} />
            </label>
            <label className="field">
              <span>Alerte si stock ≤</span>
              <input name="lowStockThreshold" type="number" min={0} defaultValue={v.lowStockThreshold} />
            </label>
            <label className="field">
              <span>Image de face</span>
              <input name="imageFront" defaultValue={v.imageFront ?? ""} placeholder={`/produits/${product.id}/${finish.id}-face.png`} />
            </label>
            <label className="field">
              <span>Image de profil</span>
              <input name="imageSide" defaultValue={v.imageSide ?? ""} placeholder={`/produits/${product.id}/${finish.id}-profil.png`} />
            </label>
            <label className="check-inline">
              <input type="checkbox" name="active" defaultChecked={v.active} /> En vente
            </label>
            <button className="a-btn" type="submit">
              Enregistrer
            </button>
          </form>
        ))}
        {available.length > 0 && (
          <form action={addVariant} className="inline-form">
            <input type="hidden" name="productId" value={product.id} />
            <select name="finishId" aria-label="Couleur à ajouter">
              {available.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <button className="a-btn" type="submit">
              Ajouter cette couleur
            </button>
          </form>
        )}
      </section>
    </>
  );
}
