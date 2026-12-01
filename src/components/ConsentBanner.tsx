"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { OPEN_CONSENT_EVENT, readConsent, saveConsent } from "@/lib/consent";

/**
 * Bandeau de consentement : « Tout refuser » aussi visible que « Tout accepter »,
 * réglage par catégorie, rien n'est activé sans accord.
 */
export function ConsentBanner({ hasTrackers }: { hasTrackers: boolean }) {
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    const c = readConsent();
    if (!c && hasTrackers) setOpen(true);
    if (c) {
      setAnalytics(c.analytics);
      setMarketing(c.marketing);
    }
    const reopen = () => {
      const cur = readConsent();
      setAnalytics(!!cur?.analytics);
      setMarketing(!!cur?.marketing);
      setDetails(true);
      setOpen(true);
    };
    window.addEventListener(OPEN_CONSENT_EVENT, reopen);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, reopen);
  }, [hasTrackers]);

  function choose(a: boolean, m: boolean) {
    saveConsent({ analytics: a, marketing: m });
    setOpen(false);
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="consent"
          className="consent glass"
          role="dialog"
          aria-modal="false"
          aria-labelledby="consent-title"
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 40 }}
        >
          <h2 id="consent-title">Cookies et mesure d&apos;audience</h2>
          <p>
            Nous utilisons uniquement les cookies nécessaires au fonctionnement du site (panier, paiement). Avec votre accord,
            nous mesurons aussi l&apos;audience et l&apos;efficacité de nos campagnes. Vous pouvez changer d&apos;avis à tout moment
            via « Gestion des cookies » en bas de page. <Link href="/cookies">En savoir plus</Link>
          </p>
          {details && (
            <div className="consent-options">
              <label>
                <input type="checkbox" checked disabled /> <strong>Nécessaires</strong> — panier, paiement, sécurité (toujours actifs)
              </label>
              <label>
                <input type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} /> <strong>Mesure d&apos;audience</strong> — Google Analytics
              </label>
              <label>
                <input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} /> <strong>Marketing</strong> — Meta (Instagram, Facebook) et TikTok
              </label>
            </div>
          )}
          <div className="consent-actions">
            <button type="button" className="btn btn--glass" onClick={() => choose(false, false)}>
              Tout refuser
            </button>
            {details ? (
              <button type="button" className="btn btn--glass" onClick={() => choose(analytics, marketing)}>
                Enregistrer mes choix
              </button>
            ) : (
              <button type="button" className="btn btn--glass" onClick={() => setDetails(true)}>
                Personnaliser
              </button>
            )}
            <button type="button" className="btn btn--gold" onClick={() => choose(true, true)}>
              Tout accepter
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
