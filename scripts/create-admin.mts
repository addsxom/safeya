/**
 * Crée (ou réinitialise) un compte administrateur.
 *
 *   npm run admin:create -- prenom@exemple.ch
 *
 * Options : --role=owner|staff (propriétaire par défaut à la création).
 * Le mot de passe est demandé de façon masquée, deux fois. Il peut aussi être
 * transmis par l'entrée standard avec `--password-stdin` (automatisation).
 * La double authentification est configurée à la première connexion.
 * Réinitialiser un compte existant supprime aussi sa double authentification et ses sessions.
 */
import { eq } from "drizzle-orm";
import { stdin, stdout } from "node:process";
import { hashPassword, passwordProblems } from "../src/lib/security.ts";
import { connect } from "./db.mts";

const args = process.argv.slice(2);
const email = args.find((a) => !a.startsWith("--"))?.trim().toLowerCase();
const fromStdin = args.includes("--password-stdin");
// --role=owner|staff. Sans option : propriétaire à la création, rôle inchangé lors d'une réinitialisation.
const roleArg = args.find((a) => a.startsWith("--role="))?.slice(7);
if (roleArg && roleArg !== "owner" && roleArg !== "staff") {
  console.error("--role doit valoir owner ou staff.");
  process.exit(1);
}
const requestedRole = roleArg as "owner" | "staff" | undefined;

if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.error("Usage : npm run admin:create -- adresse@exemple.ch [--role=owner|staff]");
  process.exit(1);
}

function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    stdout.write(question);
    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (ch: string) => {
      for (const c of ch) {
        if (c === "\r" || c === "\n") {
          stdin.setRawMode?.(false);
          stdin.pause();
          stdin.off("data", onData);
          stdout.write("\n");
          return resolve(value);
        }
        if (c === "\u0003") process.exit(130); // Ctrl+C
        if (c === "\u007f" || c === "\b") value = value.slice(0, -1);
        else value += c;
      }
    };
    stdin.on("data", onData);
  });
}

async function readStdin() {
  let data = "";
  for await (const chunk of stdin) data += chunk;
  return data.replace(/\r?\n$/, "");
}

let password: string;
if (fromStdin) {
  password = await readStdin();
} else {
  if (!stdin.isTTY) {
    console.error("Lancez cette commande dans un terminal (ou utilisez --password-stdin).");
    process.exit(1);
  }
  password = await askHidden("Mot de passe : ");
  const confirm = await askHidden("Confirmer : ");
  if (password !== confirm) {
    console.error("Les mots de passe ne correspondent pas.");
    process.exit(1);
  }
}

const problems = passwordProblems(password);
if (problems.length) {
  console.error(`Mot de passe trop faible. Il faut : ${problems.join(", ")}.`);
  process.exit(1);
}

const { db, pool, schema } = connect();
try {
  const passwordHash = await hashPassword(password);
  const existing = await db.query.adminUsers.findFirst({ where: eq(schema.adminUsers.email, email) });
  if (existing) {
    await db
      .update(schema.adminUsers)
      .set({
        passwordHash,
        ...(requestedRole ? { role: requestedRole } : {}),
        totpSecretEnc: null,
        totpPendingEnc: null,
        totpLastStep: null,
        failedAttempts: 0,
        mfaFailedAttempts: 0,
        lockedUntil: null,
      })
      .where(eq(schema.adminUsers.id, existing.id));
    await db.delete(schema.adminSessions).where(eq(schema.adminSessions.adminId, existing.id));
    await db.insert(schema.auditLog).values({ adminId: existing.id, action: "admin.reset_cli" });
    console.log(
      `Compte ${email} réinitialisé (${(requestedRole ?? existing.role) === "owner" ? "propriétaire" : "équipe"}) : double authentification à reconfigurer à la prochaine connexion.`,
    );
  } else {
    const role = requestedRole ?? "owner";
    const [created] = await db.insert(schema.adminUsers).values({ email, passwordHash, role }).returning({ id: schema.adminUsers.id });
    await db.insert(schema.auditLog).values({ adminId: created.id, action: "admin.create_cli" });
    console.log(`Compte ${email} créé (${role === "owner" ? "propriétaire" : "équipe"}). Connexion : /admin`);
  }
} finally {
  await pool.end();
}
