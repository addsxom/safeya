import type { Metadata } from "next";
import Link from "next/link";
import { unsubscribeAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Désinscription — SAFEYA", robots: { index: false }, referrer: "no-referrer" };

export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ t?: string; etat?: string }> }) {
  const { t, etat } = await searchParams;
  const token = typeof t === "string" && /^[A-Za-z0-9_-]{43}$/.test(t) ? t : null;
  return (
    <main className="order-page">
      <div className="container">
        <div className="order-card glass">
          <p className="eyebrow">Newsletter</p>
          {etat === "ok" ? (
            <h1 className="display h2">Vous êtes désinscrit.</h1>
          ) : etat === "invalide" || !token ? (
            <h1 className="display h2">Lien de désinscription non reconnu.</h1>
          ) : (
            <form action={unsubscribeAction}>
              <input type="hidden" name="t" value={token} />
              <h1 className="display h2">Ne plus recevoir nos e-mails ?</h1>
              <button className="btn btn--gold" type="submit" style={{ marginTop: 24 }}>
                Me désinscrire
              </button>
            </form>
          )}
          <p style={{ marginTop: 28 }}>
            <Link href="/">Retour à la boutique</Link>
          </p>
        </div>
      </div>
    </main>
  );
}
