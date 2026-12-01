import type { Metadata } from "next";
import { LegalPage, Todo } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Mentions légales — SAFEYA" };

export default function MentionsLegales() {
  return (
    <LegalPage title="Mentions légales" updated="30 novembre 2026">
      <h2>Éditeur du site</h2>
      <p>
        <Todo>raison sociale et forme juridique (entreprise individuelle, Sàrl, SA…)</Todo>
        <br />
        <Todo>adresse postale complète</Todo>
        <br />
        Numéro IDE : <Todo>CHE-xxx.xxx.xxx</Todo> · Numéro TVA : <Todo>si assujetti</Todo>
        <br />
        Contact : <Todo>adresse e-mail de contact</Todo> · <Todo>téléphone (facultatif)</Todo>
      </p>
      <p>
        La loi suisse contre la concurrence déloyale (LCD, art. 3 al. 1 let. s) impose aux sites de vente en ligne
        d&apos;indiquer clairement leur identité et une adresse de contact, y compris électronique.
      </p>

      <h2>Responsable de la publication</h2>
      <p>
        <Todo>nom de la personne responsable</Todo>
      </p>

      <h2>Hébergement</h2>
      <p>
        <Todo>nom et adresse de l&apos;hébergeur du site et de la base de données</Todo>
      </p>

      <h2>Paiements</h2>
      <p>Les paiements sont traités par Stripe. SAFEYA ne reçoit ni ne conserve aucune donnée de carte bancaire.</p>

      <h2>Propriété intellectuelle</h2>
      <p>
        La marque SAFEYA, les textes, visuels et éléments graphiques du site sont protégés. Toute reproduction sans
        autorisation est interdite. <Todo>numéro d&apos;enregistrement de la marque si déposée (IPI)</Todo>
      </p>

      <h2>Sécurité des personnes</h2>
      <p>
        Les produits SAFEYA aident à attirer l&apos;attention ; ils ne remplacent en aucun cas les services de secours.
        En cas d&apos;urgence en Suisse : 117 (police), 144 (ambulance), 118 (pompiers), 112 (numéro d&apos;urgence européen).
      </p>
    </LegalPage>
  );
}
