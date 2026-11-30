import "server-only";
import { and, eq, gt, lt } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db, schema } from "../db";
import { newToken, sha256 } from "../security";

export const SESSION_COOKIE = "safeya_admin";
/** Session complète (après double authentification) */
const SESSION_HOURS = 8;
/** Délai pour saisir le code de double authentification après le mot de passe */
const PENDING_MINUTES = 10;

export type AdminUser = typeof schema.adminUsers.$inferSelect;
export type AdminSession = typeof schema.adminSessions.$inferSelect;

/** Inactivité maximale avant déconnexion automatique */
const IDLE_MINUTES = 60;

/**
 * IP du visiteur. `X-Forwarded-For` est rempli par le client lui-même, sauf
 * derrière un proxy de confiance qui y ajoute l'adresse réelle EN FIN de liste.
 * TRUSTED_PROXY_HOPS = nombre de proxys de confiance devant le site (0 par défaut :
 * l'en-tête est ignoré et l'IP est inconnue ; les limites par compte s'appliquent).
 */
export async function clientInfo() {
  const h = await headers();
  const hops = Math.max(0, Number(process.env.TRUSTED_PROXY_HOPS) || 0);
  let ip: string | null = null;
  if (hops > 0) {
    const list = (h.get("x-forwarded-for") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const candidate = list[list.length - hops];
    if (candidate && /^[0-9a-fA-F.:]{3,45}$/.test(candidate)) ip = candidate;
  }
  return { ip, userAgent: (h.get("user-agent") ?? "").slice(0, 300) };
}

async function setCookie(token: string, expires: Date) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    // Le cookie n'est envoyé qu'aux pages d'administration, jamais à la boutique
    path: "/admin",
    expires,
  });
}

/** Ouvre une session « mot de passe validé, code 2FA en attente ». */
export async function startPendingSession(adminId: number) {
  const token = newToken();
  const expiresAt = new Date(Date.now() + PENDING_MINUTES * 60_000);
  const { ip, userAgent } = await clientInfo();
  await db.insert(schema.adminSessions).values({ id: sha256(token), adminId, mfaPassed: false, ip, userAgent, expiresAt });
  await setCookie(token, expiresAt);
}

/**
 * Double authentification réussie : on remplace la session par une nouvelle
 * (nouveau jeton, protège contre la fixation de session).
 */
export async function upgradeSession(old: AdminSession) {
  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 3_600_000);
  const { ip, userAgent } = await clientInfo();
  await db.transaction(async (tx) => {
    await tx.delete(schema.adminSessions).where(eq(schema.adminSessions.id, old.id));
    await tx.insert(schema.adminSessions).values({ id: sha256(token), adminId: old.adminId, mfaPassed: true, ip, userAgent, expiresAt });
  });
  await setCookie(token, expiresAt);
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(schema.adminSessions).where(eq(schema.adminSessions.id, sha256(token)));
  jar.delete({ name: SESSION_COOKIE, path: "/admin" });
}

/** Session courante (ou null), lue une fois par requête. */
export const getSession = cache(async (): Promise<{ session: AdminSession; admin: AdminUser } | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const rows = await db
    .select()
    .from(schema.adminSessions)
    .innerJoin(schema.adminUsers, eq(schema.adminSessions.adminId, schema.adminUsers.id))
    .where(and(eq(schema.adminSessions.id, sha256(token)), gt(schema.adminSessions.expiresAt, new Date())))
    .limit(1);
  if (!rows[0]) return null;
  const session = rows[0].admin_sessions;
  const now = Date.now();
  // Déconnexion après une période d'inactivité
  if (now - session.lastSeenAt.getTime() > IDLE_MINUTES * 60_000) {
    await db.delete(schema.adminSessions).where(eq(schema.adminSessions.id, session.id));
    return null;
  }
  // Activité enregistrée au plus une fois par minute
  if (now - session.lastSeenAt.getTime() > 60_000) {
    await db.update(schema.adminSessions).set({ lastSeenAt: new Date(now) }).where(eq(schema.adminSessions.id, session.id));
  }
  return { session, admin: rows[0].admin_users };
});

/**
 * À appeler en tête de CHAQUE page et action d'administration.
 * Redirige vers la connexion ou la double authentification si nécessaire.
 */
export async function requireAdmin(opts: { owner?: boolean } = {}) {
  const s = await getSession();
  if (!s) redirect("/admin/login");
  if (!s.session.mfaPassed) redirect(s.admin.totpSecretEnc ? "/admin/2fa" : "/admin/2fa/setup");
  if (opts.owner && s.admin.role !== "owner") redirect("/admin?refus=1");
  return s;
}

/** Session en attente du code 2FA (étape intermédiaire de la connexion). */
export async function requirePendingSession() {
  const s = await getSession();
  if (!s) redirect("/admin/login");
  if (s.session.mfaPassed) redirect("/admin");
  return s;
}

export async function audit(adminId: number | null, action: string, entity?: string, entityId?: string, details?: unknown) {
  const { ip } = await clientInfo();
  await db.insert(schema.auditLog).values({ adminId, action, entity, entityId, details: details ?? null, ip });
}

/** Nettoyage occasionnel des sessions expirées */
export async function purgeExpiredSessions() {
  await db.delete(schema.adminSessions).where(lt(schema.adminSessions.expiresAt, new Date()));
}
