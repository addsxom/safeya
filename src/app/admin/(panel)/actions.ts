"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { audit, requireAdmin } from "@/lib/admin/session";
import type { ProductDetails, Spec } from "@/lib/db/schema";
import { FLASH_COOKIE } from "./Flash";
import { isEditableKey } from "@/i18n/editable";

/* ---------- Utilitaires ---------- */

const slugRe = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const colorRe = /^#[0-9a-fA-F]{6}$/;
/** Image locale uniquement : /produits/…png|webp|jpg (pas d'hôte externe, pas de « .. ») */
const imageUrl = z
  .string()
  .trim()
  .max(300)
  .refine(
    (v) => v === "" || (/^\/produits\/[a-z0-9/_.-]+\.(png|webp|jpe?g)$/.test(v) && !v.includes("..") && !v.includes("//")),
    "Image : chemin du type /produits/essential/ivoire-face.png",
  )
  .transform((v) => (v === "" ? null : v));

const chf = z
  .string()
  .trim()
  .transform((v) => v.replace(",", "."))
  .pipe(z.string().regex(/^\d{1,6}(\.\d{1,2})?$/, "Montant invalide (ex. 24.90)"))
  .transform((v) => Math.round(Number(v) * 100));

const optionalChf = z
  .string()
  .trim()
  .transform((v) => v.replace(",", "."))
  .refine((v) => v === "" || /^\d{1,6}(\.\d{1,2})?$/.test(v), "Coût invalide (ex. 8.50)")
  .transform((v) => (v === "" ? null : Math.round(Number(v) * 100)));

const lines = (v: FormDataEntryValue | null) =>
  String(v ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 50)
    .map((l) => l.slice(0, 300));

/** « Libellé | Valeur » ou « Libellé | Valeur | à valider » */
const specLines = (v: FormDataEntryValue | null): Spec[] =>
  lines(v).map((l) => {
    const [label, value = "", flag = ""] = l.split("|").map((s) => s.trim());
    return { label, value, ...(flag ? { pending: true } : {}) };
  });

async function fail(path: string, message: string): Promise<never> {
  (await cookies()).set(FLASH_COOKIE, encodeURIComponent(message), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/admin",
    maxAge: 30,
  });
  redirect(`${path}?erreur=1`);
}

function firstIssue(e: z.ZodError) {
  return e.issues[0]?.message ?? "Données invalides";
}

function refreshShop() {
  revalidatePath("/", "layout");
}

/* ---------- Produits ---------- */

const ProductSchema = z.object({
  name: z.string().trim().min(2, "Nom trop court").max(120),
  slug: z.string().trim().toLowerCase().regex(slugRe, "Adresse : minuscules, chiffres et tirets").max(80),
  line: z.enum(["Essential", "Connect", "Coffret"]),
  price: chf,
  cost: optionalChf,
  pitch: z.string().trim().max(300),
  description: z.string().trim().max(4000),
  badge: z.string().trim().max(40),
  dark: z.boolean(),
  active: z.boolean(),
  provisional: z.boolean(),
  sort: z.coerce.number().int().min(0).max(999),
});

