# SAFEYA

Boutique e-commerce premium d'accessoires de sécurité personnelle — *Ta liberté n'a pas d'heure.*

Next.js 16 · TypeScript · PostgreSQL (Drizzle ORM) · Motion

> Produits en développement : visuels, prix et caractéristiques provisoires. Aucune vente pour le moment.

## Démarrer en local

Prérequis : Node.js 22+. Aucune base à installer : en local, PostgreSQL tourne via PGlite.

```bash
npm install
npm run setup        # crée .env.local (adresse de la base + clé de chiffrement aléatoire)
npm run dev          # lance la base (port 5433) et le site (http://localhost:3000)
```

Dans un second terminal, la première fois :

```bash
npm run db:migrate   # crée les tables
npm run db:seed      # charge le catalogue initial (src/data/seed.ts)
npm run admin:create -- prenom@exemple.ch   # crée un compte administrateur (mot de passe demandé)
```

Administration : http://localhost:3000/admin — la double authentification (application type
Google Authenticator) est configurée à la première connexion.

## Paiement (Stripe, mode test)

Le site refuse les clés de production tant que `STRIPE_ALLOW_LIVE=oui` n'est pas défini.

1. Créer un compte sur stripe.com et rester en **mode test**.
2. Dans *Développeurs > Clés API*, copier la clé secrète de test (`sk_test_…`) dans `.env.local` :
   `STRIPE_SECRET_KEY=…`
3. Activer les moyens de paiement souhaités (cartes, TWINT, Apple Pay, Google Pay) dans
   *Paramètres > Moyens de paiement*.
4. Installer la [Stripe CLI](https://docs.stripe.com/stripe-cli), puis transmettre les webhooks au site local :
   ```bash
   stripe login
   stripe listen --forward-to localhost:3000/api/stripe/webhook
   ```
   Copier le secret affiché (`whsec_…`) dans `.env.local` : `STRIPE_WEBHOOK_SECRET=…`
5. Payer avec la carte de test `4242 4242 4242 4242` (date future, CVC quelconque).
   Carte qui exige la validation 3-D Secure : `4000 0027 6000 3184`.

Parcours d'une commande : panier → paiement Stripe → webhook signé → commande « Payée » →
e-mails → admin (préparation, expédition avec suivi, remboursement complet ou partiel, retour).
Le stock est réservé pendant le paiement et rendu automatiquement s'il n'aboutit pas.

## Marketing et conformité

- **Codes promo / influenceurs** : admin > Codes promo. Remise calculée par le serveur, appliquée via un coupon
  Stripe à usage unique ; performances et commissions par influenceur.
- **Campagnes QR** : admin > Campagnes QR. Adresse courte `/q/…`, QR code téléchargeable, scans et ventes comptés.
- **Newsletter** : double inscription (confirmation par e-mail), désinscription en un clic, export des inscrits.
- **Relance de paiement abandonné** : un seul rappel, uniquement aux inscrits confirmés de la newsletter.
- **Cookies** : bandeau de consentement ; Google Analytics, Meta Pixel et TikTok Pixel ne se chargent qu'après accord.
  Renseigner `NEXT_PUBLIC_GA_ID`, `NEXT_PUBLIC_META_PIXEL_ID`, `NEXT_PUBLIC_TIKTOK_PIXEL_ID` pour les activer.
- **Pages légales** (`/cgv`, `/confidentialite`, `/mentions-legales`, `/cookies`, `/livraison-retours`) : modèles à
  compléter (repères « À compléter ») et à faire valider par un juriste avant l'ouverture des ventes.

## Scripts

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Base locale + site en développement |
| `npm run build` | Build de production (la base doit tourner) |
| `npm run db:generate` | Génère une migration SQL après modification de `src/lib/db/schema.ts` |
| `npm run db:migrate` | Applique les migrations |
| `npm run db:seed` | Remplit une base vide (sans effet sur les données existantes) |
| `npm run admin:create -- email [--role=owner\|staff]` | Crée ou réinitialise un administrateur |

## Organisation

- `src/app/(shop)` — boutique (accueil, fiches produits)
- `src/app/admin` — administration (connexion, 2FA, produits, stock, couleurs, livraison, journal, exports CSV)
- `src/lib/db` — schéma et connexion PostgreSQL
- `src/lib/security.ts` — mots de passe (scrypt), chiffrement (AES-256-GCM), codes 2FA (TOTP)
- `src/data/seed.ts` — catalogue initial
- `public/produits/` — images détourées des produits (chemins renseignés dans l'admin)

## Production

Variables à définir (voir `.env.example`) : `DATABASE_URL` (PostgreSQL avec connexion chiffrée),
`ADMIN_SECRET_KEY`, `DB_POOL_MAX`, `TRUSTED_PROXY_HOPS`. Ne jamais commiter `.env.local`.
