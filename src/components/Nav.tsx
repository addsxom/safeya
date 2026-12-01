"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/client";
import { useCart } from "@/lib/cart";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Bag, Close, Heart, Menu } from "./icons";

export function Nav() {
  const { t, fmt } = useI18n();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const cart = useCart();

  const links = [
    { href: "/#gammes", label: t.nav.shop },
    { href: "/#collections", label: t.nav.collections },
    { href: "/#mission", label: t.nav.mission },
    { href: "/together", label: t.nav.together },
    { href: "/#faq", label: t.nav.help },
  ];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`nav${scrolled || open ? " is-scrolled" : ""}`}>
      <div className="container">
        <nav className="nav-inner" aria-label={t.nav.label}>
          <Link href="/" className="logo" aria-label={t.nav.homeAria}>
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
            <span className="nav-lang">
              <LanguageSwitcher compact />
            </span>
            <motion.button
              id="cart-button"
              key={cart.bump}
              className="icon-btn"
              type="button"
              aria-label={fmt(cart.count > 1 ? t.nav.cartMany : t.nav.cartOne, { n: cart.count })}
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
              aria-label={open ? t.nav.closeMenu : t.nav.openMenu}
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
          <div className="mobile-lang">
            <LanguageSwitcher />
          </div>
        </div>
      )}
    </header>
  );
}
