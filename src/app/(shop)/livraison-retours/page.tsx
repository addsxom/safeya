import type { Metadata } from "next";
import { LegalPage, Todo } from "@/components/LegalPage";
import { formatCHF } from "@/lib/catalog";
import { loadShipping } from "@/lib/catalog-server";

export const metadata: Metadata = { title: "Livraison et retours — SAFEYA" };

export default async function LivraisonRetours() {
  const s = await loadShipping();
  return (
    <LegalPage title="Livraison et retours" updated="30 novembre 2026">
      <h2>Livraison</h2>
      <p>Livraison en {s.country} uniquement pour le lancement.</p>
      <ul>
        {s.options.map((o) => (
          <li key={o.id}>
            {o.name} : {formatCHF(o.priceCHF)} — {o.delay}
          </li>
        ))}
        <li>Livraison standard offerte dès {formatCHF(s.freeFromCHF)} d&apos;achat.</li>
      </ul>
      <p>Un e-mail avec le numéro de suivi est envoyé dès l&apos;expédition.</p>

      <h2>Retours</h2>
      <p>
        <Todo>délai de retour (ex. 14 jours après réception), conditions (produit non utilisé, emballage d&apos;origine), frais
        de retour à la charge de…</Todo>
      </p>
      <p>
        Pour un retour : <Todo>procédure (e-mail, formulaire, étiquette…)</Todo>. Le remboursement est effectué sur le moyen de
        paiement utilisé, dans un délai de <Todo>X</Todo> jours après réception et contrôle du produit.
      </p>

      <h2>Produit défectueux</h2>
      <p>
        <Todo>procédure de service après-vente et de garantie</Todo>
      </p>
    </LegalPage>
  );
}