export async function updateProduct(formData: FormData) {
  const { admin } = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const path = `/admin/produits/${encodeURIComponent(id)}`;
  const existing = await db.query.products.findFirst({ where: eq(schema.products.id, id) });
  if (!existing) return fail("/admin/produits", "Produit introuvable");

  const parsed = ProductSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug"),
    line: formData.get("line"),
    price: formData.get("price"),
    // Seul le propriétaire voit et modifie le coût de revient
    cost: admin.role === "owner" ? formData.get("cost") ?? "" : "",
    pitch: formData.get("pitch") ?? "",
    description: formData.get("description") ?? "",
    badge: formData.get("badge") ?? "",
    dark: formData.get("dark") === "on",
    active: formData.get("active") === "on",
    provisional: formData.get("provisional") === "on",
    sort: formData.get("sort") ?? 0,
  });
  if (!parsed.success) return fail(path, firstIssue(parsed.error));
  const d = parsed.data;

  const clash = await db.query.products.findFirst({ where: and(eq(schema.products.slug, d.slug), sql`${schema.products.id} <> ${id}`) });
  if (clash) return fail(path, "Cette adresse est déjà utilisée par un autre produit");

  const allIds = new Set((await db.select({ id: schema.products.id }).from(schema.products)).map((r) => r.id));
  const details: ProductDetails = {
    highlights: lines(formData.get("highlights")).slice(0, 6),
    specs: specLines(formData.get("specs")),
    materials: lines(formData.get("materials")),
    tests: specLines(formData.get("tests")),
    battery: specLines(formData.get("battery")),
    usage: lines(formData.get("usage")),
    packaging: String(formData.get("packaging") ?? "").trim().slice(0, 1000),
    warranty: String(formData.get("warranty") ?? "").trim().slice(0, 1000),
    contents: lines(formData.get("contents")),
    related: formData.getAll("related").map(String).filter((r) => r !== id && allIds.has(r)),
  };

  // Valeur technique modifiée en français : les traductions de ce bloc ne sont plus à jour.
  // Elles sont retirées (le français s'affiche) jusqu'à ce qu'elles soient refaites.
  const SENSITIVE = ["specs", "tests", "battery"] as const;
  const changed = SENSITIVE.filter((k) => JSON.stringify(existing.details[k] ?? []) !== JSON.stringify(details[k]));
  let translations = existing.translations;
  if (changed.length && translations) {
    translations = Object.fromEntries(
      Object.entries(translations).map(([l, tr]) => {
        if (!tr?.details) return [l, tr];
        const rest = { ...tr.details };
        for (const k of changed) delete rest[k];
        return [l, { ...tr, details: rest }];
      }),
    );
  }

  await db
    .update(schema.products)
    .set({
      name: d.name,
      slug: d.slug,
      line: d.line,
      priceCents: d.price,
      ...(admin.role === "owner" ? { costCents: d.cost } : {}),
      pitch: d.pitch,
      description: d.description,
      badge: d.badge || null,
      dark: d.dark,
      active: d.active,
      provisional: d.provisional,
      sort: d.sort,
      details,
      translations,
      updatedAt: new Date(),
    })
    .where(eq(schema.products.id, id));

  await audit(admin.id, "product.update", "product", id, {
    staleTranslations: changed.length ? changed : undefined,
    price: existing.priceCents !== d.price ? [existing.priceCents, d.price] : undefined,
    active: existing.active !== d.active ? d.active : undefined,
  });
  refreshShop();
  redirect(`${path}?ok=1`);
}

const NewProductSchema = z.object({
  id: z
    .string()
    .trim()
    .toLowerCase()
    .regex(slugRe, "Identifiant : minuscules, chiffres et tirets")
    .max(40)
    .refine((v) => v !== "nouveau", "Identifiant réservé"),
  name: z.string().trim().min(2).max(120),
  line: z.enum(["Essential", "Connect", "Coffret"]),
  price: chf,
});

export async function createProduct(formData: FormData) {
  const { admin } = await requireAdmin();
  const parsed = NewProductSchema.safeParse({
    id: formData.get("id"),
    name: formData.get("name"),
    line: formData.get("line"),
    price: formData.get("price"),
  });
  if (!parsed.success) return fail("/admin/produits/nouveau", firstIssue(parsed.error));
  const d = parsed.data;
  const slug = `safeya-${d.id}`;
  const exists = await db.query.products.findFirst({ where: sql`${schema.products.id} = ${d.id} OR ${schema.products.slug} = ${slug}` });
  if (exists) return fail("/admin/produits/nouveau", "Cet identifiant existe déjà");

  await db.insert(schema.products).values({
    id: d.id,
    slug,
    name: d.name,
    line: d.line,
    priceCents: d.price,
    // Nouveau produit masqué tant qu'il n'est pas complété
    active: false,
    provisional: true,
    sort: 100,
    details: { highlights: [], specs: [], materials: [], tests: [], battery: [], usage: [], packaging: "", warranty: "", related: [] },
  });
  await audit(admin.id, "product.create", "product", d.id);
  redirect(`/admin/produits/${d.id}?ok=1`);
}

/* ---------- Déclinaisons (couleurs d'un produit) ---------- */

const VariantSchema = z.object({
  sku: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,40}$/, "Référence : lettres, chiffres et tirets"),
  lowStockThreshold: z.coerce.number().int().min(0).max(10_000),
  imageFront: imageUrl,
  imageSide: imageUrl,
  active: z.boolean(),
});

