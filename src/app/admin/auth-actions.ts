"use server";

import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { hit } from "@/lib/admin/rate-limit";
import {
  audit,
  clientInfo,
  destroySession,
  purgeExpiredSessions,
  requirePendingSession,
  startPendingSession,
  upgradeSession,
  type AdminSession,
  type AdminUser,
} from "@/lib/admin/session";
import { decryptSecret, DUMMY_HASH, encryptSecret, verifyPassword, verifyTotp } from "@/lib/security";

export type FormState = { error?: string } | undefined;

/** Échecs de mot de passe avant verrouillage du compte */
const MAX_FAILURES = 5;
/** Échecs de code 2FA (tous essais confondus) avant verrouillage du compte */
const MAX_MFA_FAILURES = 10;
/** Échecs de code 2FA tolérés sur une même session avant de l'annuler */
const MAX_MFA_PER_SESSION = 5;
const LOCK_MINUTES = 15;
const GENERIC_ERROR = "E-mail ou mot de passe incorrect.";
const MFA_ERROR = "Code incorrect. Vérifiez l'heure de votre téléphone et réessayez.";

const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().max(200).email(),
  password: z.string().min(1).max(200),
});

const lockedNow = (a: Pick<AdminUser, "lockedUntil">) => !!a.lockedUntil && a.lockedUntil > new Date();

/**
 * Enregistre un échec de façon atomique (pas de course entre requêtes parallèles)
 * et verrouille le compte quand le seuil est atteint.
 */
async function recordFailure(adminId: number, kind: "password" | "mfa") {
  const col = kind === "password" ? schema.adminUsers.failedAttempts : schema.adminUsers.mfaFailedAttempts;
  const max = kind === "password" ? MAX_FAILURES : MAX_MFA_FAILURES;
  const [row] = await db
    .update(schema.adminUsers)
    .set(kind === "password" ? { failedAttempts: sql`${col} + 1` } : { mfaFailedAttempts: sql`${col} + 1` })
    .where(eq(schema.adminUsers.id, adminId))
    .returning({ failures: col });
  if (row && row.failures >= max) {
    await db
      .update(schema.adminUsers)
      .set({
        lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000),
        ...(kind === "password" ? { failedAttempts: 0 } : { mfaFailedAttempts: 0 }),
      })
      .where(eq(schema.adminUsers.id, adminId));
    // Verrouillage : toutes les sessions du compte sont fermées
    await db.delete(schema.adminSessions).where(eq(schema.adminSessions.adminId, adminId));
    await audit(adminId, kind === "password" ? "login.lockout" : "mfa.lockout");
    return true;
  }
  return false;
}

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = LoginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { error: GENERIC_ERROR };
  const { email, password } = parsed.data;

  const { ip } = await clientInfo();
  // Limites par IP (si l'IP est fiable) et par adresse e-mail visée
  const byIp = ip ? hit(`login:ip:${ip}`, 10, 15 * 60_000) : { ok: true, retryInSec: 0 };
  const byAccount = hit(`login:acct:${email}`, 10, 15 * 60_000);
  if (!byIp.ok || !byAccount.ok) {
    const wait = Math.max(byIp.retryInSec, byAccount.retryInSec);
    return { error: `Trop de tentatives. Réessayez dans ${Math.ceil(wait / 60)} min.` };
  }

  const admin = await db.query.adminUsers.findFirst({ where: eq(schema.adminUsers.email, email) });
  // Toujours calculer un hash, même si le compte n'existe pas (temps de réponse constant)
  const ok = await verifyPassword(password, admin?.passwordHash ?? DUMMY_HASH);

  if (!admin) {
    await audit(null, "login.unknown");
    return { error: GENERIC_ERROR };
  }
  // Compte verrouillé : même message qu'un échec ordinaire (ne révèle pas l'existence du compte)
  if (lockedNow(admin)) {
    await audit(admin.id, "login.locked");
    return { error: GENERIC_ERROR };
  }
  if (!ok) {
    await recordFailure(admin.id, "password");
    await audit(admin.id, "login.fail");
    return { error: GENERIC_ERROR };
  }

  await db.update(schema.adminUsers).set({ failedAttempts: 0 }).where(eq(schema.adminUsers.id, admin.id));
  await purgeExpiredSessions();
  await startPendingSession(admin.id);
  await audit(admin.id, "login.password_ok");
  redirect(admin.totpSecretEnc ? "/admin/2fa" : "/admin/2fa/setup");
}

const CodeSchema = z.object({ code: z.string().trim().regex(/^\d{3}\s?\d{3}$/) });

