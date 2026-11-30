"use client";

import { useEffect, useState } from "react";
import { Bag, Close, Heart, Menu, Search, User } from "./icons";

const links = [
  { href: "#gammes", label: "Boutique" },
  { href: "#collections", label: "Collections" },
  { href: "#mission", label: "Notre mission" },
  { href: "#together", label: "SAFEYA Together" },
  { href: "#faq", label: "Aide" },
];

export function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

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
          <a href="#top" className="logo" aria-label="SAFEYA, accueil">
            <Heart size={22} />
            SAFEYA
          </a>
          <ul className="nav-links">
            {links.map((l) => (
              <li key={l.href}>
                <a href={l.href}>{l.label}</a>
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
            <button className="icon-btn" aria-label="Panier, 0 article" type="button">
              <Bag />
              <span className="cart-count">0</span>
            </button>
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
            <a key={l.href} href={l.href} onClick={() => setOpen(false)}>
              {l.label}
            </a>
          ))}
        </div>
      )}
    </header>
  );
}
