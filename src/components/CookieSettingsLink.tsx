"use client";

import { useI18n } from "@/i18n/client";
import { openConsentSettings } from "@/lib/consent";

export function CookieSettingsLink() {
  const { t } = useI18n();
  return (
    <button type="button" className="footer-link-btn" onClick={openConsentSettings}>
      {t.consent.settings}
    </button>
  );
}
