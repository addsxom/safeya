import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import { FORCE_ANIMATIONS } from "@/lib/motion";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SAFEYA — Ta liberté n'a pas d'heure.",
  description:
    "SAFEYA, marque suisse d'accessoires de sécurité personnelle élégants. Alarmes Essential et Connect, coffrets cadeaux et mouvement solidaire SAFEYA Together.",
};

export const viewport: Viewport = {
  themeColor: "#151316",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="fr-CH"
      className={`${cormorant.variable} ${manrope.variable}${FORCE_ANIMATIONS ? "" : " respect-reduced-motion"}`}
    >
      <head>
        {/* Le site est déjà sombre : demande aux extensions de mode sombre (Dark Reader) de ne pas le modifier.
            Placé ici et non dans `metadata`, qui est injecté après le premier rendu. */}
        <meta name="darkreader-lock" />
      </head>
      <body>{children}</body>
    </html>
  );
}
