import { and, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/session";
import { formatCHF } from "@/lib/catalog";
import { describePromo } from "@/lib/promo";
import { stripeMode } from "@/lib/stripe";
import { Flash, type FlashParams } from "../Flash";
import { createInfluencer, createPromo, toggleInfluencer, togglePromo } from "../marketing-actions";

const SOLD = ["paid", "preparing", "shipped", "refunded", "returned"] as const;
const chf = (c: number) => formatCHF(c / 100);

export default async function PromosPage({ searchParams }: { searchParams: FlashParams }) {
  await requireAdmin({ owner: true });
  const flash = await searchParams;
  const live = stripeMode() === "live";

  const [promos, influencers] = await Promise.all([
    db
      .select({ p: schema.promoCodes, inf: schema.influencers.name })
      .from(schema.promoCodes)
      .leftJoin(schema.influencers, eq(schema.promoCodes.influencerId, schema.influencers.id))
      .orderBy(desc(schema.promoCodes.createdAt)),
    db.select().from(schema.influencers).orderBy(desc(schema.influencers.createdAt)),
  ]);

  // Performance : commandes payées (net = total − livraison − remboursements)
  const net = sql<number>`coalesce(sum(${schema.orders.totalCents} - ${schema.orders.shippingCents} - ${schema.orders.refundedCents}), 0)::int`;
  const soldWhere = and(inArray(schema.orders.status, [...SOLD]), eq(schema.orders.livemode, live));
  const [byPromo, byInfluencer] = await Promise.all([
    db
      .select({ id: schema.orders.promoCodeId, orders: sql<number>`count(*)::int`, net, discount: sql<number>`coalesce(sum(${schema.orders.discountCents}),0)::int` })
      .from(schema.orders)
      .where(and(soldWhere, isNotNull(schema.orders.promoCodeId)))
      .groupBy(schema.orders.promoCodeId),
    db
      .select({ id: schema.orders.influencerId, orders: sql<number>`count(*)::int`, net })
      .from(schema.orders)
      .where(and(soldWhere, isNotNull(schema.orders.influencerId)))
      .groupBy(schema.orders.influencerId),
  ]);

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Codes promo et influenceurs</h1>
          <p className="muted">
            Remise appliquée sur les articles (hors livraison), vérifiée par le serveur au paiement. Performances calculées sur
            les commandes payées{live ? "" : " de test"}.
          </p>
        </div>
      </header>
      <Flash {...flash} />

      <section className="card">
        <h2>Codes promo</h2>
        <table className="table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Remise</th>
              <th>Conditions</th>
              <th>Utilisations</th>
              <th>Ventes</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>
            {promos.map(({ p, inf }) => {
              const perf = byPromo.find((b) => b.id === p.id);
              const expired = p.endsAt && p.endsAt < new Date();
              return (
                <tr key={p.id} className={p.active && !expired ? undefined : "row-muted"}>
                  <td>
                    <code>{p.code}</code>
                    {inf && <div className="muted small">{inf}</div>}
                  </td>
                  <td>{describePromo(p)}</td>
                  <td className="small">
                    {p.minSubtotalCents > 0 && <div>dès {chf(p.minSubtotalCents)}</div>}
                    {p.startsAt && <div>du {p.startsAt.toLocaleDateString("fr-CH")}</div>}
                    {p.endsAt && <div>au {p.endsAt.toLocaleDateString("fr-CH")}</div>}
                    {!p.minSubtotalCents && !p.startsAt && !p.endsAt && <span className="muted">aucune</span>}
                  </td>
                  <td>
                    {p.uses}
                    {p.maxUses !== null ? ` / ${p.maxUses}` : ""}
                  </td>
                  <td className="small">
                    {perf ? (
                      <>
                        {perf.orders} cmd · {chf(perf.net)}
                        <div className="muted">remises : {chf(perf.discount)}</div>
                      </>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td>
                    <form action={togglePromo}>
                      <input type="hidden" name="id" value={p.id} />
                      <button className="a-btn" type="submit">
                        {p.active ? "Désactiver" : "Activer"}
                      </button>
                    </form>
                  </td>
                </tr>
              );
            })}
            {promos.length === 0 && (
              <tr>
                <td colSpan={6} className="muted">
                  Aucun code pour l&apos;instant.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <h2>Nouveau code</h2>
        <form action={createPromo} className="form-grid">
          <label className="field">
            <span>Code</span>
            <input name="code" required maxLength={30} placeholder="LANCEMENT10" style={{ textTransform: "uppercase" }} />
          </label>
          <label className="field">
            <span>Type de remise</span>
            <select name="kind" defaultValue="percent">
              <option value="percent">Pourcentage</option>
              <option value="amount">Montant fixe (CHF)</option>
            </select>
          </label>
          <label className="field">
            <span>Valeur (% ou CHF)</span>
            <input name="value" required inputMode="decimal" placeholder="10" />
          </label>
          <label className="field">
            <span>Achat minimum (CHF, facultatif)</span>
            <input name="minSubtotal" inputMode="decimal" />
          </label>
          <label className="field">
            <span>Utilisations max. (facultatif)</span>
            <input name="maxUses" inputMode="numeric" />
          </label>
          <label className="field">
            <span>Début (facultatif)</span>
            <input name="startsAt" type="datetime-local" />
          </label>
          <label className="field">
            <span>Fin (facultatif)</span>
            <input name="endsAt" type="datetime-local" />
          </label>
          <label className="field">
            <span>Influenceur crédité (facultatif)</span>
            <select name="influencerId" defaultValue="">
              <option value="">— aucun —</option>
              {influencers
                .filter((i) => i.active)
                .map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
            </select>
          </label>
          <label className="field">
            <span>Note interne</span>
            <input name="note" maxLength={200} />
          </label>
          <div className="form-actions">
            <button className="a-btn a-btn--gold" type="submit">
              Créer le code
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <h2>Influenceurs et affiliés</h2>
        <table className="table">
          <thead>
            <tr>
              <th>Nom</th>
              <th>Réseau</th>
              <th>Commandes</th>
              <th>Ventes nettes</th>
              <th>Commission due</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {influencers.map((i) => {
              const perf = byInfluencer.find((b) => b.id === i.id);
              return (
                <tr key={i.id} className={i.active ? undefined : "row-muted"}>
                  <td>
                    {i.name}
                    {i.handle && <div className="muted small">{i.handle}</div>}
                  </td>
                  <td>{i.network ?? "—"}</td>
                  <td>{perf?.orders ?? 0}</td>
                  <td>{chf(perf?.net ?? 0)}</td>
                  <td>
                    {chf(Math.round(((perf?.net ?? 0) * i.commissionPercent) / 100))} <span className="muted small">({i.commissionPercent} %)</span>
                  </td>
                  <td>
                    <form action={toggleInfluencer}>
                      <input type="hidden" name="id" value={i.id} />
                      <button className="a-btn" type="submit">
                        {i.active ? "Désactiver" : "Activer"}
                      </button>
                    </form>
                  </td>
                </tr>
              );
            })}
            {influencers.length === 0 && (
              <tr>
                <td colSpan={6} className="muted">
                  Aucun influenceur.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <h2>Ajouter un influenceur</h2>
        <form action={createInfluencer} className="form-grid">
          <label className="field">
            <span>Nom</span>
            <input name="name" required maxLength={80} />
          </label>
          <label className="field">
            <span>Compte</span>
            <input name="handle" maxLength={60} placeholder="@pseudo" />
          </label>
          <label className="field">
            <span>Réseau</span>
            <select name="network" defaultValue="Instagram">
              <option>Instagram</option>
              <option>TikTok</option>
              <option>YouTube</option>
              <option>Autre</option>
            </select>
          </label>
          <label className="field">
            <span>Commission (%)</span>
            <input name="commissionPercent" type="number" min={0} max={50} defaultValue={10} />
          </label>
          <div className="form-actions">
            <button className="a-btn a-btn--gold" type="submit">
              Ajouter
            </button>
          </div>
        </form>
        <p className="muted small">
          Lien d&apos;affiliation : partagez un lien de campagne (onglet Campagnes) ou un code promo crédité à l&apos;influenceur.
        </p>
      </section>
    </>
  );
}
