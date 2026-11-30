"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import { CartProvider } from "@/lib/cart";
import { FORCE_ANIMATIONS } from "@/lib/motion";
import { CartDrawer } from "./CartDrawer";

/** Préférence « réduire les animations » respectée partout + panier global. */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion={FORCE_ANIMATIONS ? "never" : "user"}>
      <CartProvider>
        {children}
        <CartDrawer />
      </CartProvider>
    </MotionConfig>
  );
}
