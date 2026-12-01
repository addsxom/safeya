"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import { I18nProvider } from "@/i18n/client";
import type { Locale } from "@/i18n/config";
import type { Dict } from "@/i18n/dictionaries/fr";
import type { Catalog } from "@/lib/catalog";
import { CartProvider } from "@/lib/cart";
import { FORCE_ANIMATIONS } from "@/lib/motion";
import { CartDrawer } from "./CartDrawer";
import { CatalogProvider } from "./CatalogProvider";

/** Langue, catalogue, panier et préférence d'animation pour toute la boutique. */
export function Providers({ catalog, locale, dict, children }: { catalog: Catalog; locale: Locale; dict: Dict; children: ReactNode }) {
  return (
    <MotionConfig reducedMotion={FORCE_ANIMATIONS ? "never" : "user"}>
      <I18nProvider locale={locale} dict={dict}>
        <CatalogProvider catalog={catalog}>
          <CartProvider>
            {children}
            <CartDrawer />
          </CartProvider>
        </CatalogProvider>
      </I18nProvider>
    </MotionConfig>
  );
}
