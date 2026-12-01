import Link from "next/link";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/session";
import { isLocale, LOCALE_NAMES, LOCALES } from "@/i18n/config";
import { DICTIONARIES } from "@/i18n/dictionaries";
import { EDITABLE_TEXTS, getPath } from "@/i18n/editable";
import { updateSiteText } from "../actions";
import { Flash } from "../Flash";

/** Textes de la boutique modifiables, langue par langue (vide = texte par défaut) */
export default async function TextsPage({ searchParams }: { searchParams: Promise<{ langue?: string; ok?: string; erreur?: string }> }) {
  await requireAdmin({ owner: true });
  const sp = await searchParams;
  const locale = isLocale(sp.langue) ? sp.langue : "fr";
  const overrides = await db.select().from(schema.siteTexts).where(eq(schema.siteTexts.locale, locale));
  const byKey = new Map(overrides.map((o) => [o.key, o.value]));
  const defaults = DICTIONARIES[locale];

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Textes du site</h1>
          <p className="muted">
            Modifiez les principaux textes de la boutique dans chaque langue. Un champ vidé reprend le texte par défaut (affiché
            en grisé).
          </p>
        </div>
      </header>
      <Flash ok={sp.ok} erreur={sp.erreur} />
      <nav className="lang-tabs" aria-label="Langue">
        {LOCALES.map((l) => (
          <Link key={l} href={`/admin/textes?langue=${l}`} className={`a-btn${l === locale ? " a-btn--gold" : ""}`}>
            {LOCALE_NAMES[l]}
          </Link>
        ))}
      </nav>
      <section className="card">
        {EDITABLE_TEXTS.map((txt) => {
          const current = byKey.get(txt.key) ?? "";
          const fallback = getPath(defaults, txt.key) ?? "";
          return (
            <form key={txt.key} action={updateSiteText} className="text-row">
              <input type="hidden" name="key" value={txt.key} />
              <input type="hidden" name="locale" value={locale} />
              <label className="field">
                <span>
                  {txt.label}
                  {current && <span className="pill pill--ok" style={{ marginLeft: 8 }}>modifié</span>}
                </span>
                {txt.long ? (
                  <textarea name="value" defaultValue={current} placeholder={fallback} rows={3} maxLength={2000} />
                ) : (
                  <input name="value" defaultValue={current} placeholder={fallback} maxLength={300} />
                )}
              </label>
              <button className="a-btn" type="submit">
                Enregistrer
              </button>
            </form>
          );
        })}
      </section>
    </>
  );
}
