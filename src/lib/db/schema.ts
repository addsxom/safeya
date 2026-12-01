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
  /** Traductions : { de: { name, tagline }, … } (le français est dans name/tagline) */
  translations: jsonb("translations").$type<Partial<Record<string, { name?: string; tagline?: string }>>>().notNull().default({}),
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
  /** Nom traduit : { de: "Elfenbein", … } */
  translations: jsonb("translations").$type<Partial<Record<string, string>>>().notNull().default({}),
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

/** Contenu traduisible d'une fiche produit (champ absent = texte français utilisé) */
export type ProductTranslation = {
  name?: string;
  pitch?: string;
  description?: string;
  badge?: string;
  details?: Partial<ProductDetails>;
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
  /** Traductions de la fiche : { de: {…}, it: {…}, en: {…} } */
  translations: jsonb("translations").$type<Partial<Record<string, ProductTranslation>>>().notNull().default({}),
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
  /** Stock bloqué pendant le paiement d'une commande */
  "reservation",
  /** Stock rendu à la vente (paiement abandonné, commande annulée) */
  "release",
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
   Commandes
   ========================================================= */

export const orderStatus = pgEnum("order_status", [
  "pending_payment",
  "paid",
  "preparing",
  "shipped",
  "cancelled",
  "refunded",
  "returned",
]);

export type Address = {
  name: string;
  line1: string;
  line2?: string | null;
  postalCode: string;
  city: string;
  state?: string | null;
  country: string;
};

/** Provenance de la vente (liens de campagne, QR codes…) */
export type Attribution = { source?: string; medium?: string; campaign?: string; referrer?: string };

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    /** Numéro lisible, ex. SFY-2026-000042 */
    number: text("number").notNull().unique(),
    status: orderStatus("status").notNull().default("pending_payment"),
    email: text("email"),
    customerName: text("customer_name"),
    phone: text("phone"),
    shippingAddress: jsonb("shipping_address").$type<Address>(),
    shippingMethod: text("shipping_method"),
    shippingCents: integer("shipping_cents").notNull().default(0),
    subtotalCents: integer("subtotal_cents").notNull(),
    discountCents: integer("discount_cents").notNull().default(0),
    totalCents: integer("total_cents").notNull().default(0),
    refundedCents: integer("refunded_cents").notNull().default(0),
    currency: text("currency").notNull().default("chf"),
    stripeSessionId: text("stripe_session_id").unique(),
    stripePaymentIntentId: text("stripe_payment_intent_id"),
    /** Le stock reste réservé jusqu'à cette date si le paiement n'aboutit pas */
    reservedUntil: timestamp("reserved_until", { withTimezone: true }),
    stockReleased: boolean("stock_released").notNull().default(false),
    carrier: text("carrier"),
    trackingNumber: text("tracking_number"),
    attribution: jsonb("attribution").$type<Attribution>(),
    /** false = commande passée avec les clés de TEST Stripe (exclue des statistiques réelles) */
    livemode: boolean("livemode").notNull().default(false),
    /** Langue du client (e-mails, page de paiement) */
    locale: text("locale").notNull().default("fr"),
    /** Invitation à laisser un avis : envoyée à cette date (expédition + 7 jours) */
    reviewInviteAt: timestamp("review_invite_at", { withTimezone: true }),
    reviewInvitedAt: timestamp("review_invited_at", { withTimezone: true }),
    /** Empreinte du jeton du lien d'avis (le jeton brut n'est jamais stocké) */
    reviewTokenHash: text("review_token_hash").unique(),
    /** Clé d'idempotence unique envoyée à Stripe à la création du paiement */
    checkoutKey: text("checkout_key"),
    /** Jeton secret de l'adresse « paiement annulé » (libère le stock immédiatement) */
    cancelToken: text("cancel_token").unique(),
    /** Client à l'origine du paiement (IP ou jeton navigateur, empreinte) : limite les réservations */
    clientKey: text("client_key"),
    /** Code promo utilisé (copie du code + lien), et influenceur crédité */
    promoCode: text("promo_code"),
    promoCodeId: integer("promo_code_id"),
    influencerId: integer("influencer_id"),
    sweepAttempts: integer("sweep_attempts").notNull().default(0),
    nextSweepAt: timestamp("next_sweep_at", { withTimezone: true }),
    note: text("note"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    shippedAt: timestamp("shipped_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("orders_status").on(t.status),
    index("orders_created").on(t.createdAt),
    index("orders_payment_intent").on(t.stripePaymentIntentId),
    index("orders_client_pending").on(t.clientKey, t.status),
    check("orders_refund_le_total", sql`${t.refundedCents} <= ${t.totalCents}`),
  ],
);

/** Lignes de commande : copie figée du produit au moment de l'achat */
export const orderItems = pgTable(
  "order_items",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    variantId: integer("variant_id").references(() => variants.id, { onDelete: "set null" }),
    productId: text("product_id").notNull(),
    productName: text("product_name").notNull(),
    finishName: text("finish_name").notNull(),
    sku: text("sku").notNull(),
    unitPriceCents: integer("unit_price_cents").notNull(),
    /** Coût de revient au moment de la vente (marges) */
    unitCostCents: integer("unit_cost_cents"),
    quantity: integer("quantity").notNull(),
  },
  (t) => [index("order_items_order").on(t.orderId), check("order_items_qty_positive", sql`${t.quantity} > 0`)],
);

/** Historique de chaque commande (changements de statut, expédition, remboursements) */
export const orderEvents = pgTable(
  "order_events",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    message: text("message").notNull(),
    adminId: integer("admin_id").references(() => adminUsers.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("order_events_order").on(t.orderId)],
);

