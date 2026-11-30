import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/session";

const STATE: Record<string, string> = {
  logged: "Enregistré (non envoyé : aucun service d'envoi configuré)",
  sent: "Envoyé",
  failed: "Échec d'envoi",
  pending: "En attente",
};

export default async function EmailsPage({ searchParams }: { searchParams: Promise<{ voir?: string }> }) {
  await requireAdmin({ owner: true });
  const { voir } = await searchParams;
  const rows = await db.select().from(schema.emailOutbox).orderBy(desc(schema.emailOutbox.id)).limit(100);
  const viewId = Number(voir);
  const selected = Number.isInteger(viewId) ? await db.query.emailOutbox.findFirst({ where: eq(schema.emailOutbox.id, viewId) }) : null;

  return (
    <>
      <header className="page-head">
        <div>
          <h1>E-mails</h1>
          <p className="muted">
            Confirmations, expéditions et remboursements envoyés aux clients.{" "}
            {process.env.RESEND_API_KEY ? "Service d'envoi configuré." : "En local, rien n'est envoyé : les e-mails sont seulement enregistrés ici."}
          </p>
        </div>
      </header>
      {selected && (
        <section className="card">
          <h2>{selected.subject}</h2>
          <p className="muted small">À {selected.to}</p>
          {/* Version texte affichée : aucun HTML injecté dans l'administration */}
          <pre className="mail-preview">{selected.text}</pre>
        </section>
      )}
      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Destinataire</th>
              <th>Objet</th>
              <th>État</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id} className={m.status === "failed" ? "row-warn" : undefined}>
                <td>{m.createdAt.toLocaleString("fr-CH")}</td>
                <td>{m.to}</td>
                <td>
                  <Link href={`/admin/emails?voir=${m.id}`}>{m.subject}</Link>
                </td>
                <td className="small">
                  {STATE[m.status]}
                  {m.error ? ` — ${m.error}` : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
