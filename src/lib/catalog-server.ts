import "server-only";
import { asc, eq } from "drizzle-orm";
import type { Spec } from "./db/schema";
import { cache } from "react";
import { db, schema } from "./db";
import { DEFAULT_LOCALE, type Locale } from "@/i18n/config";
import { getLocale, staticDict } from "@/i18n/server";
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
export const loadCatalog = cache(async (locale: Locale = DEFAULT_LOCALE): Promise<Catalog> => {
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
        translations: schema.products.translations,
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
    // Traduction de la fiche : chaque champ traduit remplace le français, sinon le français reste
    const tr = locale === DEFAULT_LOCALE ? undefined : p.translations?.[locale];
    const details = { ...p.details };
    for (const [k, v] of Object.entries(tr?.details ?? {})) {
      if (!(Array.isArray(v) ? v.length > 0 : typeof v === "string" ? v.trim() !== "" : false)) continue;
      if (k === "specs" || k === "tests" || k === "battery") {
        // Une valeur « à valider » en français le reste dans toutes les langues. Si la traduction
        // n'a pas les mêmes lignes que le français, le français s'affiche (jamais de valeur non validée).
        const fr = details[k];
        const t = v as Spec[];
        if (t.length !== fr.length) continue;
        details[k] = t.map((row, i) => ({ ...row, ...(fr[i]?.pending || row.pending ? { pending: true } : {}) }));
        continue;
      }
      (details as Record<string, unknown>)[k] = v;
    }
    return {
      ...details,
      id: p.id,
      slug: p.slug,
      name: tr?.name?.trim() || p.name,
      line: p.line,
      priceCHF: p.priceCents / 100,
      pitch: tr?.pitch?.trim() || p.pitch,
      description: tr?.description?.trim() || p.description,
      badge: (tr?.badge?.trim() || p.badge) ?? undefined,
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
      name: (locale !== DEFAULT_LOCALE && c.translations?.[locale]?.name?.trim()) || c.name,
      tagline: (locale !== DEFAULT_LOCALE && c.translations?.[locale]?.tagline?.trim()) || c.tagline,
      finishes: fins
        .filter((f) => f.collectionId === c.id)
        .map((f) => ({
          id: f.id,
          name: (locale !== DEFAULT_LOCALE && f.translations?.[locale]?.trim()) || f.name,
          body: f.body,
          accent: f.accent,
        })),
    })),
    products: products.filter((p) => p.finishIds.length > 0),
    shipping: localizeShipping(shipping, locale),
  };
});

/** Textes d'origine des options de livraison : seuls ceux-là sont traduits automatiquement */
const SHIPPING_DEFAULTS: Record<string, { name: string; delay: string }> = {
  standard: { name: "Livraison standard", delay: "2 à 4 jours ouvrables" },
  priority: { name: "Livraison prioritaire", delay: "1 à 2 jours ouvrables" },
};

/**
 * Noms et délais de livraison dans la langue du visiteur. Un texte modifié dans l'admin
 * (ex. délai allongé pendant les fêtes) s'affiche tel quel dans toutes les langues.
 */
function localizeShipping(s: Shipping, locale: Locale): Shipping {
  const t = staticDict(locale).shipping;
  return {
    ...s,
    country: t.country,
    options: s.options.map((o) => {
      const seed = SHIPPING_DEFAULTS[o.id];
      if (locale === DEFAULT_LOCALE || !seed) return o;
      return {
        ...o,
        name: o.name === seed.name ? (o.id === "standard" ? t.standard : t.priority) : o.name,
        delay: o.delay === seed.delay ? (o.id === "standard" ? t.delayStandard : t.delayPriority) : o.delay,
      };
    }),
  };
}

export async function getCatalogApi(locale?: Locale) {
  return catalogApi(await loadCatalog(locale ?? (await getLocale())));
}
