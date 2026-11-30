import "server-only";

/**
 * Limiteur simple en mémoire (par processus), en complément du verrouillage
 * par compte stocké en base. Taille bornée : les entrées les plus anciennes
 * sont retirées au-delà de MAX_KEYS. À remplacer par un stockage partagé
 * (Redis, table…) si le site tourne sur plusieurs processus ou serveurs.
 */
const MAX_KEYS = 5_000;
const buckets = new Map<string, { count: number; reset: number }>();

export function hit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.delete(key);
    if (buckets.size >= MAX_KEYS) {
      for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
      // Toujours plein : on retire les plus anciennes (ordre d'insertion de la Map)
      const it = buckets.keys();
      while (buckets.size >= MAX_KEYS) buckets.delete(it.next().value as string);
    }
    buckets.set(key, { count: 1, reset: now + windowMs });
    return { ok: true, retryInSec: 0 };
  }
  b.count++;
  return { ok: b.count <= limit, retryInSec: Math.ceil((b.reset - now) / 1000) };
}
