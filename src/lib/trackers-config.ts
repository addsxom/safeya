export type TrackerIds = { ga?: string; meta?: string; tiktok?: string };

/** Identifiants publics des outils (variables NEXT_PUBLIC_…), filtrés par format strict */
export function trackerIds(): TrackerIds {
  const ga = process.env.NEXT_PUBLIC_GA_ID;
  const meta = process.env.NEXT_PUBLIC_META_PIXEL_ID;
  const tiktok = process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID;
  return {
    ga: ga && /^G-[A-Z0-9]{4,20}$/.test(ga) ? ga : undefined,
    meta: meta && /^\d{6,20}$/.test(meta) ? meta : undefined,
    tiktok: tiktok && /^[A-Z0-9]{10,30}$/.test(tiktok) ? tiktok : undefined,
  };
}