export async function updateVariant(formData: FormData) {
  const { admin } = await requireAdmin();
  const idParsed = z.coerce.number().int().positive().safeParse(formData.get("variantId"));
  if (!idParsed.success) return fail("/admin/produits", "Déclinaison introuvable");
  const variantId = idParsed.data;
  const variant = await db.query.variants.findFirst({ where: eq(schema.variants.id, variantId) });
  if (!variant) return fail("/admin/produits", "Déclinaison introuvable");
  const path = `/admin/produits/${encodeURIComponent(variant.productId)}`;

  const parsed = VariantSchema.safeParse({
    sku: formData.get("sku"),
    lowStockThreshold: formData.get("lowStockThreshold"),
    imageFront: formData.get("imageFront") ?? "",
    imageSide: formData.get("imageSide") ?? "",
    active: formData.get("active") === "on",
  });
  if (!parsed.success) return fail(path, firstIssue(parsed.error));

  const clash = await db.query.variants.findFirst({
    where: and(eq(schema.variants.sku, parsed.data.sku), sql`${schema.variants.id} <> ${variantId}`),
  });
  if (clash) return fail(path, "Cette référence (SKU) est déjà utilisée");

  await db.update(schema.variants).set(parsed.data).where(eq(schema.variants.id, variantId));
  await audit(admin.id, "variant.update", "variant", String(variantId));
  refreshShop();
  redirect(`${path}?ok=1`);
}

export async function addVariant(formData: FormData) {
  const { admin } = await requireAdmin();
  const productId = String(formData.get("productId") ?? "");
  const finishId = String(formData.get("finishId") ?? "");
  const path = `/admin/produits/${encodeURIComponent(productId)}`;
  const [product, finish] = await Promise.all([
    db.query.products.findFirst({ where: eq(schema.products.id, productId) }),
    db.query.finishes.findFirst({ where: eq(schema.finishes.id, finishId) }),
  ]);
  if (!product || !finish) return fail(path, "Produit ou couleur introuvable");

  const sku = `SFY-${productId.toUpperCase().slice(0, 6)}-${finishId.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8)}`;
  const inserted = await db
    .insert(schema.variants)
    .values({ productId, finishId, sku, stock: 0 })
    .onConflictDoNothing()
    .returning({ id: schema.variants.id });
  if (!inserted.length) return fail(path, "Cette couleur existe déjà pour ce produit (ou la référence est prise)");
  await audit(admin.id, "variant.create", "variant", String(inserted[0].id), { productId, finishId });
  refreshShop();
  redirect(`${path}?ok=1`);
}

/* ---------- Stock ---------- */

const MovementSchema = z.object({
  variantId: z.coerce.number().int().positive(),
  direction: z.enum(["in", "out"]),
  quantity: z.coerce.number().int().min(1, "Quantité : au moins 1").max(100_000),
  reason: z.enum(["restock", "sale", "return", "defective", "after_sales", "influencer", "giveaway", "adjustment"]),
  lot: z.string().trim().max(60),
  note: z.string().trim().max(300),
});

