import Link from "next/link";
import { fmt, INTL_LOCALE } from "@/i18n/config";
import { getDict, getLocale } from "@/i18n/server";
import { formatCHF, type Product } from "@/lib/catalog";
import { getCatalogApi } from "@/lib/catalog-server";
import { publishedReviews, reviewSummary } from "@/lib/reviews";
import { CookieSettingsLink } from "../CookieSettingsLink";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { Levitate } from "../Levitate";
import { ProductVisual } from "../ProductVisual";
import { Reveal } from "../Reveal";
import { ReviewList, Stars } from "../ReviewList";
import { Arrow, Battery, Drop, Hand, Heart, Megaphone, Phone, Pin, Shield, Star, Truck, Users, Wave } from "../icons";
import { GiftBox } from "./Interactive";

/** Couleur préférée si le produit la propose, sinon sa première couleur */
function pickFinish(p: Product, preferred: string) {
  return p.finishIds.includes(preferred) ? preferred : p.finishIds[0];
}

/* ---------- 3. Mission ---------- */
export async function Mission() {
  const t = await getDict();
  return (
    <section className="section section--espresso" id="mission" aria-labelledby="mission-title">
      <div className="container">
        <div className="mission-grid">
          <Reveal>
            <p className="eyebrow">{t.mission.eyebrow}</p>
            <h2 id="mission-title" className="display h2">
              {t.mission.title1} <span className="gold-text">{t.mission.title2}</span>
            </h2>
          </Reveal>
          <Reveal delay={0.15}>
            <p className="lead">{t.mission.lead}</p>
          </Reveal>
        </div>
        <div className="values">
          {t.mission.values.map((v, i) => (
            <Reveal key={v.name} delay={i * 0.08}>
              <div className="value glass">
                <strong>{v.name}</strong>
                <span>{v.text}</span>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- 4. Fonctionnalités ---------- */
const FEATURE_ICONS = [Wave, Phone, Pin, Hand, Battery, Drop, Heart, Shield];

export async function Features() {
  const t = await getDict();
  return (
    <section className="section" id="fonctionnalites" aria-labelledby="features-title">
      <div className="container">
        <Reveal className="section-head section-head--center">
          <p className="eyebrow">{t.features.eyebrow}</p>
          <h2 id="features-title" className="display h2">
            {t.features.title}
          </h2>
          <p className="lead">{t.features.lead}</p>
        </Reveal>
        <div className="features">
          {t.features.items.map((f, i) => {
            const Icon = FEATURE_ICONS[i] ?? Shield;
            return (
              <Reveal key={i} delay={(i % 4) * 0.08}>
                <article className="feature glass" style={{ height: "100%" }}>
                  <div className="feature-icon">
                    <Icon size={24} />
                  </div>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                  {f.pending && <span className="tag-pending">{f.pending}</span>}
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ---------- 5. Gammes Essential & Connect ---------- */
export async function Ranges() {
  const [t, { getProduct }] = await Promise.all([getDict(), getCatalogApi()]);
  const essential = getProduct("essential");
  const connect = getProduct("connect");
  const love = getProduct("love");
  const lines = [essential, connect].filter((p): p is Product => !!p);
  return (
    <section className="section section--ivory" id="gammes" aria-labelledby="ranges-title">
      <div className="container">
        <Reveal className="section-head">
          <p className="eyebrow">{t.ranges.eyebrow}</p>
          <h2 id="ranges-title" className="display h2">
            {t.ranges.title}
          </h2>
          <p className="lead">{t.ranges.lead}</p>
        </Reveal>
        <div className="ranges">
          {lines.map((p, i) => (
            <Reveal key={p.id} delay={i * 0.1}>
              <article className={`range-card glass${p.dark ? " range-card--dark" : ""}`} style={{ height: "100%" }}>
                <span className="range-badge">{p.badge ?? t.ranges.essentialBadge}</span>
                <h3 className="range-title">
                  SAFEYA <em>{p.line}</em>
                </h3>
                <p className="range-pitch">{p.pitch}</p>
                <ul className="range-list">
                  {p.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
                <div className="range-visual">
                  <Levitate max={14}>
                    <ProductVisual productId={p.id} finishId={pickFinish(p, p.dark ? "noir-mat" : "ivoire")} width={110} />
                  </Levitate>
                </div>
                <div className="range-foot">
                  <span className="price">
                    {formatCHF(p.priceCHF)}
                    {p.provisional && <small>{t.common.provisionalPrice}</small>}
                  </span>
                  <Link href={`/produits/${p.slug}`} className={`btn ${p.dark ? "btn--gold" : "btn--dark"}`}>
                    {t.common.choose}
                    <span className="btn-arrow">
                      <Arrow />
                    </span>
                  </Link>
                </div>
              </article>
            </Reveal>
          ))}
          {love && (
            <Reveal delay={0.2}>
              <article className="range-card glass range-card--wine" style={{ height: "100%" }}>
                {love.badge && <span className="range-badge">{love.badge}</span>}
                <h3 className="range-title">
                  {t.ranges.boxWord} <em>Love</em>
                </h3>
                <p className="range-pitch">{love.pitch}</p>
                <div className="range-visual">
                  <GiftBox />
                </div>
                <div className="range-foot">
                  <span className="price">
                    {formatCHF(love.priceCHF)}
                    {love.provisional && <small>{t.common.provisionalPrice}</small>}
                  </span>
                  <Link href={`/produits/${love.slug}`} className="btn btn--gold">
                    {t.common.see}
                    <span className="btn-arrow">
                      <Arrow />
                    </span>
                  </Link>
                </div>
              </article>
            </Reveal>
          )}
        </div>
        <p className="footnote">{t.ranges.footnote}</p>
      </div>
    </section>
  );
}

/* ---------- 7. Vidéo ---------- */
export async function DemoVideo() {
  const t = await getDict();
  return (
    <section className="section" id="demo" aria-labelledby="demo-title">
      <div className="container">
        <Reveal className="section-head section-head--center">
          <p className="eyebrow">{t.demo.eyebrow}</p>
          <h2 id="demo-title" className="display h2">
            {t.demo.title}
          </h2>
        </Reveal>
        <Reveal>
          <div className="video-frame glass">
            <div className="bubble" style={{ width: "40%", aspectRatio: "1", left: "8%", top: "-10%" }} />
            <div className="bubble" style={{ width: "22%", aspectRatio: "1", right: "10%", bottom: "8%" }} />
            <button className="play" type="button" aria-label={t.demo.play} disabled>
              <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.5-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5Z" />
              </svg>
            </button>
            <span className="video-caption">{t.demo.caption}</span>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- 8. Comparatif ---------- */
export async function Compare() {
  const [t, { getProduct }] = await Promise.all([getDict(), getCatalogApi()]);
  const price = (id: string) => {
    const p = getProduct(id);
    return p ? formatCHF(p.priceCHF) : "—";
  };
  const c = t.compare;
  // [libellé, Essential, Connect] ; « oui » = disponible, « star » = sous réserve, « test » = en test
  const values: [string, string][] = [
    ["yes", "yes"],
    ["—", "star"],
    ["—", "star"],
    ["—", "star"],
    ["yes", "yes"],
    ["test", "test"],
    [price("essential"), price("connect")],
  ];
  const label = (v: string) => (v === "yes" ? c.yes : v === "star" ? c.yesStar : v === "test" ? c.testing : v);
  const tone = (v: string) => (v === "yes" || v === "star" ? "yes" : v === "—" || v === "test" ? "muted" : undefined);
  return (
    <section className="section section--ivory" id="comparatif" aria-labelledby="compare-title">
      <div className="container">
        <Reveal className="section-head section-head--center">
          <p className="eyebrow">{c.eyebrow}</p>
          <h2 id="compare-title" className="display h2">
            {c.title}
          </h2>
        </Reveal>
        <Reveal>
          <div className="compare glass">
            <table>
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">{c.feature}</span>
                  </th>
                  <th scope="col">Essential</th>
                  <th scope="col">Connect</th>
                </tr>
              </thead>
              <tbody>
                {c.rows.map((row, i) => (
                  <tr key={row}>
                    <th scope="row">{row}</th>
                    {values[i].map((v, j) => (
                      <td key={j} className={tone(v)}>
                        {label(v)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="footnote">{c.footnote}</p>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- 9. Tests qualité ---------- */
const TEST_PROGRESS = [20, 10, 10, 0, 15, 0];

export async function Quality() {
  const t = await getDict();
  return (
    <section className="section" id="qualite" aria-labelledby="quality-title">
      <div className="container">
        <Reveal className="section-head">
          <p className="eyebrow">{t.quality.eyebrow}</p>
          <h2 id="quality-title" className="display h2">
            {t.quality.title1} <span className="gold-text">{t.quality.title2}</span>
          </h2>
          <p className="lead">{t.quality.lead}</p>
        </Reveal>
        <div className="tests">
          {t.quality.items.map((item, i) => {
            const progress = TEST_PROGRESS[i] ?? 0;
            return (
              <Reveal key={i} delay={(i % 3) * 0.08}>
                <article className="test glass">
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                  <div
                    className="progress"
                    role="progressbar"
                    aria-valuenow={progress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={fmt(t.quality.progressLabel, { name: item.title })}
                  >
                    <span style={{ width: `${progress}%` }} />
                  </div>
                  <span className="tag-pending">{progress === 0 ? t.common.upcoming : t.quality.inProgress}</span>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ---------- 10. SAFEYA Together ---------- */
const TOGETHER_ICONS = [Megaphone, Users, Hand];

export async function Together() {
  const t = await getDict();
  const tg = t.togetherHome;
  return (
    <section className="section" id="together" aria-labelledby="together-title">
      <div className="container">
        <Reveal>
          <div className="together">
            <div className="together-grid">
              <div>
                <p className="eyebrow">{tg.eyebrow}</p>
                <h2 id="together-title" className="display h2">
                  {tg.title1} <span className="gold-text">{tg.title2}</span>
                </h2>
                <p className="lead">{tg.lead}</p>
                <div className="hero-cta">
                  <Link href="/together" className="btn btn--gold">
                    {tg.cta}
                    <span className="btn-arrow">
                      <Arrow />
                    </span>
                  </Link>
                </div>
                <p className="disclaimer">{tg.disclaimer}</p>
              </div>
              <div className="together-points">
                {tg.points.map((p, i) => {
                  const Icon = TOGETHER_ICONS[i] ?? Hand;
                  return (
                    <div key={i} className="together-point glass">
                      <span className="chip-icon">
                        <Icon size={18} />
                      </span>
                      <span>
                        <strong>{p.title}</strong>
                        <span>{p.text}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- 12. Avis clients ---------- */
export async function Reviews() {
  const [t, locale, summary, list] = await Promise.all([getDict(), getLocale(), reviewSummary(), publishedReviews(undefined, 6)]);
  return (
    <section className="section" id="avis" aria-labelledby="reviews-title">
      <div className="container">
        <Reveal className="section-head section-head--center">
          <p className="eyebrow">{t.reviews.eyebrow}</p>
          <h2 id="reviews-title" className="display h2">
            {t.reviews.title}
          </h2>
          {summary.count > 0 && summary.average !== null && (
            <p className="lead review-summary">
              <Stars rating={summary.average} label={fmt(t.reviews.stars, { n: summary.average })} />{" "}
              {fmt(t.reviews.average, { avg: summary.average.toLocaleString(INTL_LOCALE[locale]), n: summary.count })}
            </p>
          )}
        </Reveal>
        <Reveal>
          {list.length > 0 ? (
            <ReviewList reviews={list} t={t} intl={INTL_LOCALE[locale]} />
          ) : (
            <div className="reviews-empty glass">
              <div className="stars" aria-hidden>
                {[0, 1, 2, 3, 4].map((i) => (
                  <Star key={i} />
                ))}
              </div>
              <p style={{ margin: 0, color: "var(--ink-soft)" }}>{t.reviews.empty}</p>
              <span className="soon">{t.common.comingSoon}</span>
            </div>
          )}
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- 15. Pied de page ---------- */
/** Liens vers les réseaux (adresses https configurées dans les variables d'environnement) */
function socialLinks() {
  const list = [
    { label: "Instagram", href: process.env.NEXT_PUBLIC_INSTAGRAM_URL },
    { label: "TikTok", href: process.env.NEXT_PUBLIC_TIKTOK_URL },
  ];
  return list.filter((s): s is { label: string; href: string } => !!s.href && /^https:\/\/[^\s"'<>]+$/.test(s.href));
}

export async function Footer() {
  const t = await getDict();
  const f = t.footer;
  const socials = socialLinks();
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <a href="/#top" className="logo">
              <Heart size={22} />
              SAFEYA
            </a>
            <p className="footer-slogan">{f.slogan}</p>
            {socials.length > 0 && (
              <ul className="socials">
                {socials.map((s) => (
                  <li key={s.label}>
                    <a href={s.href} target="_blank" rel="noopener noreferrer">
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <div style={{ marginTop: 18 }}>
              <LanguageSwitcher />
            </div>
          </div>
          <div>
            <h4>{f.shop}</h4>
            <ul>
              <li><Link href="/produits/safeya-essential">SAFEYA Essential</Link></li>
              <li><Link href="/produits/safeya-connect">SAFEYA Connect</Link></li>
              <li><Link href="/#collections">{f.collections}</Link></li>
              <li><Link href="/#coffrets">{f.boxes}</Link></li>
            </ul>
          </div>
          <div>
            <h4>{f.brand}</h4>
            <ul>
              <li><Link href="/#mission">{f.mission}</Link></li>
              <li><Link href="/together">{f.together}</Link></li>
              <li><Link href="/#qualite">{f.quality}</Link></li>
            </ul>
          </div>
          <div>
            <h4>{f.help}</h4>
            <ul>
              <li><Link href="/#faq">{f.faq}</Link></li>
              <li><Link href="/livraison-retours">{f.shipping}</Link></li>
              <li><Link href="/#faq">{f.warranty}</Link></li>
              <li><Link href="/#newsletter">{f.contact}</Link></li>
            </ul>
          </div>
          <div>
            <h4>{f.legal}</h4>
            <ul>
              <li><Link href="/cgv">{f.terms}</Link></li>
              <li><Link href="/confidentialite">{f.privacy}</Link></li>
              <li><Link href="/mentions-legales">{f.notice}</Link></li>
              <li><Link href="/cookies">{f.cookies}</Link></li>
              <li><CookieSettingsLink /></li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <span style={{ display: "inline-flex", gap: 10, alignItems: "center" }}>
            <Truck size={16} /> {f.delivery} · © {new Date().getFullYear()} SAFEYA
          </span>
          <span className="payments" aria-label={f.payments}>
            {["Visa", "Mastercard", "TWINT", "Apple Pay", "Google Pay"].map((m) => (
              <span key={m}>{m}</span>
            ))}
          </span>
        </div>
      </div>
    </footer>
  );
}
