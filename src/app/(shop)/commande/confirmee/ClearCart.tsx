"use client";

import { useEffect } from "react";
import { useCart } from "@/lib/cart";
import { track } from "@/lib/consent";

/** Vide le panier une fois la commande payée et signale l'achat (aux seuls outils autorisés). */
export function ClearCart({ orderNumber, valueCHF }: { orderNumber?: string; valueCHF?: number }) {
  const { clear } = useCart();
  useEffect(() => {
    clear();
    if (orderNumber) {
      // Une seule fois par commande, même si la page est rechargée
      const key = `safeya-tracked-${orderNumber}`;
      try {
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key, "1");
      } catch {
        /* ignore */
      }
      // Petit délai : les outils autorisés finissent de se charger
      setTimeout(() => track("purchase", { transaction_id: orderNumber, currency: "CHF", value: valueCHF }), 1500);
    }
  }, [clear, orderNumber, valueCHF]);
  return null;
}
