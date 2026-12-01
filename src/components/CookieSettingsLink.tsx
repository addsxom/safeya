"use client";

import { openConsentSettings } from "@/lib/consent";

export function CookieSettingsLink() {
  return (
    <button type="button" className="footer-link-btn" onClick={openConsentSettings}>
      Gestion des cookies
    </button>
  );
}
