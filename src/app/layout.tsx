import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import { INTL_LOCALE } from "@/i18n/config";
import { getDict, getLocale } from "@/i18n/server";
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

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDict();
  return { title: t.meta.title, description: t.meta.description };
}

export const viewport: Viewport = {
  themeColor: "#151316",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html
      lang={INTL_LOCALE[locale]}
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