/** Contrôles communs avant de vérifier un code 2FA */
async function preMfa(session: AdminSession, admin: AdminUser): Promise<FormState | null> {
  if (lockedNow(admin)) {
    await db.delete(schema.adminSessions).where(eq(schema.adminSessions.id, session.id));
    redirect("/admin/login?expire=1");
  }
  const { ip } = await clientInfo();
  const byAccount = hit(`mfa:acct:${admin.id}`, 10, 15 * 60_000);
  const byIp = ip ? hit(`mfa:ip:${ip}`, 20, 15 * 60_000) : { ok: true };
  if (!byAccount.ok || !byIp.ok) return { error: "Trop de tentatives. Patientez quelques minutes." };
  return null;
}

async function failMfa(session: AdminSession, admin: AdminUser): Promise<FormState> {
  await audit(admin.id, "mfa.fail");
  const locked = await recordFailure(admin.id, "mfa");
  // Incrément atomique sur la session
  const [row] = await db
    .update(schema.adminSessions)
    .set({ mfaFailures: sql`${schema.adminSessions.mfaFailures} + 1` })
    .where(eq(schema.adminSessions.id, session.id))
    .returning({ failures: schema.adminSessions.mfaFailures });
  if (locked || !row || row.failures >= MAX_MFA_PER_SESSION) {
    await db.delete(schema.adminSessions).where(eq(schema.adminSessions.id, session.id));
    redirect("/admin/login?expire=1");
  }
  return { error: MFA_ERROR };
}

async function mfaSucceeded(session: AdminSession, adminId: number) {
  await db.update(schema.adminUsers).set({ mfaFailedAttempts: 0 }).where(eq(schema.adminUsers.id, adminId));
  await upgradeSession(session);
}

/** Saisie du code à chaque connexion */
export async function verifyMfa(_prev: FormState, formData: FormData): Promise<FormState> {
  const { session, admin } = await requirePendingSession();
  if (!admin.totpSecretEnc) redirect("/admin/2fa/setup");
  const blocked = await preMfa(session, admin);
  if (blocked) return blocked;
  const parsed = CodeSchema.safeParse({ code: formData.get("code") });
  if (!parsed.success) return { error: "Entrez les 6 chiffres affichés par votre application." };

  const step = verifyTotp(decryptSecret(admin.totpSecretEnc), parsed.data.code, admin.totpLastStep);
  if (step === null) return failMfa(session, admin);

  // Anti-rejeu : ce pas de temps n'est accepté qu'une fois (mise à jour conditionnelle)
  const updated = await db
    .update(schema.adminUsers)
    .set({ totpLastStep: step })
    .where(sql`${schema.adminUsers.id} = ${admin.id} AND (${schema.adminUsers.totpLastStep} IS NULL OR ${schema.adminUsers.totpLastStep} < ${step})`)
    .returning({ id: schema.adminUsers.id });
  if (!updated.length) return failMfa(session, admin);

  await mfaSucceeded(session, admin.id);
  await audit(admin.id, "login.success");
  redirect("/admin");
}

/** Première configuration : valide le code généré à partir du secret en attente */
export async function confirmMfaSetup(_prev: FormState, formData: FormData): Promise<FormState> {
  const { session, admin } = await requirePendingSession();
  if (admin.totpSecretEnc) redirect("/admin/2fa");
  if (!admin.totpPendingEnc) redirect("/admin/2fa/setup");
  const blocked = await preMfa(session, admin);
  if (blocked) return blocked;
  const parsed = CodeSchema.safeParse({ code: formData.get("code") });
  if (!parsed.success) return { error: "Entrez les 6 chiffres affichés par votre application." };

  const secret = decryptSecret(admin.totpPendingEnc);
  const step = verifyTotp(secret, parsed.data.code, null);
  if (step === null) return failMfa(session, admin);

  // Activation conditionnelle : échoue si une autre requête l'a déjà activée entre-temps
  const done = await db
    .update(schema.adminUsers)
    .set({ totpSecretEnc: encryptSecret(secret), totpPendingEnc: null, totpLastStep: step })
    .where(sql`${schema.adminUsers.id} = ${admin.id} AND ${schema.adminUsers.totpSecretEnc} IS NULL`)
    .returning({ id: schema.adminUsers.id });
  if (!done.length) redirect("/admin/2fa");

  await mfaSucceeded(session, admin.id);
  await audit(admin.id, "mfa.enabled");
  redirect("/admin");
}

export async function logout() {
  await destroySession();
  redirect("/admin/login");
}
