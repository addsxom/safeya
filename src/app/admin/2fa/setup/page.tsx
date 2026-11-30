import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { db, schema } from "@/lib/db";
import { requirePendingSession } from "@/lib/admin/session";
import { decryptSecret, encryptSecret, newTotpSecret, otpauthUrl } from "@/lib/security";
import { AuthForm } from "../../AuthForm";
import { confirmMfaSetup, logout } from "../../auth-actions";

/** Première connexion : configuration obligatoire de la double authentification. */
export default async function MfaSetupPage() {
  const { admin } = await requirePendingSession();
  if (admin.totpSecretEnc) redirect("/admin/2fa");

  // Le secret en attente est conservé (chiffré) jusqu'à validation, pour que le QR code reste le même
  let secret: string;
  if (admin.totpPendingEnc) {
    secret = decryptSecret(admin.totpPendingEnc);
  } else {
    secret = newTotpSecret();
    await db.update(schema.adminUsers).set({ totpPendingEnc: encryptSecret(secret) }).where(eq(schema.adminUsers.id, admin.id));
  }

  const svg = await QRCode.toString(otpauthUrl(secret, admin.email), { type: "svg", margin: 1, color: { dark: "#151316", light: "#f8f3ec" } });
  const grouped = secret.match(/.{1,4}/g)!.join(" ");

  return (
    <main className="auth">
      <div className="auth-card auth-card--wide">
        <p className="auth-logo">SAFEYA</p>
        <h1>Activer la double authentification</h1>
        <ol className="auth-steps">
          <li>Ouvrez une application d&apos;authentification (Google Authenticator, Microsoft Authenticator, 1Password…).</li>
          <li>Scannez ce QR code, ou saisissez la clé à la main.</li>
          <li>Entrez le code à 6 chiffres affiché pour terminer.</li>
        </ol>
        <div className="qr" dangerouslySetInnerHTML={{ __html: svg }} aria-label="QR code de configuration" role="img" />
        <p className="secret-key">
          Clé : <code>{grouped}</code>
        </p>
        <AuthForm
          action={confirmMfaSetup}
          submit="Activer"
          fields={[
            { name: "code", label: "Code", type: "text", autoComplete: "one-time-code", inputMode: "numeric", pattern: "[0-9 ]{6,7}", maxLength: 7 },
          ]}
        />
        <form action={logout}>
          <button className="a-link" type="submit">
            Annuler
          </button>
        </form>
      </div>
    </main>
  );
}
