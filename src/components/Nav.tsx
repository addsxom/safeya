"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { useCart } from "@/lib/cart";
import { Bag, Close, Heart, Menu, Search, User } from "./icons";

const links = [
  { href: "/#gammes", label: "Boutique" },
  { href: "/#collections", label: "Collections" },
  { href: "/#mission", label: "Notre mission" },
  { href: "/#together", label: "SAFEYA Together" },
  { href: "/#faq", label: "Aide" },
];

export function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const cart = useCart();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`nav${scrolled || open ? " is-scrolled" : ""}`}>
      <div className="container">
        <nav className="nav-inner" aria-label="Navigation principale">
          <Link href="/" className="logo" aria-label="SAFEYA, accueil">
            <Heart size={22} />
            SAFEYA
          </Link>
          <ul className="nav-links">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href}>{l.label}</Link>
              </li>
            ))}
          </ul>
          <div className="nav-actions">
            <button className="icon-btn" aria-label="Rechercher" type="button">
              <Search />
            </button>
            <button className="icon-btn" aria-label="Mon compte" type="button">
              <User />
            </button>
            <motion.button
              id="cart-button"
              key={cart.bump}
              className="icon-btn"
              type="button"
              aria-label={`Panier, ${cart.count} article${cart.count > 1 ? "s" : ""}`}
              onClick={cart.open}
              initial={cart.bump ? { scale: 1.35 } : false}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 400, damping: 12 }}
            >
              <Bag />
              <span className="cart-count">{cart.count}</span>
            </motion.button>
            <button
              className="icon-btn menu-toggle"
              type="button"
              aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
            >
              {open ? <Close /> : <Menu />}
            </button>
          </div>
        </nav>
      </div>
      {open && (
        <div className="mobile-menu">
          {links.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)}>
              {l.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
}
