/** Applique les migrations SQL du dossier `drizzle/` à la base (DATABASE_URL). */
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { connect } from "./db.mts";

const { db, pool } = connect();

try {
  await migrate(db, { migrationsFolder: "drizzle" });
  console.log("Base à jour.");
} finally {
  await pool.end();
}
