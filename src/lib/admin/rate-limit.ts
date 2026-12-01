import "server-only";

/**
 * Limiteur simple en mémoire (par processus), en complément des protections en base.
 *
 * - Chaque CATÉGORIE (préfixe avant « : », ex. « login », « promo », « qr ») a sa propre
 *   table, de taille bornée : saturer une catégorie (ex. scans QR) n'efface jamais les
 *   compteurs d'une autre (connexion, codes promo…).
 * - Les compteurs GLOBAUX (clé « …:global ») vivent dans une table à part, jamais vidée.
 *
 * À remplacer par un stockage partagé (Redis, table…) si le site tourne sur plusieurs processus.
 */
type Bucket = { count: number; reset: number };

const MAX_KEYS_PER_CATEGORY = 5_000;
const categories = new Map<string, Map<string, Bucket>>();
const globals = new Map<string, Bucket>();

function tableFor(key: string) {
  const cat = key.split(":", 1)[0];
  let t = categories.get(cat);
  if (!t) {
    t = new Map();
    categories.set(cat, t);
  }
  return t;
}

function count(table: Map<string, Bucket>, key: string, limit: number, windowMs: number, bounded: boolean) {
  const now = Date.now();
  const b = table.get(key);
  if (!b || b.reset < now) {
    table.delete(key);
    if (bounded && table.size >= MAX_KEYS_PER_CATEGORY) {
      for (const [k, v] of table) if (v.reset < now) table.delete(k);
      const it = table.keys();
      while (table.size >= MAX_KEYS_PER_CATEGORY) table.delete(it.next().value as string);
    }
    table.set(key, { count: 1, reset: now + windowMs });
    return { ok: limit >= 1, retryInSec: 0 };
  }
  b.count++;
  return { ok: b.count <= limit, retryInSec: Math.ceil((b.reset - now) / 1000) };
}

export function hit(key: string, limit: number, windowMs: number) {
  if (key.endsWith(":global")) return count(globals, key, limit, windowMs, false);
  return count(tableFor(key), key, limit, windowMs, true);
}
