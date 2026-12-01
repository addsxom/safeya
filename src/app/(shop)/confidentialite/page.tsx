import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Todo } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Politique de confidentialité — SAFEYA" };

export default function Confidentialite() {
  return (
    <LegalPage title="Politique de confidentialité" updated="30 novembre 2026">
      <p>
        Cette politique explique quelles données SAFEYA traite et pourquoi, conformément à la loi fédérale sur la protection des
        données (nLPD) et, pour les visiteurs de l&apos;Union européenne, au RGPD.
      </p>

      <h2>Responsable du traitement</h2>
      <p>
        <Todo>raison sociale, adresse</Todo> — contact : <Todo>e-mail dédié à la protection des données</Todo>
      </p>

      <h2>Données traitées</h2>
      <ul>
        <li>
          <strong>Commandes</strong> : nom, adresse de livraison, e-mail, téléphone, articles achetés, montants. But : exécuter
          la commande, la livraison, le service client et les obligations comptables.
        </li>
        <li>
          <strong>Paiement</strong> : traité par Stripe. SAFEYA ne voit ni ne conserve vos données de carte.
        </li>
        <li>
          <strong>Newsletter</strong> : adresse e-mail, uniquement après confirmation de votre part (double inscription).
          Désinscription en un clic dans chaque e-mail.
        </li>
        <li>
          <strong>Relance de panier</strong> : un seul rappel après un paiement non finalisé, uniquement si vous êtes inscrit et
          confirmé à la newsletter (désinscription en un clic).
        </li>
        <li>
          <strong>Avis clients</strong> : une semaine après l&apos;expédition, un seul e-mail vous invite à donner votre avis
          sur les produits reçus (intérêt légitime : informer les autres acheteurs). Si vous déposez un avis, il est publié
          après vérification avec votre prénom et l&apos;initiale saisis ; vous pouvez demander sa suppression à tout moment.
        </li>
        <li>
          <strong>Mesure d&apos;audience et publicité</strong> : uniquement avec votre accord (voir{" "}
          <Link href="/cookies">cookies</Link>).
        </li>
        <li>
          <strong>Aucune donnée de localisation</strong> n&apos;est collectée par la boutique. Les fonctions connectées des
          produits feront l&apos;objet d&apos;une information distincte.
        </li>
      </ul>

      <h2>Destinataires et sous-traitants</h2>
      <p>
        Stripe (paiement), <Todo>hébergeur</Todo>, <Todo>service d&apos;envoi d&apos;e-mails</Todo>, transporteurs (La Poste…)
        pour la livraison, et, avec votre accord, Google, Meta et TikTok. Certains sont situés hors de Suisse ; les transferts
        sont encadrés par <Todo>garanties appropriées : décision d&apos;adéquation, clauses contractuelles types…</Todo>.
      </p>

      <h2>Durée de conservation</h2>
      <p>
        Données de commande : 10 ans (obligation comptable suisse). Newsletter : jusqu&apos;à désinscription.{" "}
        <Todo>autres durées</Todo>
      </p>

      <h2>Vos droits</h2>
      <p>
        Vous pouvez demander l&apos;accès, la rectification ou l&apos;effacement de vos données, et vous opposer à leur
        traitement, en écrivant à <Todo>e-mail de contact</Todo>. Vous pouvez aussi saisir le Préposé fédéral à la protection
        des données et à la transparence (PFPDT).
      </p>
    </LegalPage>
  );
}