export async function addStockMovement(formData: FormData) {
  const { admin } = await requireAdmin();
  const back = String(formData.get("back") ?? "/admin/stock");
  const safeBack = back.startsWith("/admin/") ? back : "/admin/stock";
  const parsed = MovementSchema.safeParse({
    variantId: formData.get("variantId"),
    direction: formData.get("direction"),
    quantity: formData.get("quantity"),
    reason: formData.get("reason"),
    lot: formData.get("lot") ?? "",
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) return fail(safeBack, firstIssue(parsed.error));
  const d = parsed.data;
  const delta = d.direction === "in" ? d.quantity : -d.quantity;

  const ok = await db.transaction(async (tx) => {
    // Mise à jour atomique : le stock ne peut jamais devenir négatif
    const updated = await tx
      .update(schema.variants)
      .set({ stock: sql`${schema.variants.stock} + ${delta}` })
      .where(and(eq(schema.variants.id, d.variantId), sql`${schema.variants.stock} + ${delta} >= 0`))
      .returning({ id: schema.variants.id });
    if (!updated.length) return false;
    await tx.insert(schema.stockMovements).values({
      variantId: d.variantId,
      delta,
      reason: d.reason,
      lot: d.lot || null,
      note: d.note || null,
      adminId: admin.id,
    });
    return true;
  });
  if (!ok) return fail(safeBack, "Stock insuffisant pour cette sortie");
  await audit(admin.id, "stock.move", "variant", String(d.variantId), { delta, reason: d.reason });
  refreshShop();
  redirect(`${safeBack}?ok=1`);
}

/* ---------- Couleurs ---------- */

const FinishSchema = z.object({
  name: z.string().trim().min(2).max(40),
  body: z.string().trim().regex(colorRe, "Couleur au format #RRGGBB"),
  accent: z.string().trim().regex(colorRe, "Couleur au format #RRGGBB"),
});

export async function updateFinish(formData: FormData) {
  const { admin } = await requireAdmin({ owner: true });
  const id = String(formData.get("id") ?? "");
  const parsed = FinishSchema.safeParse({ name: formData.get("name"), body: formData.get("body"), accent: formData.get("accent") });
  if (!parsed.success) return fail("/admin/couleurs", firstIssue(parsed.error));
  const done = await db.update(schema.finishes).set(parsed.data).where(eq(schema.finishes.id, id)).returning({ id: schema.finishes.id });
  if (!done.length) return fail("/admin/couleurs", "Couleur introuvable");
  await audit(admin.id, "finish.update", "finish", id);
  refreshShop();
  redirect("/admin/couleurs?ok=1");
}

export async function createFinish(formData: FormData) {
  const { admin } = await requireAdmin({ owner: true });
  const parsed = FinishSchema.extend({
    id: z.string().trim().toLowerCase().regex(slugRe, "Identifiant : minuscules, chiffres et tirets").max(40),
    collectionId: z.string(),
  }).safeParse({
    id: formData.get("id"),
    collectionId: formData.get("collectionId"),
    name: formData.get("name"),
    body: formData.get("body"),
    accent: formData.get("accent"),
  });
  if (!parsed.success) return fail("/admin/couleurs", firstIssue(parsed.error));
  const col = await db.query.collections.findFirst({ where: eq(schema.collections.id, parsed.data.collectionId) });
  if (!col) return fail("/admin/couleurs", "Collection introuvable");
  const inserted = await db
    .insert(schema.finishes)
    .values({ ...parsed.data, sort: 999 })
    .onConflictDoNothing()
    .returning({ id: schema.finishes.id });
  if (!inserted.length) return fail("/admin/couleurs", "Cet identifiant de couleur existe déjà");
  await audit(admin.id, "finish.create", "finish", parsed.data.id);
  refreshShop();
  redirect("/admin/couleurs?ok=1");
}

/* ---------- Livraison ---------- */

export async function updateShipping(formData: FormData) {
  const { admin } = await requireAdmin({ owner: true });
  const parsed = z
    .object({
      freeFrom: chf,
      standardPrice: chf,
      standardDelay: z.string().trim().min(2).max(60),
      priorityPrice: chf,
      priorityDelay: z.string().trim().min(2).max(60),
    })
    .safeParse({
      freeFrom: formData.get("freeFrom"),
      standardPrice: formData.get("standardPrice"),
      standardDelay: formData.get("standardDelay"),
      priorityPrice: formData.get("priorityPrice"),
      priorityDelay: formData.get("priorityDelay"),
    });
  if (!parsed.success) return fail("/admin/livraison", firstIssue(parsed.error));
  const d = parsed.data;
  const value: schema.ShippingSettings = {
    country: "Suisse",
    freeFromCents: d.freeFrom,
    options: [
      { id: "standard", name: "Livraison standard", priceCents: d.standardPrice, delay: d.standardDelay },
      { id: "priority", name: "Livraison prioritaire", priceCents: d.priorityPrice, delay: d.priorityDelay },
    ],
  };
  await db
    .insert(schema.settings)
    .values({ key: "shipping", value })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value, updatedAt: new Date() } });
  await audit(admin.id, "settings.shipping", "settings", "shipping", value);
  refreshShop();
  redirect("/admin/livraison?ok=1");
}

/* ---------- Traductions (allemand, italien, anglais) ---------- */

const TRANSLATED_LOCALES = ["de", "it", "en"] as const;
type TrLocale = (typeof TRANSLATED_LOCALES)[number];

function readLocale(formData: FormData): TrLocale | null {
  const l = String(formData.get("locale") ?? "");
  return (TRANSLATED_LOCALES as readonly string[]).includes(l) ? (l as TrLocale) : null;
}

