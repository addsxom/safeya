import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/session";

const LABEL: Record<string, string> = { pending: "En attente de confirmation", confirmed: "Inscrit", unsubscribed: "Désinscrit" };

export default async function NewsletterPage() {
  await requireAdmin({ owner: true });
  const counts = await db
    .select({ status: schema.newsletterSubscribers.status, n: sql<number>`count(*)::int` })
    .from(schema.newsletterSubscribers)
    .groupBy(schema.newsletterSubscribers.status);
  const confirmed = await db
    .select()
    .from(schema.newsletterSubscribers)
    .where(eq(schema.newsletterSubscribers.status, "confirmed"))
    .orderBy(desc(schema.newsletterSubscribers.confirmedAt))
    .limit(200);

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Newsletter</h1>
          <p className="muted">
            Inscriptions confirmées par e-mail (double opt-in). Pour les envois, exportez la liste vers votre outil d&apos;e-mailing
            et incluez toujours un lien de désinscription.
          </p>
        </div>
        <a className="a-btn" href="/admin/export/newsletter">
          Exporter les inscrits (CSV)
        </a>
      </header>
      <section className="kpis">
        {["confirmed", "pending", "unsubscribed"].map((s) => (
          <div key={s} className="kpi">
            <span>{LABEL[s]}</span>
            <strong>{counts.find((c) => c.status === s)?.n ?? 0}</strong>
          </div>
        ))}
      </section>
      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>E-mail</th>
              <th>Source</th>
              <th>Confirmé le</th>
            </tr>
          </thead>
          <tbody>
            {confirmed.map((s) => (
              <tr key={s.id}>
                <td>{s.email}</td>
                <td>{s.source ?? "—"}</td>
                <td>{s.confirmedAt?.toLocaleDateString("fr-CH") ?? "—"}</td>
              </tr>
            ))}
            {confirmed.length === 0 && (
              <tr>
                <td colSpan={3} className="muted">
                  Aucun inscrit confirmé.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
