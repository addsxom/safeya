"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useCatalog } from "@/components/CatalogProvider";
import { MAX_PER_LINE, type Product } from "./catalog";
import { track } from "./consent";
import { prefersReducedMotion } from "./motion";

export type CartLine = { productId: string; finishId: string; qty: number };

type Flight = { id: number; x: number; y: number; color: string };

type CartCtx = {
  lines: CartLine[];
  count: number;
  subtotal: number;
  shippingCost: number;
  remainingForFree: number;
  isOpen: boolean;
  bump: number;
  flights: Flight[];
  open: () => void;
  close: () => void;
  /** Ajoute au panier. `from` = élément de départ de l'animation (bouton). Retourne false si stock insuffisant. */
  add: (productId: string, finishId: string, qty?: number, from?: HTMLElement | null) => boolean;
  setQty: (productId: string, finishId: string, qty: number) => void;
  remove: (productId: string, finishId: string) => void;
  /** Vide le panier (après une commande payée) */
  clear: () => void;
  maxQty: (productId: string, finishId: string) => number;
  endFlight: (id: number) => void;
};

const Ctx = createContext<CartCtx | null>(null);
const KEY = "safeya-cart-v1";

function readStorage(getProduct: (id: string) => Product | undefined): CartLine[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // On ne garde que des lignes valides (produit et finition existants)
    return parsed
      .filter(
        (l): l is CartLine =>
          l && typeof l.productId === "string" && typeof l.finishId === "string" && Number.isInteger(l.qty) && l.qty > 0,
      )
      .filter((l) => getProduct(l.productId)?.finishIds.includes(l.finishId));
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { getProduct, getFinish, shipping } = useCatalog();
  const [lines, setLines] = useState<CartLine[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [isOpen, setOpen] = useState(false);
  const [bump, setBump] = useState(0);
  const [flights, setFlights] = useState<Flight[]>([]);

  useEffect(() => {
    // Lecture unique au chargement (les lignes dont le produit a disparu du catalogue sont ignorées)
    setLines(readStorage(getProduct));
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(lines));
    } catch {
      /* stockage indisponible : le panier reste en mémoire */
    }
  }, [lines, loaded]);

  const maxQty = useCallback((productId: string, finishId: string) => {
    const stock = getProduct(productId)?.stock[finishId] ?? 0;
    return Math.min(stock, MAX_PER_LINE);
  }, [getProduct]);

  const add: CartCtx["add"] = useCallback(
    (productId, finishId, qty = 1, from) => {
      const limit = maxQty(productId, finishId);
      const current = lines.find((l) => l.productId === productId && l.finishId === finishId)?.qty ?? 0;
      if (limit <= 0 || current + qty > limit) return false;
      const product = getProduct(productId);
      track("add_to_cart", { currency: "CHF", value: (product?.priceCHF ?? 0) * qty, items: [{ item_id: `${productId}-${finishId}`, quantity: qty }] });

      setLines((prev) => {
        const i = prev.findIndex((l) => l.productId === productId && l.finishId === finishId);
        if (i === -1) return [...prev, { productId, finishId, qty }];
        const next = [...prev];
        next[i] = { ...next[i], qty: next[i].qty + qty };
        return next;
      });

      const reduce = prefersReducedMotion();
      if (from && !reduce) {
        const r = from.getBoundingClientRect();
        setFlights((f) => [
          ...f,
          { id: Date.now() + Math.random(), x: r.left + r.width / 2, y: r.top + r.height / 2, color: getFinish(finishId)?.body ?? "#D4B17B" },
        ]);
        window.setTimeout(() => {
          setBump((b) => b + 1);
          setOpen(true);
        }, 750);
      } else {
        setBump((b) => b + 1);
        setOpen(true);
      }
      return true;
    },
    [lines, maxQty, getFinish, getProduct],
  );

  const setQty: CartCtx["setQty"] = useCallback(
    (productId, finishId, qty) => {
      const limit = maxQty(productId, finishId);
      setLines((prev) =>
        prev
          .map((l) => (l.productId === productId && l.finishId === finishId ? { ...l, qty: Math.max(0, Math.min(qty, limit)) } : l))
          .filter((l) => l.qty > 0),
      );
    },
    [maxQty],
  );

  const remove = useCallback((productId: string, finishId: string) => {
    setLines((prev) => prev.filter((l) => !(l.productId === productId && l.finishId === finishId)));
  }, []);

  const clear = useCallback(() => setLines([]), []);

  const value = useMemo<CartCtx>(() => {
    const count = lines.reduce((n, l) => n + l.qty, 0);
    const subtotal = lines.reduce((n, l) => n + (getProduct(l.productId)?.priceCHF ?? 0) * l.qty, 0);
    const free = subtotal >= shipping.freeFromCHF;
    const shippingCost = count === 0 || free ? 0 : shipping.options[0].priceCHF;
    return {
      lines,
      count,
      subtotal,
      shippingCost,
      remainingForFree: Math.max(0, shipping.freeFromCHF - subtotal),
      isOpen,
      bump,
      flights,
      open: () => setOpen(true),
      close: () => setOpen(false),
      add,
      setQty,
      remove,
      clear,
      maxQty,
      endFlight: (id) => setFlights((f) => f.filter((x) => x.id !== id)),
    };
  }, [lines, isOpen, bump, flights, add, setQty, remove, clear, maxQty, getProduct, shipping]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCart doit être utilisé dans CartProvider");
  return c;
}
