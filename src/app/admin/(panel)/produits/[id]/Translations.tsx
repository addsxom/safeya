import type { ProductDetails, ProductTranslation, Spec } from "@/lib/db/schema";
import { updateProductTranslation } from "../../actions";

const LANGS = [
  { id: "de", label: "Allemand" },
  { id: "it", label: "Italien" },
  { id: "en", label: "Anglais" },
] as const;

const specText = (s?: Spec[]) => (s ?? []).map((x) => `${x.label} | ${x.value}${x.pending ? " | à valider" : ""}`).join("\n");

/**
 * Traductions d'une fiche produit. Chaque champ laissé vide reprend le texte français :
 * le français sert d'aide à la saisie (texte grisé).
 */
export function ProductTranslations({
  id,
  fr,
  translations,
}: {
  id: string;
  fr: { name: string; badge: string | null; pitch: string; description: string; details: ProductDetails };
  translations: Partial<Record<string, ProductTranslation>>;
}) {
  return (
    <section className="card">
      <h2>Traductions</h2>
      <p className="muted small">
        Un champ vide affiche le texte français. Les traductions ont été préparées pour le lancement : faites-les relire par une
        personne de langue maternelle. Les valeurs « à valider » doivent rester signalées dans chaque langue.
      </p>
      {LANGS.map((l) => {
        const tr = translations[l.id] ?? {};
        const d = tr.details ?? {};
        return (
          <details key={l.id} className="tr-block" id={`trad-${l.id}`}>
            <summary>
              {l.label} <span className="muted small">{tr.pitch ? "· traduit" : "· à traduire"}</span>
            </summary>
            <form action={updateProductTranslation}>
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="locale" value={l.id} />
              <div className="form-grid">
                <label className="field">
                  <span>Nom</span>
                  <input name="name" defaultValue={tr.name ?? ""} placeholder={fr.name} maxLength={120} />
                </label>
                <label className="field">
                  <span>Badge</span>
                  <input name="badge" defaultValue={tr.badge ?? ""} placeholder={fr.badge ?? ""} maxLength={40} />
                </label>
              </div>
              <label className="field">
                <span>Accroche</span>
                <input name="pitch" defaultValue={tr.pitch ?? ""} placeholder={fr.pitch} maxLength={300} />
              </label>
              <label className="field">
                <span>Description</span>
                <textarea name="description" defaultValue={tr.description ?? ""} placeholder={fr.description} rows={3} />
              </label>
              <div className="form-grid">
                <label className="field">
                  <span>Points forts</span>
                  <textarea name="highlights" defaultValue={(d.highlights ?? []).join("\n")} placeholder={fr.details.highlights.join("\n")} rows={3} />
                </label>
                <label className="field">
                  <span>Contenu du coffret</span>
                  <textarea name="contents" defaultValue={(d.contents ?? []).join("\n")} placeholder={(fr.details.contents ?? []).join("\n")} rows={3} />
                </label>
                <label className="field">
                  <span>Caractéristiques (Libellé | Valeur | à valider)</span>
                  <textarea name="specs" defaultValue={specText(d.specs)} placeholder={specText(fr.details.specs)} rows={5} />
                </label>
                <label className="field">
                  <span>Tests</span>
                  <textarea name="tests" defaultValue={specText(d.tests)} placeholder={specText(fr.details.tests)} rows={5} />
                </label>
                <label className="field">
                  <span>Autonomie</span>
                  <textarea name="battery" defaultValue={specText(d.battery)} placeholder={specText(fr.details.battery)} rows={3} />
                </label>
                <label className="field">
                  <span>Matériaux</span>
                  <textarea name="materials" defaultValue={(d.materials ?? []).join("\n")} placeholder={fr.details.materials.join("\n")} rows={3} />
                </label>
                <label className="field">
                  <span>Utilisation</span>
                  <textarea name="usage" defaultValue={(d.usage ?? []).join("\n")} placeholder={fr.details.usage.join("\n")} rows={4} />
                </label>
                <div>
                  <label className="field">
                    <span>Packaging</span>
                    <textarea name="packaging" defaultValue={d.packaging ?? ""} placeholder={fr.details.packaging} rows={2} />
                  </label>
                  <label className="field">
                    <span>Garantie</span>
                    <textarea name="warranty" defaultValue={d.warranty ?? ""} placeholder={fr.details.warranty} rows={2} />
                  </label>
                </div>
              </div>
              <div className="form-actions">
                <button className="a-btn a-btn--gold" type="submit">
                  Enregistrer ({l.label.toLowerCase()})
                </button>
              </div>
            </form>
          </details>
        );
      })}
    </section>
  );
}
