"use client";

import { useEffect } from "react";
import { useCart } from "@/lib/cart";

/** Vide le panier une fois la commande payée. */
export function ClearCart() {
  const { clear } = useCart();
  useEffect(() => clear(), [clear]);
  return null;
}
