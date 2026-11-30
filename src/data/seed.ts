/**
 * Données initiales du catalogue SAFEYA, chargées UNE fois dans la base par
 * `npm run db:seed`. Ensuite, tout se modifie depuis l'administration :
 * modifier ce fichier n'a plus d'effet sur une base déjà remplie.
 *
 * Les produits ne sont pas encore les modèles officiels : prix, couleurs,
 * stocks et caractéristiques sont indicatifs. Toute donnée technique reste
 * marquée « en cours de validation » tant qu'elle n'est pas confirmée.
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

/** Une ligne de caractéristique : `pending` = valeur non encore validée, jamais présentée comme acquise. */
export type Spec = { label: string; value: string; pending?: boolean };

export type Product = {
  id: string;
  slug: string;
  name: string;
  line: "Essential" | "Connect" | "Coffret";
  priceCHF: number;
  pitch: string;
  description: string;
  /** Points affichés tels quels : uniquement des éléments descriptifs, jamais une performance non validée */
  highlights: string[];
  badge?: string;
  dark?: boolean;
  /** Finitions proposées pour ce produit, par identifiant */
  finishIds: string[];
  /** Stock par finition (données de démonstration) */
  stock: Record<string, number>;
  specs: Spec[];
  materials: string[];
  tests: Spec[];
  battery: Spec[];
  usage: string[];
  packaging: string;
  warranty: string;
  contents?: string[];
  related: string[];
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

export function getFinish(id: string) {
  return allFinishes.find((f) => f.id === id);
}

export function collectionOf(finishId: string) {
  return collections.find((c) => c.finishes.some((f) => f.id === finishId));
}

const PENDING = "En cours de validation";

const commonTests: Spec[] = [
  { label: "Puissance sonore", value: "Mesure en laboratoire prévue", pending: true },
  { label: "Chutes & chocs", value: "Tests en cours", pending: true },
  { label: "Humidité / étanchéité", value: "Aucun indice IP revendiqué", pending: true },
  { label: "Tenue du mousqueton", value: "Tests en cours", pending: true },
];

export const products: Product[] = [
  {
    id: "essential",
    slug: "safeya-essential",
    name: "SAFEYA Essential",
    line: "Essential",
    priceCHF: 24.9,
    pitch: "L'alarme personnelle essentielle : compacte, élégante, simple à utiliser.",
    description:
      "SAFEYA Essential est une alarme personnelle autonome. Une pression sur le bouton déclenche un signal sonore destiné à attirer l'attention — pour vous, ou pour quelqu'un qui a besoin d'aide. Aucune application, aucun réglage.",
    highlights: ["Alarme sonore", "Format compact", "Mousqueton intégré"],
    finishIds: ["ivoire", "champagne", "rose-nude", "bordeaux", "noir-mat", "graphite", "titane", "bleu-nuit"],
    stock: { ivoire: 40, champagne: 25, "rose-nude": 30, bordeaux: 4, "noir-mat": 35, graphite: 12, titane: 0, "bleu-nuit": 18 },
    specs: [
      { label: "Type", value: "Alarme personnelle sonore" },
      { label: "Déclenchement", value: "Bouton central" },
      { label: "Fixation", value: "Mousqueton métallique" },
      { label: "Niveau sonore", value: PENDING, pending: true },
      { label: "Dimensions & poids", value: PENDING, pending: true },
    ],
    materials: ["Coque en polymère (référence finale à confirmer)", "Anneau et mousqueton métalliques, finition dorée ou argentée selon la couleur"],
    tests: commonTests,
    battery: [
      { label: "Alimentation", value: "Batterie rechargeable (à confirmer)", pending: true },
      { label: "Autonomie", value: PENDING, pending: true },
    ],
    usage: [
      "Accrochez SAFEYA à votre sac, vos clés ou votre ceinture.",
      "En cas de besoin, appuyez fermement sur le bouton central : l'alarme se déclenche.",
      "Pour l'arrêter, suivez la procédure indiquée dans la notice fournie.",
      "En cas d'urgence, contactez toujours les secours : 117, 144 ou 112.",
    ],
    packaging: "Écrin rigide noir et champagne, calage en papier recyclé, notice multilingue.",
    warranty: "Conditions de garantie publiées avec les produits officiels.",
    related: ["connect", "love"],
    provisional: true,
  },
  {
    id: "connect",
    slug: "safeya-connect",
    name: "SAFEYA Connect",
    line: "Connect",
    priceCHF: 59.9,
    pitch: "Plus qu'une alarme : une protection reliée à votre smartphone.",
    description:
      "SAFEYA Connect reprend l'alarme sonore de l'Essential et ajoute une liaison avec votre smartphone, pour prévenir vos proches. Ces fonctions connectées sont en cours de développement et restent sous réserve de validation technique.",
    highlights: ["Alarme sonore", "Application smartphone*", "Alerte aux proches*"],
    badge: "Connectée",
    dark: true,
    finishIds: ["noir-mat", "graphite", "titane", "bleu-nuit", "ivoire", "rose-nude"],
    stock: { "noir-mat": 20, graphite: 8, titane: 6, "bleu-nuit": 3, ivoire: 15, "rose-nude": 0 },
    specs: [
      { label: "Type", value: "Alarme personnelle connectée" },
      { label: "Déclenchement", value: "Bouton central" },
      { label: "Connexion smartphone", value: "Sous réserve de validation technique", pending: true },
      { label: "Alerte aux proches", value: "Sous réserve de validation technique", pending: true },
      { label: "Compatibilité iOS / Android", value: PENDING, pending: true },
      { label: "Niveau sonore", value: PENDING, pending: true },
    ],
    materials: ["Coque en polymère (référence finale à confirmer)", "Anneau et mousqueton métalliques"],
    tests: [...commonTests, { label: "Connexion sans fil", value: "Tests en cours", pending: true }],
    battery: [
      { label: "Alimentation", value: "Batterie rechargeable (à confirmer)", pending: true },
      { label: "Autonomie", value: PENDING, pending: true },
    ],
    usage: [
      "Installez l'application SAFEYA (disponible au lancement) et appairez l'alarme.",
      "Choisissez les proches à prévenir.",
      "En cas de besoin, appuyez sur le bouton : l'alarme sonne et, si la fonction est validée, vos proches sont prévenus.",
      "SAFEYA ne remplace pas les secours : 117, 144 ou 112.",
    ],
    packaging: "Écrin rigide noir et champagne, câble de recharge, notice multilingue.",
    warranty: "Conditions de garantie publiées avec les produits officiels.",
    related: ["essential", "love"],
    provisional: true,
  },
  {
    id: "love",
    slug: "coffret-safeya-love",
    name: "Coffret SAFEYA Love",
    line: "Coffret",
    priceCHF: 79.9,
    pitch: "Alarme Connect, rose éternelle, bracelet, chocolats et carte personnalisable.",
    description:
      "Le coffret Saint-Valentin SAFEYA : une attention qui protège. Il réunit une alarme Connect, une rose éternelle, un bracelet, des chocolats et une carte personnalisable. Édition limitée.",
    highlights: ["Alarme Connect", "Rose éternelle", "Carte personnalisable"],
    badge: "Édition limitée",
    finishIds: ["rose-nude", "bordeaux", "ivoire"],
    stock: { "rose-nude": 10, bordeaux: 5, ivoire: 2 },
    specs: [
      { label: "Contenu", value: "Alarme Connect + 4 accessoires" },
      { label: "Carte", value: "Message personnalisable" },
      { label: "Fonctions de l'alarme", value: "Voir SAFEYA Connect", pending: true },
    ],
    contents: ["Alarme SAFEYA Connect", "Rose éternelle sous cloche", "Bracelet cœur", "Assortiment de chocolats", "Carte « Parce que je t'aime… » personnalisable"],
    materials: ["Coffret rigide bordeaux, ruban satin", "Alarme : voir SAFEYA Connect"],
    tests: commonTests,
    battery: [{ label: "Autonomie de l'alarme", value: PENDING, pending: true }],
    usage: ["Offrez le coffret tel quel ; la carte peut être personnalisée lors de la commande.", "Voir la fiche SAFEYA Connect pour l'utilisation de l'alarme."],
    packaging: "Coffret rigide bordeaux à ouverture aimantée, calage satiné.",
    warranty: "Garantie de l'alarme : conditions publiées avec les produits officiels.",
    related: ["connect", "essential"],
    provisional: true,
  },
];

/**
 * Visuels détourés (PNG à fond transparent), rangés dans /public/produits/.
 * Pour chaque produit et chaque couleur : `front` (de face) et `side` (de profil).
 * Exemple : essential: { ivoire: { front: "/produits/essential/ivoire-face.png" } }
 * Tant qu'une image manque, le visuel provisoire dessiné en CSS est affiché.
 */
export type ProductImageSet = { front?: string; side?: string };

export const productImages: Record<string, Record<string, ProductImageSet>> = {
  essential: {},
  connect: {},
  love: {},
};

export function getProductImage(productId: string, finishId: string, view: keyof ProductImageSet = "front") {
  return productImages[productId]?.[finishId]?.[view];
}

export const futureCollections =["Night Out", "Travel", "Everyday", "Campus", "Festival", "Éditions saisonnières"];

export function getProduct(idOrSlug: string) {
  return products.find((p) => p.id === idOrSlug || p.slug === idOrSlug);
}

/** Seuil de stock faible affiché au client */
export const LOW_STOCK = 5;

/** Tarifs de livraison provisoires (Suisse) — modifiables depuis l'admin à une étape suivante */
export const shipping = {
  country: "Suisse",
  freeFromCHF: 50,
  options: [
    { id: "standard", name: "Livraison standard", priceCHF: 7, delay: "2 à 4 jours ouvrables" },
    { id: "priority", name: "Livraison prioritaire", priceCHF: 12, delay: "1 à 2 jours ouvrables" },
  ],
  provisional: true,
};

export function formatCHF(value: number) {
  return new Intl.NumberFormat("fr-CH", { style: "currency", currency: "CHF" }).format(value);
}
