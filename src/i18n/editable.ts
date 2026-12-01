/**
 * Textes du site modifiables depuis l'admin (par langue). Seules ces clés peuvent être
 * remplacées : le reste de l'interface reste géré par les dictionnaires.
 */
export const EDITABLE_TEXTS: { key: string; label: string; long?: boolean }[] = [
  { key: "banner.construction", label: "Bandeau du haut (site en construction)", long: true },
  { key: "banner.test", label: "Bandeau du haut (mode test)", long: true },
  { key: "hero.title1", label: "Accueil — titre, ligne 1" },
  { key: "hero.title2", label: "Accueil — titre, ligne 2 (dorée)" },
  { key: "hero.lead", label: "Accueil — texte d'introduction", long: true },
  { key: "hero.ctaPrimary", label: "Accueil — bouton principal" },
  { key: "mission.title1", label: "Mission — titre, début" },
  { key: "mission.title2", label: "Mission — titre, fin (dorée)" },
  { key: "mission.lead", label: "Mission — texte", long: true },
  { key: "features.title", label: "Fonctionnalités — titre" },
  { key: "features.lead", label: "Fonctionnalités — texte", long: true },
  { key: "ranges.title", label: "Gammes — titre" },
  { key: "ranges.lead", label: "Gammes — texte", long: true },
  { key: "demo.title", label: "Vidéo — titre" },
  { key: "quality.lead", label: "Tests de qualité — texte", long: true },
  { key: "togetherHome.lead", label: "Together (accueil) — texte", long: true },
  { key: "gifts.title1", label: "Coffrets — titre, début" },
  { key: "gifts.title2", label: "Coffrets — titre, fin" },
  { key: "gifts.quote", label: "Coffrets — citation de la carte", long: true },
  { key: "newsletter.titleDefault", label: "Newsletter — titre" },
  { key: "newsletter.lead", label: "Newsletter — texte", long: true },
  { key: "togetherPage.lead", label: "Page Together — introduction", long: true },
  { key: "footer.slogan", label: "Pied de page — slogan" },
];

const ALLOWED = new Set(EDITABLE_TEXTS.map((t) => t.key));

export function isEditableKey(key: string) {
  return ALLOWED.has(key);
}

/** Lit une valeur texte à un chemin « a.b.c » */
export function getPath(obj: unknown, path: string): string | undefined {
  let cur: unknown = obj;
  for (const part of path.split(".")) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return typeof cur === "string" ? cur : undefined;
}

/** Remplace une valeur texte à un chemin existant (jamais de création de clé) */
export function setPath(obj: Record<string, unknown>, path: string, value: string) {
  const parts = path.split(".");
  let cur: Record<string, unknown> = obj;
  for (const part of parts.slice(0, -1)) {
    const next = cur[part];
    if (next === null || typeof next !== "object") return;
    cur = next as Record<string, unknown>;
  }
  const last = parts[parts.length - 1];
  if (typeof cur[last] === "string") cur[last] = value;
}
