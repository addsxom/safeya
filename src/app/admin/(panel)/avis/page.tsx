import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/session";
import { Flash } from "../Flash";
import { moderateReview, replyReview } from "./actions";

const TABS = [
  { id: "pending", label: "À modérer" },
  { id: "published", label: "Publiés" },
  { id: "rejected", label: "Refusés" },
] as const;
type Status = (typeof TABS)[number]["id"];

const ACTION_LABEL: Record<Status, string> = { published: "Publier", rejected: "Refuser", pending: "Remettre en attente" };

/** Modération des avis clients (achats vérifiés) */
export default async function ReviewsAdminPage({ searchParams }: { searchParams: Promise<{ statut?: string; ok?: string; erreur?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status: Status = TABS.find((t) => t.id === sp.statut)?.id ?? "pending";

  const [rows, counts] = await Promise.all([
    db
      .select({ r: schema.reviews, orderNumber: schema.orders.number, orderId: schema.orders.id })
      .from(schema.reviews)
      .innerJoin(schema.orders, eq(schema.reviews.orderId, schema.orders.id))
      .where(eq(schema.reviews.status, status))
      .orderBy(desc(schema.reviews.createdAt))
      .limit(200),
    db.select({ s: schema.reviews.status, n: sql<number>`count(*)::int` }).from(schema.reviews).groupBy(schema.reviews.status),
  ]);
  const count = Object.fromEntries(counts.map((c) => [c.s, c.n])) as Partial<Record<Status, number>>;

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Avis clients</h1>
          <p className="muted">
            Seuls les clients ayant reçu leur commande peuvent laisser un avis (lien personnel envoyé 7 jours après l&apos;expédition).
            Publiez les avis authentiques, même critiques ; refusez seulement les contenus injurieux, hors sujet ou contenant des
            données personnelles.
          </p>
        </div>
      </header>
      <Flash ok={sp.ok} erreur={sp.erreur} />
      <nav className="lang-tabs" aria-label="Statut">
        {TABS.map((t) => (
          <Link key={t.id} href={`/admin/avis?statut=${t.id}`} className={`a-btn${t.id === status ? " a-btn--gold" : ""}`}>
            {t.label} ({count[t.id] ?? 0})
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <section className="card">
          <p className="muted">Aucun avis dans cette liste.</p>
        </section>
      ) : (
        rows.map(({ r, orderNumber, orderId }) => (
          <section key={r.id} className="card review-admin">
            <div className="review-admin-head">
              <strong className="review-admin-stars" aria-label={`${r.rating} sur 5`}>
                {"★".repeat(r.rating)}
                <span className="muted">{"★".repeat(5 - r.rating)}</span>
              </strong>
              <span>{r.authorName}</span>
              <span className="muted small">
                {r.productId} · {r.locale.toUpperCase()} · <Link href={`/admin/commandes/${orderId}`}>{orderNumber}</Link> ·{" "}
                {r.createdAt.toLocaleDateString("fr-CH")}
              </span>
            </div>
            {r.title && <h3>{r.title}</h3>}
            <p className="review-admin-body">{r.body}</p>
            <div className="inline-form">
              {(["published", "rejected", "pending"] as const)
                .filter((s) => s !== r.status)
                .map((s) => (
                  <form key={s} action={moderateReview}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="status" value={s} />
                    <input type="hidden" name="filter" value={status} />
                    <button className={`a-btn${s === "published" ? " a-btn--gold" : ""}`} type="submit">
                      {ACTION_LABEL[s]}
                    </button>
                  </form>
                ))}
            </div>
            <form action={replyReview} className="text-row">
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="filter" value={status} />
              <label className="field">
                <span>Réponse publique de SAFEYA (facultative)</span>
                <textarea name="reply" defaultValue={r.reply ?? ""} rows={2} maxLength={1000} />
              </label>
              <button className="a-btn" type="submit">
                Enregistrer la réponse
              </button>
            </form>
          </section>
        ))
      )}
    </>
  );
}
