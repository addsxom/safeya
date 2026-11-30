/** Connexion partagée par les scripts (hors Next.js). */
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/lib/db/schema.ts";

export function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL manquant : lancez `npm run setup`.");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: url, max: 1 });
  return { db: drizzle(pool, { schema }), pool, schema };
}
