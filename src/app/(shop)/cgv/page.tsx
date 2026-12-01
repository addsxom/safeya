import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Todo } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Conditions générales de vente — SAFEYA" };

export default function Cgv() {
  return (
    <LegalPage title="Conditions générales de vente" updated="30 novembre 2026">
      <h2>1. Champ d&apos;application</h2>
      <p>
        Les présentes conditions régissent les ventes conclues sur ce site entre <Todo>raison sociale</Todo> (« SAFEYA ») et
        toute personne passant commande (« le client »). Le droit suisse est applicable.
      </p>

      <h2>2. Produits</h2>
      <p>
        Les caractéristiques des produits sont décrites sur leur fiche. Les valeurs indiquées « en cours de validation » ne
        constituent pas un engagement. Les photographies sont aussi fidèles que possible. Les produits SAFEYA aident à
        attirer l&apos;attention et ne remplacent pas les services de secours.
      </p>

      <h2>3. Prix</h2>
      <p>
        Les prix sont indiqués en francs suisses (CHF), <Todo>TVA incluse / non assujetti à la TVA</Todo>. Les frais de
        livraison sont indiqués avant le paiement. SAFEYA peut modifier ses prix à tout moment ; le prix applicable est celui
        affiché lors de la commande.
      </p>

      <h2>4. Commande et conclusion du contrat</h2>
      <p>
        La commande est ferme une fois le paiement validé. Le contrat est conclu à la réception de l&apos;e-mail de
        confirmation. SAFEYA peut refuser une commande en cas de motif légitime (stock épuisé, erreur manifeste de prix, suspicion
        de fraude) ; le montant payé est alors intégralement remboursé.
      </p>

      <h2>5. Paiement</h2>
      <p>
        Le paiement s&apos;effectue en ligne via Stripe (cartes, TWINT, Apple Pay, Google Pay selon disponibilité). Les données
        de paiement sont traitées exclusivement par Stripe.
      </p>

      <h2>6. Livraison</h2>
      <p>
        Livraison en Suisse uniquement. Délais et tarifs : voir <Link href="/livraison-retours">Livraison & retours</Link>.
        Les risques passent au client à la remise du colis. <Todo>règle en cas de colis perdu ou endommagé</Todo>
      </p>

      <h2>7. Retours et droit de rétractation</h2>
      <p>
        Le droit suisse ne prévoit pas de droit de rétractation général pour les achats en ligne. SAFEYA accorde{" "}
        <Todo>délai de retour volontaire, ex. 14 jours, et conditions (produit non utilisé, emballage d&apos;origine…)</Todo>.
        Les clients résidant dans l&apos;Union européenne bénéficient en outre des droits prévus par leur législation si les
        ventes y sont ouvertes.
      </p>

      <h2>8. Garantie</h2>
      <p>
        <Todo>durée et étendue de la garantie (la garantie légale du Code des obligations peut être aménagée par contrat ; à
        définir avec un juriste)</Todo>
      </p>

      <h2>9. Responsabilité</h2>
      <p>
        <Todo>limitation de responsabilité, dans les limites autorisées par la loi</Todo>. SAFEYA ne garantit pas
        l&apos;intervention de tiers lors du déclenchement d&apos;une alarme.
      </p>

      <h2>10. Données personnelles</h2>
      <p>
        Voir la <Link href="/confidentialite">politique de confidentialité</Link>.
      </p>

      <h2>11. Litiges</h2>
      <p>
        For juridique : <Todo>lieu du siège</Todo>, sous réserve des fors impératifs prévus pour les consommateurs.
      </p>
    </LegalPage>
  );
}
