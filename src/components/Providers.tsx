"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import type { Catalog } from "@/lib/catalog";
import { CartProvider } from "@/lib/cart";
import { FORCE_ANIMATIONS } from "@/lib/motion";
import { CartDrawer } from "./CartDrawer";
import { CatalogProvider } from "./CatalogProvider";

/** Catalogue + panier + préférence d'animation pour toute la boutique. */
export function Providers({ catalog, children }: { catalog: Catalog; children: ReactNode }) {
  return (
    <MotionConfig reducedMotion={FORCE_ANIMATIONS ? "never" : "user"}>
      <CatalogProvider catalog={catalog}>
        <CartProvider>
          {children}
          <CartDrawer />
        </CartProvider>
      </CatalogProvider>
    </MotionConfig>
  );
}
