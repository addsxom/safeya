import type { Metadata } from "next";
import Link from "next/link";
import { getDict } from "@/i18n/server";
import { unsubscribeAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Newsletter — SAFEYA", robots: { index: false }, referrer: "no-referrer" };

export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ t?: string; etat?: string }> }) {
  const d = await getDict();
  const N = d.newsletterPages;
  const { t, etat } = await searchParams;
  const token = typeof t === "string" && /^[A-Za-z0-9_-]{43}$/.test(t) ? t : null;
  return (
    <main className="order-page">
      <div className="container">
        <div className="order-card glass">
          <p className="eyebrow">{d.newsletter.eyebrow}</p>
          {etat === "ok" ? (
            <h1 className="display h2">{N.unsubDone}</h1>
          ) : etat === "invalide" || !token ? (
            <h1 className="display h2">{N.unsubInvalid}</h1>
          ) : (
            <form action={unsubscribeAction}>
              <input type="hidden" name="t" value={token} />
              <h1 className="display h2">{N.unsubAsk}</h1>
              <button className="btn btn--gold" type="submit" style={{ marginTop: 24 }}>
                {N.unsubBtn}
              </button>
            </form>
          )}
          <p style={{ marginTop: 28 }}>
            <Link href="/">{d.common.backToShop}</Link>
          </p>
        </div>
      </div>
    </main>
  );
}
