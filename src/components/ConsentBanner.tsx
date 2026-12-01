"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/client";
import { OPEN_CONSENT_EVENT, readConsent, saveConsent } from "@/lib/consent";

/**
 * Bandeau de consentement : « Tout refuser » aussi visible que « Tout accepter »,
 * réglage par catégorie, rien n'est activé sans accord.
 */
export function ConsentBanner({ hasTrackers }: { hasTrackers: boolean }) {
  const { t } = useI18n();
  const C = t.consent;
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
          <h2 id="consent-title">{C.title}</h2>
          <p>
            {C.text} <Link href="/cookies">{C.more}</Link>
          </p>
          {details && (
            <div className="consent-options">
              <label>
                <input type="checkbox" checked disabled /> <strong>{C.necessary}</strong> — {C.necessaryText}
              </label>
              <label>
                <input type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} /> <strong>{C.analytics}</strong> — {C.analyticsText}
              </label>
              <label>
                <input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} /> <strong>{C.marketing}</strong> — {C.marketingText}
              </label>
            </div>
          )}
          <div className="consent-actions">
            <button type="button" className="btn btn--glass" onClick={() => choose(false, false)}>
              {C.refuse}
            </button>
            {details ? (
              <button type="button" className="btn btn--glass" onClick={() => choose(analytics, marketing)}>
                {C.save}
              </button>
            ) : (
              <button type="button" className="btn btn--glass" onClick={() => setDetails(true)}>
                {C.customize}
              </button>
            )}
            <button type="button" className="btn btn--gold" onClick={() => choose(true, true)}>
              {C.accept}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
