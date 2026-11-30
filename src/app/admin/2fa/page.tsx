import { redirect } from "next/navigation";
import { requirePendingSession } from "@/lib/admin/session";
import { AuthForm } from "../AuthForm";
import { logout, verifyMfa } from "../auth-actions";

export default async function MfaPage() {
  const { admin } = await requirePendingSession();
  if (!admin.totpSecretEnc) redirect("/admin/2fa/setup");
  return (
    <main className="auth">
      <div className="auth-card">
        <p className="auth-logo">SAFEYA</p>
        <h1>Double authentification</h1>
        <p className="auth-note">Saisissez le code à 6 chiffres affiché par votre application d&apos;authentification.</p>
        <AuthForm
          action={verifyMfa}
          submit="Valider"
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
