import type { Metadata } from "next";
import Link from "next/link";
import { confirmAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Newsletter — SAFEYA", robots: { index: false }, referrer: "no-referrer" };

export default async function ConfirmPage({ searchParams }: { searchParams: Promise<{ t?: string; etat?: string }> }) {
  const { t, etat } = await searchParams;
  const token = typeof t === "string" && /^[A-Za-z0-9_-]{43}$/.test(t) ? t : null;
  return (
    <main className="order-page">
      <div className="container">
        <div className="order-card glass">
          <p className="eyebrow">Newsletter</p>
          {etat === "ok" ? (
            <>
              <h1 className="display h2">Inscription confirmée.</h1>
              <p className="lead">Merci ! Pas plus d&apos;un e-mail par mois. Chaque e-mail contient un lien de désinscription.</p>
            </>
          ) : etat === "invalide" || !token ? (
            <>
              <h1 className="display h2">Lien invalide ou expiré.</h1>
              <p className="lead">Réinscrivez-vous depuis le site pour recevoir un nouveau lien.</p>
            </>
          ) : (
            <form action={confirmAction}>
              <input type="hidden" name="t" value={token} />
              <h1 className="display h2">Confirmer votre inscription</h1>
              <p className="lead">Recevoir les nouvelles de SAFEYA : lancement, éditions limitées, actions SAFEYA Together.</p>
              <button className="btn btn--gold" type="submit" style={{ marginTop: 24 }}>
                Je confirme mon inscription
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
