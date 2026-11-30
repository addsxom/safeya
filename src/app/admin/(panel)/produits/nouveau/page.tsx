import Link from "next/link";
import { requireAdmin } from "@/lib/admin/session";
import { createProduct } from "../../actions";
import { Flash, type FlashParams } from "../../Flash";

export default async function NewProductPage({ searchParams }: { searchParams: FlashParams }) {
  await requireAdmin();
  const flash = await searchParams;
  return (
    <>
      <header className="page-head">
        <div>
          <Link href="/admin/produits" className="muted small">
            ← Produits
          </Link>
          <h1>Nouveau produit</h1>
          <p className="muted">Le produit est créé masqué : complétez sa fiche et ses couleurs, puis mettez-le en ligne.</p>
        </div>
      </header>
      <Flash {...flash} />
      <form action={createProduct} className="card form-grid">
        <label className="field">
          <span>Identifiant (définitif)</span>
          <input name="id" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={40} placeholder="night-out" />
          <small>Minuscules, chiffres et tirets. L&apos;adresse sera /produits/safeya-identifiant.</small>
        </label>
        <label className="field">
          <span>Nom</span>
          <input name="name" required maxLength={120} placeholder="SAFEYA Night Out" />
        </label>
        <label className="field">
          <span>Gamme</span>
          <select name="line" defaultValue="Coffret">
            <option>Essential</option>
            <option>Connect</option>
            <option>Coffret</option>
          </select>
        </label>
        <label className="field">
          <span>Prix TTC (CHF)</span>
          <input name="price" required inputMode="decimal" placeholder="69.90" />
        </label>
        <div className="form-actions">
          <button className="a-btn a-btn--gold" type="submit">
            Créer
          </button>
        </div>
      </form>
    </>
  );
}
