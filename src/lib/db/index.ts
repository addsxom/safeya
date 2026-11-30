import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

/**
 * Connexion PostgreSQL. En local : serveur PGlite lancé par `npm run dev`
 * (voir `npm run db`). En production : n'importe quel PostgreSQL via DATABASE_URL.
 */
const globalForDb = globalThis as unknown as { safeyaPool?: Pool };

function createPool() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL manquant : lancez `npm run setup` puis `npm run dev`.");
  // DB_POOL_MAX : connexions par processus (2 en local avec PGlite, plus en production)
  const max = Number(process.env.DB_POOL_MAX) || 10;
  return new Pool({ connectionString: url, max });
}

const pool = globalForDb.safeyaPool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForDb.safeyaPool = pool;

export const db = drizzle(pool, { schema });
export { schema };
