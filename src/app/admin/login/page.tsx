import { redirect } from "next/navigation";
import { getSession } from "@/lib/admin/session";
import { AuthForm } from "../AuthForm";
import { login } from "../auth-actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ expire?: string }> }) {
  const s = await getSession();
  if (s?.session.mfaPassed) redirect("/admin");
  const { expire } = await searchParams;
  return (
    <main className="auth">
      <div className="auth-card">
        <p className="auth-logo">SAFEYA</p>
        <h1>Administration</h1>
        {expire && <p className="form-info">Session expirée, reconnectez-vous.</p>}
        <AuthForm
          action={login}
          submit="Continuer"
          fields={[
            { name: "email", label: "E-mail", type: "email", autoComplete: "username" },
            { name: "password", label: "Mot de passe", type: "password", autoComplete: "current-password" },
          ]}
        />
        <p className="auth-note">Accès réservé. La double authentification est obligatoire.</p>
      </div>
    </main>
  );
}
