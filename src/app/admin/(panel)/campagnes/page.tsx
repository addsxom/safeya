import { and, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import QRCode from "qrcode";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/session";
import { formatCHF } from "@/lib/catalog";
import { stripeMode } from "@/lib/stripe";
import { Flash, type FlashParams } from "../Flash";
import { createCampaign, toggleCampaign } from "../marketing-actions";

const SOLD = ["paid", "preparing", "shipped", "refunded", "returned"] as const;

export default async function CampaignsPage({ searchParams }: { searchParams: FlashParams }) {
  await requireAdmin({ owner: true });
  const flash = await searchParams;
  const base = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  const campaigns = await db.select().from(schema.campaigns).orderBy(desc(schema.campaigns.createdAt));
  const sales = await db
    .select({
      campaign: sql<string>`${schema.orders.attribution}->>'campaign'`,
      orders: sql<number>`count(*)::int`,
      revenue: sql<number>`coalesce(sum(${schema.orders.totalCents} - ${schema.orders.refundedCents}),0)::int`,
    })
    .from(schema.orders)
    .where(and(inArray(schema.orders.status, [...SOLD]), eq(schema.orders.livemode, stripeMode() === "live"), isNotNull(schema.orders.attribution)))
    .groupBy(sql`1`);

  const qrs = await Promise.all(
    campaigns.map(async (c) => ({
      id: c.id,
      svg: await QRCode.toString(`${base}/q/${c.slug}`, { type: "svg", margin: 2, errorCorrectionLevel: "M", color: { dark: "#151316", light: "#ffffff" } }),
    })),
  );

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Campagnes et QR codes</h1>
          <p className="muted">
            Chaque campagne a une adresse courte <code>{base}/q/…</code> et son QR code (affiches, flyers, stands, coffrets). Les
            scans et les ventes qui en découlent sont comptés.
          </p>
        </div>
      </header>
      <Flash {...flash} />

      <section className="card">
        {campaigns.length === 0 ? (
          <p className="muted">Aucune campagne.</p>
        ) : (
          <div className="qr-grid">
            {campaigns.map((c) => {
              const s = sales.find((x) => x.campaign === c.campaign);
              const svg = qrs.find((q) => q.id === c.id)!.svg;
              return (
                <article key={c.id} className={`qr-card${c.active ? "" : " row-muted"}`}>
                  {/* SVG généré par la bibliothèque qrcode à partir d'une adresse validée */}
                  <div className="qr-img" dangerouslySetInnerHTML={{ __html: svg }} role="img" aria-label={`QR code ${c.name}`} />
                  <div>
                    <strong>{c.name}</strong>
                    <div className="muted small">
                      <code>/q/{c.slug}</code> → {c.target}
                    </div>
                    <div className="small">
                      {c.scans} scan{c.scans > 1 ? "s" : ""} · {s?.orders ?? 0} commande{(s?.orders ?? 0) > 1 ? "s" : ""} · {formatCHF((s?.revenue ?? 0) / 100)}
                    </div>
                    <div className="qr-actions">
                      <a className="a-btn" download={`qr-${c.slug}.svg`} href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}>
                        Télécharger
                      </a>
                      <form action={toggleCampaign}>
                        <input type="hidden" name="id" value={c.id} />
                        <button className="a-btn" type="submit">
                          {c.active ? "Désactiver" : "Activer"}
                        </button>
                      </form>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="card">
        <h2>Nouvelle campagne</h2>
        <form action={createCampaign} className="form-grid">
          <label className="field">
            <span>Nom</span>
            <input name="name" required maxLength={80} placeholder="Affiches gare de Lausanne" />
          </label>
          <label className="field">
            <span>Adresse courte (/q/…)</span>
            <input name="slug" required pattern="[a-z0-9-]{2,40}" placeholder="lausanne-gare" />
          </label>
          <label className="field">
            <span>Source</span>
            <input name="source" required placeholder="affiche" />
          </label>
          <label className="field">
            <span>Campagne</span>
            <input name="campaign" required placeholder="lancement-2027" />
          </label>
          <label className="field">
            <span>Page d&apos;arrivée</span>
            <input name="target" defaultValue="/" placeholder="/together" />
          </label>
          <div className="form-actions">
            <button className="a-btn a-btn--gold" type="submit">
              Créer
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
