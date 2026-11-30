import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/* =========================================================
   Catalogue
   ========================================================= */

export const collections = pgTable("collections", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  tagline: text("tagline").notNull().default(""),
  sort: integer("sort").notNull().default(0),
});

export const finishes = pgTable("finishes", {
  id: text("id").primaryKey(),
  collectionId: text("collection_id")
    .notNull()
    .references(() => collections.id, { onUpdate: "cascade" }),
  name: text("name").notNull(),
  /** Couleur de la coque (#RRGGBB) */
  body: text("body").notNull(),
  /** Couleur des détails métalliques (#RRGGBB) */
  accent: text("accent").notNull(),
  sort: integer("sort").notNull().default(0),
});

export type Spec = { label: string; value: string; pending?: boolean };

/** Contenus éditoriaux d'une fiche produit (modifiables dans l'admin) */
export type ProductDetails = {
  highlights: string[];
  specs: Spec[];
  materials: string[];
  tests: Spec[];
  battery: Spec[];
  usage: string[];
  packaging: string;
  warranty: string;
  contents?: string[];
  related: string[];
};

export const productLine = pgEnum("product_line", ["Essential", "Connect", "Coffret"]);

export const products = pgTable("products", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  line: productLine("line").notNull(),
  /** Prix de vente TTC en centimes de CHF */
  priceCents: integer("price_cents").notNull(),
  /** Coût de revient en centimes (pour les marges estimées) — jamais affiché au client */
  costCents: integer("cost_cents"),
  pitch: text("pitch").notNull().default(""),
  description: text("description").notNull().default(""),
  badge: text("badge"),
  dark: boolean("dark").notNull().default(false),
  /** Visible dans la boutique */
  active: boolean("active").notNull().default(true),
  /** Prix et caractéristiques provisoires (affiche les mentions « provisoire ») */
  provisional: boolean("provisional").notNull().default(true),
  details: jsonb("details").$type<ProductDetails>().notNull(),
  sort: integer("sort").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Une déclinaison vendable = un produit dans une couleur, avec sa référence et son stock */
export const variants = pgTable(
  "variants",
  {
    id: serial("id").primaryKey(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade", onUpdate: "cascade" }),
    finishId: text("finish_id")
      .notNull()
      .references(() => finishes.id, { onUpdate: "cascade" }),
    sku: text("sku").notNull().unique(),
    /** Stock vendable */
    stock: integer("stock").notNull().default(0),
    /** Seuil d'alerte de stock faible */
    lowStockThreshold: integer("low_stock_threshold").notNull().default(5),
    imageFront: text("image_front"),
    imageSide: text("image_side"),
    active: boolean("active").notNull().default(true),
  },
  (t) => [
    uniqueIndex("variants_product_finish").on(t.productId, t.finishId),
    // Garde-fou en base : aucun chemin (admin, commandes, scripts) ne peut rendre le stock négatif
    check("variants_stock_non_negative", sql`${t.stock} >= 0`),
  ],
);

/**
 * Journal des mouvements de stock : chaque entrée/sortie est tracée avec son motif
 * (réassort, vente, défectueux, SAV, influenceurs, dons…) et son numéro de lot.
 */
export const stockReason = pgEnum("stock_reason", [
  "restock",
  "sale",
  "return",
  "defective",
  "after_sales",
  "influencer",
  "giveaway",
  "adjustment",
]);

export const stockMovements = pgTable(
  "stock_movements",
  {
    id: serial("id").primaryKey(),
    variantId: integer("variant_id")
      .notNull()
      .references(() => variants.id, { onDelete: "cascade" }),
    delta: integer("delta").notNull(),
    reason: stockReason("reason").notNull(),
    lot: text("lot"),
    note: text("note"),
    adminId: integer("admin_id").references(() => adminUsers.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("stock_movements_variant").on(t.variantId)],
);

/** Réglages modifiables (livraison, etc.) */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type ShippingSettings = {
  country: string;
  freeFromCents: number;
  options: { id: string; name: string; priceCents: number; delay: string }[];
};

/* =========================================================
   Administration
   ========================================================= */

export const adminRole = pgEnum("admin_role", ["owner", "staff"]);

export const adminUsers = pgTable("admin_users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull().default(""),
  passwordHash: text("password_hash").notNull(),
  role: adminRole("role").notNull().default("staff"),
  /** Secret TOTP chiffré (AES-256-GCM) — null tant que la double authentification n'est pas configurée */
  totpSecretEnc: text("totp_secret_enc"),
  /** Secret en cours d'activation (chiffré) */
  totpPendingEnc: text("totp_pending_enc"),
  /** Dernier pas de temps TOTP accepté (anti-rejeu) */
  totpLastStep: integer("totp_last_step"),
  failedAttempts: integer("failed_attempts").notNull().default(0),
  /** Échecs de code 2FA (compte entier, indépendant des sessions) */
  mfaFailedAttempts: integer("mfa_failed_attempts").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const adminSessions = pgTable(
  "admin_sessions",
  {
    /** Empreinte SHA-256 du jeton (le jeton brut n'est jamais stocké) */
    id: text("id").primaryKey(),
    adminId: integer("admin_id")
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    /** true une fois le code de double authentification validé */
    mfaPassed: boolean("mfa_passed").notNull().default(false),
    mfaFailures: integer("mfa_failures").notNull().default(0),
    ip: text("ip"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** Dernière activité : la session expire après une période d'inactivité */
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("admin_sessions_admin").on(t.adminId)],
);

/** Journal d'audit des actions sensibles de l'administration */
export const auditLog = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  adminId: integer("admin_id").references(() => adminUsers.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  entity: text("entity"),
  entityId: text("entity_id"),
  details: jsonb("details"),
  ip: text("ip"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().default(sql`now()`),
});
