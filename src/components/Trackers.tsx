"use client";

import Script from "next/script";
import { useEffect, useState } from "react";
import { CONSENT_EVENT, readConsent, type Consent } from "@/lib/consent";

import type { TrackerIds as Ids } from "@/lib/trackers-config";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
    ttq?: { page: () => void; track: (name: string, data?: unknown) => void };
  }
}

/**
 * Charge Google Analytics 4, Meta Pixel et TikTok Pixel UNIQUEMENT après consentement,
 * et seulement si leur identifiant est configuré. Identifiants vérifiés (aucune injection).
 */
export function Trackers({ ids }: { ids: Ids }) {
  const [consent, setConsent] = useState<Consent | null>(null);

  useEffect(() => {
    // Jetons secrets (désinscription, annulation, session de paiement) retirés de l'adresse
    // AVANT tout chargement d'outil : ils ne partent jamais chez Google, Meta ou TikTok
    const url = new URL(window.location.href);
    let changed = false;
    for (const p of ["t", "ref", "session_id"]) {
      if (url.searchParams.has(p)) {
        url.searchParams.delete(p);
        changed = true;
      }
    }
    if (changed) window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    setConsent(readConsent());
    const onChange = (e: Event) => setConsent((e as CustomEvent<Consent>).detail);
    window.addEventListener(CONSENT_EVENT, onChange);
    return () => window.removeEventListener(CONSENT_EVENT, onChange);
  }, []);

  // Relais des événements de vente vers les outils autorisés
  useEffect(() => {
    const onTrack = (e: Event) => {
      const { name, data } = (e as CustomEvent<{ name: string; data: Record<string, unknown> }>).detail;
      if (consent?.analytics) window.gtag?.("event", name, data);
      if (consent?.marketing) {
        const meta = { add_to_cart: "AddToCart", begin_checkout: "InitiateCheckout", purchase: "Purchase" }[name];
        const tt = { add_to_cart: "AddToCart", begin_checkout: "InitiateCheckout", purchase: "CompletePayment" }[name];
        if (meta) window.fbq?.("track", meta, data);
        if (tt) window.ttq?.track(tt, data);
      }
    };
    window.addEventListener("safeya:track", onTrack);
    return () => window.removeEventListener("safeya:track", onTrack);
  }, [consent]);

  const ga = consent?.analytics && ids.ga;
  const meta = consent?.marketing && ids.meta;
  const tiktok = consent?.marketing && ids.tiktok;

  return (
    <>
      {ga && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" />
          <Script id="ga4" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${ga}',{anonymize_ip:true,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:location.origin+location.pathname});`}
          </Script>
        </>
      )}
      {meta && (
        <Script id="meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('set','autoConfig',false,'${meta}');fbq('init','${meta}');fbq('track','PageView');`}
        </Script>
      )}
      {tiktok && (
        <Script id="tiktok-pixel" strategy="afterInteractive">
          {`!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"];ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.load=function(e){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{};ttq._i[e]=[];ttq._i[e]._u=i;ttq._t=ttq._t||{};ttq._t[e]=+new Date;var o=d.createElement("script");o.type="text/javascript";o.async=!0;o.src=i+"?sdkid="+e+"&lib="+t;var a=d.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};ttq.load('${tiktok}');ttq.page();}(window,document,'ttq');`}
        </Script>
      )}
    </>
  );
}
