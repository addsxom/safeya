import type { Metadata } from "next";
import { CookieSettingsLink } from "@/components/CookieSettingsLink";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Cookies — SAFEYA" };

export default function Cookies() {
  return (
    <LegalPage title="Cookies et traceurs" updated="30 novembre 2026">
      <p>
        Par défaut, seuls les éléments nécessaires au fonctionnement du site sont utilisés. Les outils de mesure et de
        publicité ne sont chargés qu&apos;après votre accord, que vous pouvez retirer à tout moment.
      </p>
      <p>
        <CookieSettingsLink />
      </p>

      <h2>Nécessaires (toujours actifs)</h2>
      <ul>
        <li>Panier et préférences : enregistrés dans votre navigateur (stockage local), jamais transmis à des tiers.</li>
        <li>Votre choix de consentement : conservé 6 mois.</li>
        <li>Paiement : cookies de Stripe sur la page de paiement sécurisée.</li>
      </ul>

      <h2>Mesure d&apos;audience (avec accord)</h2>
      <ul>
        <li>Google Analytics 4 : fréquentation et parcours d&apos;achat, adresse IP anonymisée.</li>
      </ul>

      <h2>Marketing (avec accord)</h2>
      <ul>
        <li>Meta Pixel (Instagram, Facebook) et TikTok Pixel : mesure de l&apos;efficacité de nos publicités.</li>
      </ul>

      <h2>Provenance des visites</h2>
      <p>
        Lorsque vous arrivez via un lien de campagne ou un QR code, la source de la campagne (sans donnée personnelle) est
        associée à votre commande pour savoir quelles actions fonctionnent.
      </p>
    </LegalPage>
  );
}
