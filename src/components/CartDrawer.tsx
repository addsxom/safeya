"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { browserToken, captureAttribution, readAttribution } from "@/lib/attribution";
import { track } from "@/lib/consent";
import { formatCHF } from "@/lib/catalog";
import { useCatalog } from "./CatalogProvider";
import { useCart } from "@/lib/cart";
import { ProductVisual } from "./ProductVisual";
import { Close } from "./icons";

/** Pastille qui « vole » du bouton jusqu'à l'icône panier. */
function Flights() {
  const { flights, endFlight } = useCart();
  return (
    <div aria-hidden style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 90 }}>
      {flights.map((f) => {
        const target = document.getElementById("cart-button")?.getBoundingClientRect();
        const tx = target ? target.left + target.width / 2 : window.innerWidth - 40;
        const ty = target ? target.top + target.height / 2 : 40;
        return (
          <motion.span
            key={f.id}
            className="fly-dot"
            style={{ background: f.color, left: 0, top: 0 }}
            initial={{ x: f.x - 14, y: f.y - 14, scale: 1, opacity: 1 }}
            animate={{ x: [f.x - 14, (f.x + tx) / 2 - 14, tx - 14], y: [f.y - 14, Math.min(f.y, ty) - 120, ty - 14], scale: [1, 1.2, 0.35], opacity: [1, 1, 0.6] }}
            transition={{ duration: 0.75, ease: [0.4, 0, 0.2, 1] }}
            onAnimationComplete={() => endFlight(f.id)}
          />
        );
      })}
    </div>
  );
}

