import type { Metadata } from "next";
import Link from "next/link";
import { hit } from "@/lib/admin/rate-limit";
import { cancelByToken } from "@/lib/orders";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Paiement annulé — SAFEYA", robots: { index: false } };

export default async function CancelledPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  // Jeton secret propre à la commande : libère tout de suite les articles réservés
  if (typeof ref === "string" && /^[A-Za-z0-9_-]{32}$/.test(ref) && hit(`cancel:${ref}`, 3, 10 * 60_000).ok && hit("cancel:global", 200, 10 * 60_000).ok) {
    await cancelByToken(ref);
  }
  return (
    <main className="order-page">
      <div className="container">
        <div className="order-card glass">
          <p className="eyebrow">Paiement</p>
          <h1 className="display h2">Paiement annulé</h1>
          <p className="lead">Aucun montant n&apos;a été débité et votre panier est conservé. Vous pouvez reprendre votre commande quand vous le souhaitez.</p>
          <Link href="/" className="btn btn--gold" style={{ marginTop: 28 }}>
            Retour à la boutique
          </Link>
        </div>
      </div>
    </main>
  );
}
