/**
 * Crée `.env.local` (jamais commité) avec l'adresse de la base locale et une
 * clé de chiffrement aléatoire. Ne remplace pas un fichier existant et
 * n'affiche aucun secret.
 */
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";

const FILE = ".env.local";

if (existsSync(FILE)) {
  console.log(`${FILE} existe déjà : rien à faire.`);
  process.exit(0);
}

const content = [
  "# Base de données locale (serveur PGlite lancé par `npm run dev`)",
  "DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5433/postgres",
  "# Connexions par processus (PGlite local : rester bas)",
  "DB_POOL_MAX=2",
  "",
  "# Clé de chiffrement des secrets de double authentification (32 octets, base64).",
  "# Ne jamais la partager. La changer rend illisibles les secrets 2FA existants.",
  `ADMIN_SECRET_KEY=${randomBytes(32).toString("base64")}`,
  "",
].join("\n");

writeFileSync(FILE, content, { mode: 0o600 });
console.log(`${FILE} créé.`);
