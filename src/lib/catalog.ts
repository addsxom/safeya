/**
 * Types et utilitaires du catalogue, utilisables côté serveur ET navigateur.
 * Les données viennent de la base (voir catalog-server.ts) et sont transmises
 * au navigateur par <CatalogProvider>.
 */
import type { ProductDetails, Spec } from "./db/schema";

export type { Spec };

export type Finish = { id: string; name: string; body: string; accent: string };

export type Collection = { id: string; name: string; tagline: string; finishes: Finish[] };

export type ProductImageSet = { front?: string; side?: string };

export type Product = ProductDetails & {
  id: string;
  slug: string;
  name: string;
  line: "Essential" | "Connect" | "Coffret";
  priceCHF: number;
  pitch: string;
  description: string;
  badge?: string;
  dark?: boolean;
  provisional: boolean;
  /** Couleurs proposées (déclinaisons actives), dans l'ordre d'affichage */
  finishIds: string[];
  /** Quantité commandable par couleur, plafonnée à MAX_PER_LINE (le stock exact reste privé) */
  stock: Record<string, number>;
  /** true si la couleur est sous son seuil d'alerte (affiche « Plus que N ») */
  lowStock: Record<string, boolean>;
  images: Record<string, ProductImageSet>;
};

export type ShippingOption = { id: string; name: string; priceCHF: number; delay: string };

export type Shipping = { country: string; freeFromCHF: number; options: ShippingOption[] };

export type Catalog = {
  collections: Collection[];
  products: Product[];
  shipping: Shipping;
  /** État du paiement : absent (pas de clé), test (clés de test Stripe) ou live */
  payments?: "absent" | "test" | "live";
};

export const futureCollections = ["Night Out", "Travel", "Everyday", "Campus", "Festival", "Éditions saisonnières"];

export const MAX_PER_LINE = 10;

export function formatCHF(value: number) {
  return new Intl.NumberFormat("fr-CH", { style: "currency", currency: "CHF" }).format(value);
}

/** Fonctions de lecture d'un catalogue chargé */
export function catalogApi(catalog: Catalog) {
  const allFinishes = catalog.collections.flatMap((c) => c.finishes);
  return {
    ...catalog,
    allFinishes,
    getProduct: (idOrSlug: string) => catalog.products.find((p) => p.id === idOrSlug || p.slug === idOrSlug),
    getFinish: (id: string) => allFinishes.find((f) => f.id === id),
    getProductImage: (productId: string, finishId: string, view: keyof ProductImageSet = "front") =>
      catalog.products.find((p) => p.id === productId)?.images[finishId]?.[view],
  };
}

export type CatalogApi = ReturnType<typeof catalogApi>;
