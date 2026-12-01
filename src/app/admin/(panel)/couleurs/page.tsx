import { asc } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/session";
import { createFinish, updateFinish, updateFinishTranslations } from "../actions";
import { Flash, type FlashParams } from "../Flash";

export default async function FinishesPage({ searchParams }: { searchParams: FlashParams }) {
  await requireAdmin({ owner: true });
  const flash = await searchParams;
  const [collections, finishes] = await Promise.all([
    db.select().from(schema.collections).orderBy(asc(schema.collections.sort)),
    db.select().from(schema.finishes).orderBy(asc(schema.finishes.sort)),
  ]);

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Couleurs</h1>
          <p className="muted">Finitions des collections. Pour proposer une couleur sur un produit, ajoutez-la depuis sa fiche.</p>
        </div>
      </header>
      <Flash {...flash} />

      {collections.map((c) => (
        <section key={c.id} className="card">
          <h2>Collection {c.name}</h2>
          {finishes
            .filter((f) => f.collectionId === c.id)
            .map((f) => (
              <form key={f.id} action={updateFinish} className="finish-row">
                <input type="hidden" name="id" value={f.id} />
                <span className="swatch-dot swatch-dot--lg" style={{ background: f.body, boxShadow: `0 0 0 3px ${f.accent}` }} />
                <label className="field">
                  <span>Nom</span>
                  <input name="name" defaultValue={f.name} required maxLength={40} />
                </label>
                <label className="field">
                  <span>Coque</span>
                  <input name="body" type="color" defaultValue={f.body} />
                </label>
                <label className="field">
                  <span>Détails métal</span>
                  <input name="accent" type="color" defaultValue={f.accent} />
                </label>
                <code className="muted small">{f.id}</code>
                <button className="a-btn" type="submit">
                  Enregistrer
                </button>
              </form>
            ))}
          <details className="tr-block" style={{ marginTop: 12 }}>
            <summary>Traductions de la collection {c.name} et de ses couleurs</summary>
            <form action={updateFinishTranslations} className="form-grid">
              <input type="hidden" name="kind" value="collection" />
              <input type="hidden" name="id" value={c.id} />
              {(["de", "it", "en"] as const).map((l) => (
                <div key={l}>
                  <label className="field">
                    <span>Nom ({l.toUpperCase()})</span>
                    <input name={`name_${l}`} defaultValue={c.translations?.[l]?.name ?? ""} placeholder={c.name} maxLength={40} />
                  </label>
                  <label className="field">
                    <span>Accroche ({l.toUpperCase()})</span>
                    <input name={`tagline_${l}`} defaultValue={c.translations?.[l]?.tagline ?? ""} placeholder={c.tagline} maxLength={200} />
                  </label>
                </div>
              ))}
              <div className="form-actions">
                <button className="a-btn" type="submit">
                  Enregistrer la collection
                </button>
              </div>
            </form>
            {finishes
              .filter((f) => f.collectionId === c.id)
              .map((f) => (
                <form key={f.id} action={updateFinishTranslations} className="finish-row">
                  <input type="hidden" name="kind" value="finish" />
                  <input type="hidden" name="id" value={f.id} />
                  <span className="swatch-dot" style={{ background: f.body }} title={f.name} />
                  {(["de", "it", "en"] as const).map((l) => (
                    <label key={l} className="field">
                      <span>{l.toUpperCase()}</span>
                      <input name={`name_${l}`} defaultValue={f.translations?.[l] ?? ""} placeholder={f.name} maxLength={40} />
                    </label>
                  ))}
                  <button className="a-btn" type="submit">
                    Enregistrer
                  </button>
                </form>
              ))}
          </details>
          <form action={createFinish} className="finish-row finish-row--new">
            <input type="hidden" name="collectionId" value={c.id} />
            <label className="field">
              <span>Identifiant</span>
              <input name="id" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={40} placeholder="vert-sauge" />
            </label>
            <label className="field">
              <span>Nom</span>
              <input name="name" required maxLength={40} placeholder="Vert sauge" />
            </label>
            <label className="field">
              <span>Coque</span>
              <input name="body" type="color" defaultValue="#9caf88" />
            </label>
            <label className="field">
              <span>Détails métal</span>
              <input name="accent" type="color" defaultValue="#d4b17b" />
            </label>
            <button className="a-btn a-btn--gold" type="submit">
              Ajouter
            </button>
          </form>
        </section>
      ))}
    </>
  );
}