const short = (v: FormDataEntryValue | null, max: number) => String(v ?? "").trim().slice(0, max);

/** Traduction d'une fiche produit : un champ vide reprend le texte français */
export async function updateProductTranslation(formData: FormData) {
  const { admin } = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const path = `/admin/produits/${encodeURIComponent(id)}`;
  const locale = readLocale(formData);
  if (!locale) return fail(path, "Langue inconnue");
  const product = await db.query.products.findFirst({ where: eq(schema.products.id, id) });
  if (!product) return fail("/admin/produits", "Produit introuvable");

  const details: Partial<ProductDetails> = {};
  const listFields = ["highlights", "materials", "usage", "contents"] as const;
  for (const f of listFields) {
    const v = lines(formData.get(f));
    if (v.length) details[f] = f === "highlights" ? v.slice(0, 6) : v;
  }
  const specFields = ["specs", "tests", "battery"] as const;
  for (const f of specFields) {
    const v = specLines(formData.get(f));
    if (v.length) details[f] = v;
  }
  for (const f of ["packaging", "warranty"] as const) {
    const v = short(formData.get(f), 1000);
    if (v) details[f] = v;
  }

  const tr = {
    name: short(formData.get("name"), 120) || undefined,
    badge: short(formData.get("badge"), 40) || undefined,
    pitch: short(formData.get("pitch"), 300) || undefined,
    description: short(formData.get("description"), 4000) || undefined,
    details,
  };
  const translations = { ...(product.translations ?? {}), [locale]: tr };
  await db.update(schema.products).set({ translations, updatedAt: new Date() }).where(eq(schema.products.id, id));
  await audit(admin.id, "product.translate", "product", id, { locale });
  refreshShop();
  redirect(`${path}?ok=1#trad-${locale}`);
}

/** Noms traduits des couleurs et des collections */
export async function updateFinishTranslations(formData: FormData) {
  const { admin } = await requireAdmin({ owner: true });
  const id = String(formData.get("id") ?? "");
  const kind = String(formData.get("kind") ?? "");
  if (kind === "finish") {
    const translations = Object.fromEntries(
      TRANSLATED_LOCALES.map((l) => [l, short(formData.get(`name_${l}`), 40)]).filter(([, v]) => v),
    );
    const done = await db.update(schema.finishes).set({ translations }).where(eq(schema.finishes.id, id)).returning({ id: schema.finishes.id });
    if (!done.length) return fail("/admin/couleurs", "Couleur introuvable");
  } else if (kind === "collection") {
    const translations = Object.fromEntries(
      TRANSLATED_LOCALES.map((l) => [l, { name: short(formData.get(`name_${l}`), 40) || undefined, tagline: short(formData.get(`tagline_${l}`), 200) || undefined }]),
    );
    const done = await db.update(schema.collections).set({ translations }).where(eq(schema.collections.id, id)).returning({ id: schema.collections.id });
    if (!done.length) return fail("/admin/couleurs", "Collection introuvable");
  } else {
    return fail("/admin/couleurs", "Élément inconnu");
  }
  await audit(admin.id, "finish.translate", kind, id);
  refreshShop();
  redirect("/admin/couleurs?ok=1");
}

/* ---------- Textes du site ---------- */

export async function updateSiteText(formData: FormData) {
  const { admin } = await requireAdmin({ owner: true });
  const key = String(formData.get("key") ?? "");
  const locale = String(formData.get("locale") ?? "");
  if (!isEditableKey(key) || !["fr", "de", "it", "en"].includes(locale)) return fail("/admin/textes", "Texte inconnu");
  const value = String(formData.get("value") ?? "").trim().slice(0, 2000);
  if (value) {
    await db
      .insert(schema.siteTexts)
      .values({ key, locale, value })
      .onConflictDoUpdate({ target: [schema.siteTexts.key, schema.siteTexts.locale], set: { value, updatedAt: new Date() } });
  } else {
    // Champ vidé : retour au texte par défaut
    await db.delete(schema.siteTexts).where(and(eq(schema.siteTexts.key, key), eq(schema.siteTexts.locale, locale)));
  }
  await audit(admin.id, "site_text.update", "site_text", `${key}:${locale}`);
  refreshShop();
  redirect(`/admin/textes?langue=${locale}&ok=1`);
}
