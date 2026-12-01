import type { Metadata } from "next";
import Link from "next/link";
import { getDict } from "@/i18n/server";
import { hit } from "@/lib/admin/rate-limit";
import { cancelByToken } from "@/lib/orders";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDict();
  return { title: `${t.order.cancelledTitle} — SAFEYA`, robots: { index: false } };
}

export default async function CancelledPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const t = await getDict();
  const { ref } = await searchParams;
  // Jeton secret propre à la commande : libère tout de suite les articles réservés
  if (typeof ref === "string" && /^[A-Za-z0-9_-]{32}$/.test(ref) && hit(`cancel:${ref}`, 3, 10 * 60_000).ok && hit("cancel:global", 200, 10 * 60_000).ok) {
    await cancelByToken(ref);
  }
  return (
    <main className="order-page">
      <div className="container">
        <div className="order-card glass">
          <p className="eyebrow">{t.order.eyebrowPayment}</p>
          <h1 className="display h2">{t.order.cancelledTitle}</h1>
          <p className="lead">{t.order.cancelledLead}</p>
          <Link href="/" className="btn btn--gold" style={{ marginTop: 28 }}>
            {t.common.backToShop}
          </Link>
        </div>
      </div>
    </main>
  );
}