export function CartDrawer() {
  const cart = useCart();
  const { getProduct, getFinish, shipping, payments } = useCatalog();
  const closeRef = useRef<HTMLButtonElement>(null);
  const { isOpen, close } = cart;
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  const [promo, setPromo] = useState<{ code: string; label: string; discountCents: number } | null>(null);
  const [promoInput, setPromoInput] = useState("");
  const [promoError, setPromoError] = useState<string | null>(null);
  const [promoBusy, setPromoBusy] = useState(false);

  useEffect(() => captureAttribution(), []);

  async function applyPromo(code: string, silent = false) {
    setPromoBusy(true);
    if (!silent) setPromoError(null);
    try {
      const res = await fetch("/api/promo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, lines: cart.lines, clientToken: browserToken() }),
      });
      const data = (await res.json().catch(() => ({}))) as { code?: string; label?: string; discountCents?: number; error?: string };
      if (!res.ok || !data.code) throw new Error(data.error ?? "Ce code n'est pas valable.");
      setPromo({ code: data.code, label: data.label ?? "", discountCents: data.discountCents ?? 0 });
      setPromoInput("");
      setPromoError(null);
    } catch (e) {
      setPromo(null);
      setPromoError((e as Error).message);
    } finally {
      setPromoBusy(false);
    }
  }

  // Le montant de la remise dépend du panier : il est recalculé quand le panier change
  const linesKey = JSON.stringify(cart.lines);
  useEffect(() => {
    if (promo && cart.lines.length) void applyPromo(promo.code, true);
    if (!cart.lines.length) setPromo(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linesKey]);

  const discount = promo ? promo.discountCents / 100 : 0;
  const shippingCost =
    cart.count === 0 || cart.subtotal - discount >= shipping.freeFromCHF ? 0 : (shipping.options[0]?.priceCHF ?? 0);

  async function checkout() {
    setPaying(true);
    setPayError(null);
    track("begin_checkout", { currency: "CHF", value: cart.subtotal - discount });
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lines: cart.lines,
          attribution: readAttribution(),
          clientToken: browserToken(),
          ...(promo ? { promoCode: promo.code } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) throw new Error(data.error ?? "Le paiement est momentanément indisponible.");
      // Page de paiement Stripe uniquement (jamais une adresse arbitraire)
      const target = new URL(data.url);
      if (target.protocol !== "https:" || target.hostname !== "checkout.stripe.com") throw new Error("Adresse de paiement inattendue.");
      window.location.assign(target.toString());
    } catch (e) {
      setPayError((e as Error).message);
      setPaying(false);
    }
  }

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen, close]);

  const freePct = Math.min(100, (cart.subtotal / shipping.freeFromCHF) * 100);

  return (
    <>
      <Flights />
      <AnimatePresence>
        {isOpen && (
            <motion.div
              key="overlay"
              className="drawer-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={close}
              aria-hidden
            />
        )}
        {isOpen && (
            <motion.aside
              key="drawer"
              className="drawer"
              role="dialog"
              aria-modal="true"
              aria-labelledby="cart-title"
              initial={{ x: "105%" }}
              animate={{ x: 0 }}
              exit={{ x: "105%" }}
              transition={{ type: "spring", stiffness: 260, damping: 32 }}
            >
              <header className="drawer-head">
                <h2 id="cart-title">
                  Panier <span className="muted">({cart.count})</span>
                </h2>
                <button ref={closeRef} className="icon-btn" type="button" aria-label="Fermer le panier" onClick={close}>
                  <Close />
                </button>
              </header>

              {cart.count === 0 ? (
                <div className="drawer-empty">
                  <p className="display" style={{ fontSize: 30 }}>
                    Votre panier est vide.
                  </p>
                  <Link href="/#gammes" className="btn btn--gold" onClick={close}>
                    Découvrir la collection
                  </Link>
                </div>
              ) : (
                <>
                  <div className="free-ship">
                    {cart.remainingForFree > 0 ? (
                      <span>
                        Plus que <strong>{formatCHF(cart.remainingForFree)}</strong> pour la livraison offerte
                      </span>
                    ) : (
                      <span>Livraison offerte en {shipping.country}</span>
                    )}
                    <div className="progress">
                      <span style={{ width: `${freePct}%`, transition: "width .6s var(--ease)" }} />
                    </div>
                  </div>

                  <ul className="drawer-lines">
                    <AnimatePresence initial={false}>
                      {cart.lines.map((l) => {
                        const p = getProduct(l.productId);
                        const f = getFinish(l.finishId);
                        if (!p || !f) return null;
                        const max = cart.maxQty(l.productId, l.finishId);
                        return (
                          <motion.li
                            key={`${l.productId}-${l.finishId}`}
                            className="drawer-line"
                            layout
                            initial={{ opacity: 0, x: 30 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 30, height: 0, paddingTop: 0, paddingBottom: 0 }}
                          >
                            <Link href={`/produits/${p.slug}`} className="drawer-thumb" onClick={close}>
                              {p.line === "Coffret" ? (
                                <span className="mini-box" style={{ transform: "scale(0.8)" }} />
                              ) : (
                                <ProductVisual productId={p.id} finishId={f.id} width={34} label="" />
                              )}
                            </Link>
                            <div className="drawer-info">
                              <Link href={`/produits/${p.slug}`} onClick={close}>
                                <strong>{p.name}</strong>
                              </Link>
                              <span className="muted">{f.name}</span>
                              <div className="qty" role="group" aria-label={`Quantité ${p.name}`}>
                                <button type="button" aria-label="Retirer un" onClick={() => cart.setQty(l.productId, l.finishId, l.qty - 1)}>
                                  −
                                </button>
                                <span aria-live="polite">{l.qty}</span>
                                <button
                                  type="button"
                                  aria-label="Ajouter un"
                                  disabled={l.qty >= max}
                                  onClick={() => cart.setQty(l.productId, l.finishId, l.qty + 1)}
                                >
                                  +
                                </button>
                              </div>
                            </div>
                            <div className="drawer-price">
                              <span>{formatCHF(p.priceCHF * l.qty)}</span>
                              <button type="button" className="link-btn" onClick={() => cart.remove(l.productId, l.finishId)}>
                                Retirer
                              </button>
                            </div>
                          </motion.li>
                        );
                      })}
                    </AnimatePresence>
                  </ul>

                  <footer className="drawer-foot">
                    {payments !== "absent" && (
                      <div className="promo">
                        {promo ? (
                          <p className="promo-applied">
                            Code <strong>{promo.code}</strong> ({promo.label})
                            <button type="button" className="link-btn" onClick={() => setPromo(null)}>
                              Retirer
                            </button>
                          </p>
                        ) : (
                          <form
                            className="promo-form"
                            onSubmit={(e) => {
                              e.preventDefault();
                              void applyPromo(promoInput);
                            }}
                          >
                            <label htmlFor="promo-code" className="sr-only">
                              Code promo
                            </label>
                            <input
                              id="promo-code"
                              value={promoInput}
                              onChange={(e) => setPromoInput(e.target.value)}
                              placeholder="Code promo"
                              maxLength={30}
                              autoComplete="off"
                            />
                            <button type="submit" className="btn btn--glass" disabled={!promoInput.trim() || promoBusy}>
                              Appliquer
                            </button>
                          </form>
                        )}
                        {promoError && (
                          <p className="stock stock--out" role="alert">
                            {promoError}
                          </p>
                        )}
                      </div>
                    )}
                    <dl className="totals">
                      <div>
                        <dt>Sous-total</dt>
                        <dd>{formatCHF(cart.subtotal)}</dd>
                      </div>
                      {discount > 0 && (
                        <div>
                          <dt>Remise</dt>
                          <dd>−{formatCHF(discount)}</dd>
                        </div>
                      )}
                      <div>
                        <dt>Livraison standard</dt>
                        <dd>{shippingCost === 0 ? "Offerte" : formatCHF(shippingCost)}</dd>
                      </div>
                      <div className="total">
                        <dt>Total</dt>
                        <dd>{formatCHF(cart.subtotal - discount + shippingCost)}</dd>
                      </div>
                    </dl>
                    {payments === "absent" ? (
                      <button className="btn btn--gold" type="button" disabled style={{ width: "100%" }}>
                        Paiement bientôt disponible
                      </button>
                    ) : (
                      <button className="btn btn--gold" type="button" style={{ width: "100%" }} onClick={checkout} disabled={paying}>
                        {paying ? "Redirection vers le paiement…" : "Payer en toute sécurité"}
                      </button>
                    )}
                    {payError && (
                      <p className="stock stock--out" role="alert" style={{ justifyContent: "center" }}>
                        {payError}
                      </p>
                    )}
                    <p className="drawer-note">
                      {payments === "test"
                        ? "Mode test : aucun paiement réel. Carte de test : 4242 4242 4242 4242, date future, CVC quelconque."
                        : payments === "live"
                          ? "Paiement sécurisé par Stripe : carte, TWINT, Apple Pay, Google Pay. Frais de livraison calculés à l'étape suivante."
                          : "Démo : les produits ne sont pas encore en vente. Prix, stocks et frais de livraison provisoires."}
                    </p>
                  </footer>
                </>
              )}
            </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}
