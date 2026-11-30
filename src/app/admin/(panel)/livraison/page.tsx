import { requireAdmin } from "@/lib/admin/session";
import { loadShipping } from "@/lib/catalog-server";
import { updateShipping } from "../actions";
import { Flash, type FlashParams } from "../Flash";

export default async function ShippingPage({ searchParams }: { searchParams: FlashParams }) {
  await requireAdmin({ owner: true });
  const flash = await searchParams;
  const s = await loadShipping();
  const std = s.options.find((o) => o.id === "standard");
  const prio = s.options.find((o) => o.id === "priority");

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Livraison</h1>
          <p className="muted">Tarifs affichés dans le panier et sur les fiches produits ({s.country}).</p>
        </div>
      </header>
      <Flash {...flash} />
      <form action={updateShipping} className="card">
        <div className="form-grid">
          <label className="field">
            <span>Livraison offerte dès (CHF)</span>
            <input name="freeFrom" defaultValue={s.freeFromCHF.toFixed(2)} required inputMode="decimal" />
          </label>
        </div>
        <h2>Livraison standard</h2>
        <div className="form-grid">
          <label className="field">
            <span>Prix (CHF)</span>
            <input name="standardPrice" defaultValue={std?.priceCHF.toFixed(2)} required inputMode="decimal" />
          </label>
          <label className="field">
            <span>Délai affiché</span>
            <input name="standardDelay" defaultValue={std?.delay} required maxLength={60} />
          </label>
        </div>
        <h2>Livraison prioritaire</h2>
        <div className="form-grid">
          <label className="field">
            <span>Prix (CHF)</span>
            <input name="priorityPrice" defaultValue={prio?.priceCHF.toFixed(2)} required inputMode="decimal" />
          </label>
          <label className="field">
            <span>Délai affiché</span>
            <input name="priorityDelay" defaultValue={prio?.delay} required maxLength={60} />
          </label>
        </div>
        <div className="form-actions">
          <button className="a-btn a-btn--gold" type="submit">
            Enregistrer
          </button>
        </div>
        <p className="muted small">
          À venir avec les commandes : retrait sur rendez-vous, étiquettes d&apos;expédition, numéros de suivi et API des
          transporteurs.
        </p>
      </form>
    </>
  );
}