/** Remboursements Stripe (un par identifiant Stripe : effets appliqués une seule fois) */
export const refunds = pgTable(
  "refunds",
  {
    id: text("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    amountCents: integer("amount_cents").notNull(),
    adminId: integer("admin_id").references(() => adminUsers.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("refunds_order").on(t.orderId)],
);

/** Événements Stripe déjà traités : un webhook reçu deux fois n'est appliqué qu'une fois */
export const stripeEvents = pgTable("stripe_events", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
});

export const emailStatus = pgEnum("email_status", ["pending", "sent", "failed", "logged"]);

/** File des e-mails : en local ils sont seulement enregistrés (« logged »), jamais envoyés */
export const emailOutbox = pgTable("email_outbox", {
  id: serial("id").primaryKey(),
  to: text("to").notNull(),
  subject: text("subject").notNull(),
  text: text("text").notNull(),
  html: text("html").notNull(),
  kind: text("kind").notNull(),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
  status: emailStatus("status").notNull().default("pending"),
  error: text("error"),
  /** Tentatives d'envoi (nouvel essai avec délai croissant après un échec) */
  attempts: integer("attempts").notNull().default(0),
  nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  sentAt: timestamp("sent_at", { withTimezone: true }),
});

/* =========================================================
   Avis clients (achats vérifiés uniquement)
   ========================================================= */

export const reviewStatus = pgEnum("review_status", ["pending", "published", "rejected"]);

export const reviews = pgTable(
  "reviews",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: text("product_id").notNull(),
    rating: integer("rating").notNull(),
    title: text("title"),
    body: text("body").notNull(),
    /** Prénom + initiale, saisi par le client */
    authorName: text("author_name").notNull(),
    locale: text("locale").notNull().default("fr"),
    status: reviewStatus("status").notNull().default("pending"),
    /** Réponse publique de SAFEYA (facultative) */
    reply: text("reply"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("reviews_order_product").on(t.orderId, t.productId),
    index("reviews_product_status").on(t.productId, t.status),
    check("reviews_rating_range", sql`${t.rating} BETWEEN 1 AND 5`),
  ],
);

/* =========================================================
   Textes du site modifiables (par langue)
   ========================================================= */

export const siteTexts = pgTable(
  "site_texts",
  {
    /** Chemin dans le dictionnaire, ex. « hero.lead » */
    key: text("key").notNull(),
    locale: text("locale").notNull(),
    value: text("value").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("site_texts_key_locale").on(t.key, t.locale)],
);

/* =========================================================
   Marketing
   ========================================================= */

export const influencers = pgTable("influencers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  /** Compte sur les réseaux (@pseudo) */
  handle: text("handle"),
  network: text("network"),
  /** Commission en pour cent du montant net des commandes (hors livraison) */
  commissionPercent: integer("commission_percent").notNull().default(0),
  active: boolean("active").notNull().default(true),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const promoKind = pgEnum("promo_kind", ["percent", "amount"]);

export const promoCodes = pgTable(
  "promo_codes",
  {
    id: serial("id").primaryKey(),
    /** Code saisi par le client, en majuscules */
    code: text("code").notNull().unique(),
    kind: promoKind("kind").notNull(),
    /** Pour cent (1-90) ou montant en centimes */
    value: integer("value").notNull(),
    minSubtotalCents: integer("min_subtotal_cents").notNull().default(0),
    /** null = illimité */
    maxUses: integer("max_uses"),
    /** Utilisations réservées (paiements en cours) + confirmées */
    uses: integer("uses").notNull().default(0),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    influencerId: integer("influencer_id").references(() => influencers.id, { onDelete: "set null" }),
    active: boolean("active").notNull().default(true),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("promo_value_valid", sql`(${t.kind} = 'percent' AND ${t.value} BETWEEN 1 AND 90) OR (${t.kind} = 'amount' AND ${t.value} > 0)`),
    check("promo_uses_non_negative", sql`${t.uses} >= 0`),
  ],
);

export const subscriberStatus = pgEnum("subscriber_status", ["pending", "confirmed", "unsubscribed"]);

/** Newsletter : inscription confirmée par e-mail (double opt-in), désinscription en un clic */
export const newsletterSubscribers = pgTable("newsletter_subscribers", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  status: subscriberStatus("status").notNull().default("pending"),
  /** Empreinte du jeton de CONFIRMATION (le jeton brut n'est jamais stocké, valable 7 jours) */
  tokenHash: text("token_hash").notNull().unique(),
  /** Jeton de DÉSINSCRIPTION, distinct : empreinte pour la vérification + copie chiffrée pour bâtir les liens des e-mails */
  unsubTokenHash: text("unsub_token_hash").unique(),
  unsubTokenEnc: text("unsub_token_enc"),
  /** Envois de confirmation (plafond par adresse contre le bombardement d'un tiers) */
  confirmSends: integer("confirm_sends").notNull().default(0),
  confirmWindowStart: timestamp("confirm_window_start", { withTimezone: true }),
  source: text("source"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  unsubscribedAt: timestamp("unsubscribed_at", { withTimezone: true }),
});

/** Campagnes physiques : QR code → /q/<slug> → boutique avec paramètres utm */
export const campaigns = pgTable("campaigns", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  source: text("source").notNull(),
  medium: text("medium").notNull().default("qr"),
  campaign: text("campaign").notNull(),
  /** Page d'arrivée (chemin interne uniquement) */
  target: text("target").notNull().default("/"),
  scans: integer("scans").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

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
