import "server-only";
import { asc, eq } from "drizzle-orm";
import { cache } from "react";
import { db, schema } from "./db";
import { catalogApi, MAX_PER_LINE, type Catalog, type Product, type Shipping } from "./catalog";

export const DEFAULT_SHIPPING: Shipping = {
  country: "Suisse",
  freeFromCHF: 50,
  options: [
    { id: "standard", name: "Livraison standard", priceCHF: 7, delay: "2 à 4 jours ouvrables" },
    { id: "priority", name: "Livraison prioritaire", priceCHF: 12, delay: "1 à 2 jours ouvrables" },
  ],
};

export async function loadShipping(): Promise<Shipping> {
  const row = await db.query.settings.findFirst({ where: eq(schema.settings.key, "shipping") });
  const s = row?.value as schema.ShippingSettings | undefined;
  if (!s) return DEFAULT_SHIPPING;
  return {
    country: s.country,
    freeFromCHF: s.freeFromCents / 100,
    options: s.options.map((o) => ({ id: o.id, name: o.name, priceCHF: o.priceCents / 100, delay: o.delay })),
  };
}

/**
 * Catalogue public : collections, produits actifs et leurs déclinaisons actives.
 * Mis en cache par requête ; les pages sont régénérées quand l'admin modifie le catalogue.
 */
export const loadCatalog = cache(async (): Promise<Catalog> => {
  const [cols, fins, prods, vars, shipping] = await Promise.all([
    db.select().from(schema.collections).orderBy(asc(schema.collections.sort)),
    db.select().from(schema.finishes).orderBy(asc(schema.finishes.sort)),
    // Colonnes listées une à une : une colonne privée (coût de revient…) ne peut pas partir au navigateur par erreur
    db
      .select({
        id: schema.products.id,
        slug: schema.products.slug,
        name: schema.products.name,
        line: schema.products.line,
        priceCents: schema.products.priceCents,
        pitch: schema.products.pitch,
        description: schema.products.description,
        badge: schema.products.badge,
        dark: schema.products.dark,
        provisional: schema.products.provisional,
        details: schema.products.details,
      })
      .from(schema.products)
      .where(eq(schema.products.active, true))
      .orderBy(asc(schema.products.sort)),
    db.select().from(schema.variants).where(eq(schema.variants.active, true)).orderBy(asc(schema.variants.id)),
    loadShipping(),
  ]);

  const finishOrder = new Map(fins.map((f, i) => [f.id, i]));

  const products: Product[] = prods.map((p) => {
    const pv = vars
      .filter((v) => v.productId === p.id)
      .sort((a, b) => (finishOrder.get(a.finishId) ?? 0) - (finishOrder.get(b.finishId) ?? 0));
    return {
      ...p.details,
      id: p.id,
      slug: p.slug,
      name: p.name,
      line: p.line,
      priceCHF: p.priceCents / 100,
      pitch: p.pitch,
      description: p.description,
      badge: p.badge ?? undefined,
      dark: p.dark,
      provisional: p.provisional,
      finishIds: pv.map((v) => v.finishId),
      stock: Object.fromEntries(pv.map((v) => [v.finishId, Math.min(Math.max(0, v.stock), MAX_PER_LINE)])),
      lowStock: Object.fromEntries(pv.map((v) => [v.finishId, v.stock > 0 && v.stock <= v.lowStockThreshold])),
      images: Object.fromEntries(
        pv.map((v) => [v.finishId, { front: v.imageFront ?? undefined, side: v.imageSide ?? undefined }]),
      ),
    };
  });

  return {
    collections: cols.map((c) => ({
      id: c.id,
      name: c.name,
      tagline: c.tagline,
      finishes: fins
        .filter((f) => f.collectionId === c.id)
        .map((f) => ({ id: f.id, name: f.name, body: f.body, accent: f.accent })),
    })),
    products: products.filter((p) => p.finishIds.length > 0),
    shipping,
  };
});

export async function getCatalogApi() {
  return catalogApi(await loadCatalog());
}
