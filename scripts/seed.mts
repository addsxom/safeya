/**
 * Remplit une base vide avec le catalogue initial (src/data/seed.ts).
 * Sans effet sur ce qui existe déjà : les modifications faites dans l'admin sont conservées.
 */
import { collections, productImages, products, shipping } from "../src/data/seed.ts";
import { collectionTranslations, finishTranslations, productTranslations } from "../src/data/seed-translations.ts";
import { and, eq, sql } from "drizzle-orm";
import { connect } from "./db.mts";

const { db, pool, schema } = connect();

function sku(productId: string, finishId: string) {
  const p = { essential: "ESS", connect: "CON", love: "LOVE" }[productId] ?? productId.slice(0, 4).toUpperCase();
  const f = finishId
    .split("-")
    .map((w) => w.slice(0, 3))
    .join("")
    .toUpperCase();
  return `SFY-${p}-${f}`;
}

try {
  await db.transaction(async (tx) => {
    for (const [ci, c] of collections.entries()) {
      await tx.insert(schema.collections).values({ id: c.id, name: c.name, tagline: c.tagline, sort: ci }).onConflictDoNothing();
      for (const [fi, f] of c.finishes.entries()) {
        await tx
          .insert(schema.finishes)
          .values({ id: f.id, collectionId: c.id, name: f.name, body: f.body, accent: f.accent, sort: ci * 100 + fi })
          .onConflictDoNothing();
      }
    }

    for (const [pi, p] of products.entries()) {
      await tx
        .insert(schema.products)
        .values({
          id: p.id,
          slug: p.slug,
          name: p.name,
          line: p.line,
          priceCents: Math.round(p.priceCHF * 100),
          pitch: p.pitch,
          description: p.description,
          badge: p.badge ?? null,
          dark: !!p.dark,
          provisional: true,
          sort: pi,
          details: {
            highlights: p.highlights,
            specs: p.specs,
            materials: p.materials,
            tests: p.tests,
            battery: p.battery,
            usage: p.usage,
            packaging: p.packaging,
            warranty: p.warranty,
            contents: p.contents,
            related: p.related,
          },
        })
        .onConflictDoNothing();

      for (const finishId of p.finishIds) {
        const img = productImages[p.id]?.[finishId];
        const inserted = await tx
          .insert(schema.variants)
          .values({
            productId: p.id,
            finishId,
            sku: sku(p.id, finishId),
            stock: p.stock[finishId] ?? 0,
            imageFront: img?.front ?? null,
            imageSide: img?.side ?? null,
          })
          .onConflictDoNothing()
          .returning({ id: schema.variants.id, stock: schema.variants.stock });
        // Stock initial tracé dans le journal des mouvements
        if (inserted[0] && inserted[0].stock > 0) {
          await tx.insert(schema.stockMovements).values({
            variantId: inserted[0].id,
            delta: inserted[0].stock,
            reason: "restock",
            note: "Stock initial (données de démonstration)",
          });
        }
      }
    }

    const value: typeof schema.settings.$inferInsert["value"] = {
      country: shipping.country,
      freeFromCents: shipping.freeFromCHF * 100,
      options: shipping.options.map((o) => ({ id: o.id, name: o.name, priceCents: o.priceCHF * 100, delay: o.delay })),
    };
    await tx.insert(schema.settings).values({ key: "shipping", value }).onConflictDoNothing();

    // Traductions initiales : seulement là où rien n'a encore été traduit (l'admin a toujours le dernier mot)
    for (const [id, tr] of Object.entries(productTranslations)) {
      await tx.update(schema.products).set({ translations: tr }).where(and(eq(schema.products.id, id), sql`${schema.products.translations} = '{}'::jsonb`));
    }
    for (const [id, tr] of Object.entries(finishTranslations)) {
      await tx.update(schema.finishes).set({ translations: tr }).where(and(eq(schema.finishes.id, id), sql`${schema.finishes.translations} = '{}'::jsonb`));
    }
    for (const [id, tr] of Object.entries(collectionTranslations)) {
      await tx.update(schema.collections).set({ translations: tr }).where(and(eq(schema.collections.id, id), sql`${schema.collections.translations} = '{}'::jsonb`));
    }
  });
  console.log("Catalogue initial en place.");
} finally {
  await pool.end();
}
