/**
 * Catalogue provisoire SAFEYA.
 *
 * Les produits ne sont pas encore les modèles officiels : prix, couleurs et
 * caractéristiques sont indicatifs. Toute donnée technique reste marquée
 * « en cours de validation » tant qu'elle n'est pas confirmée.
 *
 * Étape suivante : ce fichier sera remplacé par une base de données
 * administrable depuis le tableau de bord (aucune intervention développeur).
 */

export type Finish = {
  id: string;
  name: string;
  /** Couleur de la coque */
  body: string;
  /** Couleur de l'anneau / des détails métalliques */
  accent: string;
};

export type Collection = {
  id: "onyx" | "signature";
  name: string;
  tagline: string;
  finishes: Finish[];
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  line: "Essential" | "Connect" | "Coffret";
  priceCHF: number;
  pitch: string;
  /** Points affichés tels quels : uniquement des éléments descriptifs, jamais une performance non validée */
  highlights: string[];
  badge?: string;
  dark?: boolean;
  provisional: true;
};

export const collections: Collection[] = [
  {
    id: "signature",
    name: "Signature",
    tagline: "Finitions lumineuses, détails champagne.",
    finishes: [
      { id: "ivoire", name: "Ivoire", body: "#F3EADF", accent: "#D4B17B" },
      { id: "champagne", name: "Champagne", body: "#E3CBA0", accent: "#B8925A" },
      { id: "rose-nude", name: "Rose nude", body: "#DAB4AD", accent: "#D4B17B" },
      { id: "bordeaux", name: "Bordeaux", body: "#591E30", accent: "#D4B17B" },
    ],
  },
  {
    id: "onyx",
    name: "Onyx",
    tagline: "Sobriété mate, caractère affirmé.",
    finishes: [
      { id: "noir-mat", name: "Noir mat", body: "#1B1A1D", accent: "#D4B17B" },
      { id: "graphite", name: "Graphite", body: "#3E3D42", accent: "#C9C6C2" },
      { id: "titane", name: "Titane", body: "#8C8883", accent: "#E9E4DC" },
      { id: "bleu-nuit", name: "Bleu nuit", body: "#1D2638", accent: "#D4B17B" },
    ],
  },
];

export const allFinishes = collections.flatMap((c) => c.finishes);

export const products: Product[] = [
  {
    id: "essential",
    slug: "safeya-essential",
    name: "SAFEYA Essential",
    line: "Essential",
    priceCHF: 24.9,
    pitch: "L'alarme personnelle essentielle : compacte, élégante, simple à utiliser.",
    highlights: ["Alarme sonore", "Format compact", "Mousqueton intégré"],
    provisional: true,
  },
  {
    id: "connect",
    slug: "safeya-connect",
    name: "SAFEYA Connect",
    line: "Connect",
    priceCHF: 59.9,
    pitch: "Plus qu'une alarme : une protection reliée à votre smartphone.",
    highlights: ["Alarme sonore", "Application smartphone*", "Alerte aux proches*"],
    badge: "Connectée",
    dark: true,
    provisional: true,
  },
  {
    id: "love",
    slug: "coffret-safeya-love",
    name: "Coffret SAFEYA Love",
    line: "Coffret",
    priceCHF: 79.9,
    pitch: "Alarme Connect, rose éternelle, bracelet, chocolats et carte personnalisable.",
    highlights: ["Alarme Connect", "Rose éternelle", "Carte personnalisable"],
    badge: "Édition limitée",
    provisional: true,
  },
];

export const futureCollections = ["Night Out", "Travel", "Everyday", "Campus", "Festival", "Éditions saisonnières"];

export function formatCHF(value: number) {
  return new Intl.NumberFormat("fr-CH", { style: "currency", currency: "CHF" }).format(value);
}
