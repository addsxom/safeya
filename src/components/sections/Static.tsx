import Link from "next/link";
import { formatCHF, type Product } from "@/lib/catalog";
import { getCatalogApi } from "@/lib/catalog-server";
import { Levitate } from "../Levitate";
import { ProductVisual } from "../ProductVisual";
import { Reveal } from "../Reveal";
import {
  Arrow,
  Battery,
  Drop,
  Hand,
  Heart,
  Megaphone,
  Phone,
  Pin,
  Shield,
  Star,
  Truck,
  Users,
  Wave,
} from "../icons";
import { GiftBox } from "./Interactive";
import { CookieSettingsLink } from "../CookieSettingsLink";

/** Couleur préférée si le produit la propose, sinon sa première couleur */
function pickFinish(p: Product, preferred: string) {
  return p.finishIds.includes(preferred) ? preferred : p.finishIds[0];
}

/* ---------- 3. Mission ---------- */
const values = [
  { name: "Liberté", text: "Sortir, voyager, rentrer tard — sans renoncer." },
  { name: "Élégance", text: "Un objet qu'on a envie de porter." },
  { name: "Sérénité", text: "Un geste simple quand il le faut." },
  { name: "Fiabilité", text: "Rien n'est promis avant d'être testé." },
  { name: "Solidarité", text: "Alerter aussi pour aider quelqu'un." },
];

export function Mission() {
  return (
    <section className="section section--espresso" id="mission" aria-labelledby="mission-title">
      <div className="container">
        <div className="mission-grid">
          <Reveal>
            <p className="eyebrow">Notre mission</p>
            <h2 id="mission-title" className="display h2">
              La sécurité devient <span className="gold-text">un accessoire de vie.</span>
            </h2>
          </Reveal>
          <Reveal delay={0.15}>
            <p className="lead">
              SAFEYA est une marque suisse d&apos;accessoires de sécurité personnelle. Notre idée : vous donner un
              moyen d&apos;alerte discret et beau, pour vous-même — mais aussi pour attirer l&apos;attention et aider
              une autre personne en difficulté.
            </p>
          </Reveal>
        </div>
        <div className="values">
          {values.map((v, i) => (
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
const features = [
  { icon: <Wave size={24} />, title: "Alarme sonore", text: "Une pression déclenche un signal sonore pour attirer l'attention.", pending: "Puissance en dB en cours de mesure" },
  { icon: <Phone size={24} />, title: "Connectée au smartphone", text: "Le modèle Connect se relie à une application dédiée.", pending: "Sous réserve de validation technique" },
  { icon: <Pin size={24} />, title: "Alerte aux proches", text: "Prévenir vos proches et partager votre position (Connect).", pending: "Sous réserve de validation technique" },
  { icon: <Hand size={24} />, title: "Simple d'utilisation", text: "Un seul bouton, aucune configuration pour l'Essential." },
  { icon: <Battery size={24} />, title: "Autonomie", text: "Indication de batterie et recharge facile.", pending: "Autonomie en cours de test" },
  { icon: <Drop size={24} />, title: "Résistance", text: "Pensée pour le quotidien : sac, clés, poche.", pending: "Indice d'étanchéité non encore certifié" },
  { icon: <Heart size={24} />, title: "Design discret", text: "Un bijou de sac plutôt qu'un gadget." },
  { icon: <Shield size={24} />, title: "Données protégées", text: "Aucune donnée de localisation n'est traitée par la boutique." },
];

export function Features() {
  return (
    <section className="section" id="fonctionnalites" aria-labelledby="features-title">
      <div className="container">
        <Reveal className="section-head section-head--center">
          <p className="eyebrow">Fonctionnalités</p>
          <h2 id="features-title" className="display h2">
            Pensée pour chaque instant.
          </h2>
          <p className="lead">
            Nous n&apos;affichons que ce qui est vérifié. Les performances encore en test sont signalées comme
            telles.
          </p>
        </Reveal>
        <div className="features">
          {features.map((f, i) => (
            <Reveal key={f.title} delay={(i % 4) * 0.08}>
              <article className="feature glass" style={{ height: "100%" }}>
                <div className="feature-icon">{f.icon}</div>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
                {f.pending && <span className="tag-pending">{f.pending}</span>}
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- 5. Gammes Essential & Connect ---------- */
export async function Ranges() {
  const { getProduct } = await getCatalogApi();
  const essential = getProduct("essential");
  const connect = getProduct("connect");
  const love = getProduct("love");
  const lines = [essential, connect].filter((p): p is Product => !!p);
  return (
    <section className="section section--ivory" id="gammes" aria-labelledby="ranges-title">
      <div className="container">
        <Reveal className="section-head">
          <p className="eyebrow">Les gammes</p>
          <h2 id="ranges-title" className="display h2">
            Essential ou Connect.
          </h2>
          <p className="lead">Deux façons d&apos;être accompagnée — ou accompagné. Prix et visuels provisoires.</p>
        </Reveal>
        <div className="ranges">
          {lines.map((p, i) => (
            <Reveal key={p.id} delay={i * 0.1}>
              <article className={`range-card glass${p.dark ? " range-card--dark" : ""}`} style={{ height: "100%" }}>
                {p.badge ? <span className="range-badge">{p.badge}</span> : <span className="range-badge">Essentiel</span>}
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
                    {p.provisional && <small>Prix provisoire</small>}
                  </span>
                  <Link href={`/produits/${p.slug}`} className={`btn ${p.dark ? "btn--gold" : "btn--dark"}`}>
                    Choisir
                    <span className="btn-arrow">
                      <Arrow />
                    </span>
                  </Link>
                </div>
              </article>
            </Reveal>
          ))}
          {love && (<Reveal delay={0.2}>
            <article className="range-card glass range-card--wine" style={{ height: "100%" }}>
              <span className="range-badge">{love.badge}</span>
              <h3 className="range-title">
                Coffret <em>Love</em>
              </h3>
              <p className="range-pitch">{love.pitch}</p>
              <div className="range-visual">
                <GiftBox />
              </div>
              <div className="range-foot">
                <span className="price">
                  {formatCHF(love.priceCHF)}
                  {love.provisional && <small>Prix provisoire</small>}
                </span>
                <Link href={`/produits/${love.slug}`} className="btn btn--gold">
                  Voir
                  <span className="btn-arrow">
                    <Arrow />
                  </span>
                </Link>
              </div>
            </article>
          </Reveal>)}
        </div>
        <p className="footnote">
          * Fonctionnalités du modèle Connect sous réserve de validation technique. Les produits présentés sont des
          prototypes : ils ne sont pas encore en vente.
        </p>
      </div>
    </section>
  );
}

/* ---------- 7. Vidéo ---------- */
export function DemoVideo() {
  return (
    <section className="section" id="demo" aria-labelledby="demo-title">
      <div className="container">
        <Reveal className="section-head section-head--center">
          <p className="eyebrow">Démonstration</p>
          <h2 id="demo-title" className="display h2">
            Un geste. Une alerte.
          </h2>
        </Reveal>
        <Reveal>
          <div className="video-frame glass">
            <div className="bubble" style={{ width: "40%", aspectRatio: "1", left: "8%", top: "-10%" }} />
            <div className="bubble" style={{ width: "22%", aspectRatio: "1", right: "10%", bottom: "8%" }} />
            <button className="play" type="button" aria-label="Lire la vidéo de démonstration (bientôt disponible)" disabled>
              <Play />
            </button>
            <span className="video-caption">Vidéo de démonstration — disponible avec les produits officiels</span>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Play() {
  return (
    <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.5-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5Z" />
    </svg>
  );
}

/* ---------- 8. Comparatif ---------- */
export async function Compare() {
  const { getProduct } = await getCatalogApi();
  const price = (id: string) => {
    const p = getProduct(id);
    return p ? formatCHF(p.priceCHF) : "—";
  };
  const rows: [string, string, string][] = [
    ["Alarme sonore", "Oui", "Oui"],
    ["Application smartphone", "—", "Oui*"],
    ["Alerte aux proches", "—", "Oui*"],
    ["Partage de localisation", "—", "Oui*"],
    ["Mousqueton", "Oui", "Oui"],
    ["Autonomie", "En test", "En test"],
    ["Prix provisoire", price("essential"), price("connect")],
  ];
  return (
    <section className="section section--ivory" id="comparatif" aria-labelledby="compare-title">
      <div className="container">
        <Reveal className="section-head section-head--center">
          <p className="eyebrow">Comparatif</p>
          <h2 id="compare-title" className="display h2">
            Quel modèle pour vous ?
          </h2>
        </Reveal>
        <Reveal>
          <div className="compare glass">
            <table>
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">Caractéristique</span>
                  </th>
                  <th scope="col">Essential</th>
                  <th scope="col">Connect</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, a, b]) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    {[a, b].map((v, i) => (
                      <td key={i} className={v.startsWith("Oui") ? "yes" : v === "—" || v === "En test" ? "muted" : undefined}>
                        {v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="footnote">* Sous réserve de validation technique.</p>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- 9. Tests qualité ---------- */
const tests = [
  { title: "Puissance sonore", text: "Mesure en laboratoire du niveau sonore réel.", progress: 20 },
  { title: "Chutes & chocs", text: "Résistance aux chutes répétées du quotidien.", progress: 10 },
  { title: "Autonomie", text: "Durée d'utilisation et cycles de recharge.", progress: 10 },
  { title: "Humidité", text: "Pluie, éclaboussures, transpiration.", progress: 0 },
  { title: "Mousqueton", text: "Tenue de l'attache et de l'anneau.", progress: 15 },
  { title: "Matériaux", text: "Contact cutané et conformité des composants.", progress: 0 },
];

export function Quality() {
  return (
    <section className="section" id="qualite" aria-labelledby="quality-title">
      <div className="container">
        <Reveal className="section-head">
          <p className="eyebrow">Tests de qualité</p>
          <h2 id="quality-title" className="display h2">
            Rien n&apos;est promis <span className="gold-text">avant d&apos;être testé.</span>
          </h2>
          <p className="lead">
            Les résultats seront publiés ici dès qu&apos;ils seront validés. Aucune certification n&apos;est revendiquée
            à ce stade.
          </p>
        </Reveal>
        <div className="tests">
          {tests.map((t, i) => (
            <Reveal key={t.title} delay={(i % 3) * 0.08}>
              <article className="test glass">
                <h3>{t.title}</h3>
                <p>{t.text}</p>
                <div className="progress" role="progressbar" aria-valuenow={t.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`Avancement : ${t.title}`}>
                  <span style={{ width: `${t.progress}%` }} />
                </div>
                <span className="tag-pending">{t.progress === 0 ? "À venir" : "En cours"}</span>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- 10. SAFEYA Together ---------- */
const togetherPoints = [
  { icon: <Megaphone size={18} />, title: "Attirer l'attention", text: "Une alarme peut aussi servir à alerter pour quelqu'un d'autre." },
  { icon: <Users size={18} />, title: "Distributions gratuites", text: "Des alarmes offertes lors d'opérations de sensibilisation." },
  { icon: <Hand size={18} />, title: "Démonstrations encadrées", text: "Apprendre les bons réflexes, en sécurité." },
];

export function Together() {
  return (
    <section className="section" id="together" aria-labelledby="together-title">
      <div className="container">
        <Reveal>
          <div className="together">
            <div className="together-grid">
              <div>
                <p className="eyebrow">Mouvement SAFEYA Together</p>
                <h2 id="together-title" className="display h2">
                  Ta liberté n&apos;a pas d&apos;heure. <span className="gold-text">La solidarité non plus.</span>
                </h2>
                <p className="lead">
                  Campagnes de sensibilisation, partenariats associatifs, communauté : rejoignez celles et ceux qui
                  veulent rendre la rue plus sûre pour tout le monde.
                </p>
                <div className="hero-cta">
                  <a href="/together" className="btn btn--gold">
                    Rejoindre la communauté
                    <span className="btn-arrow">
                      <Arrow />
                    </span>
                  </a>
                </div>
                <p className="disclaimer">
                  SAFEYA ne remplace pas les services de secours. En cas d&apos;urgence, appelez le 117 (police), le 144
                  (ambulance) ou le 112. N&apos;intervenez jamais d&apos;une manière qui vous mettrait en danger.
                </p>
              </div>
              <div className="together-points">
                {togetherPoints.map((p) => (
                  <div key={p.title} className="together-point glass">
                    <span className="chip-icon">{p.icon}</span>
                    <span>
                      <strong>{p.title}</strong>
                      <span>{p.text}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- 12. Avis clients ---------- */
export function Reviews() {
  return (
    <section className="section" id="avis" aria-labelledby="reviews-title">
      <div className="container">
        <Reveal className="section-head section-head--center">
          <p className="eyebrow">Avis clients</p>
          <h2 id="reviews-title" className="display h2">
            Des avis authentiques, uniquement.
          </h2>
        </Reveal>
        <Reveal>
          <div className="reviews-empty glass">
            <div className="stars" aria-hidden>
              {[0, 1, 2, 3, 4].map((i) => (
                <Star key={i} />
              ))}
            </div>
            <p style={{ margin: 0, color: "var(--ink-soft)" }}>
              Les avis apparaîtront ici après les premières commandes. Seuls les acheteurs vérifiés pourront en
              publier — aucun avis n&apos;est inventé ni acheté.
            </p>
            <span className="soon">Bientôt</span>
          </div>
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

export function Footer() {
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
            <p className="footer-slogan">Ta liberté n&apos;a pas d&apos;heure.</p>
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
          </div>
          <div>
            <h4>Boutique</h4>
            <ul>
              <li><a href="/produits/safeya-essential">SAFEYA Essential</a></li>
              <li><a href="/produits/safeya-connect">SAFEYA Connect</a></li>
              <li><a href="/#collections">Collections</a></li>
              <li><a href="/#coffrets">Coffrets</a></li>
            </ul>
          </div>
          <div>
            <h4>SAFEYA</h4>
            <ul>
              <li><a href="/#mission">Notre mission</a></li>
              <li><a href="/together">SAFEYA Together</a></li>
              <li><a href="/#qualite">Tests de qualité</a></li>
            </ul>
          </div>
          <div>
            <h4>Aide</h4>
            <ul>
              <li><a href="/#faq">Questions fréquentes</a></li>
              <li><a href="/livraison-retours">Livraison & retours</a></li>
              <li><a href="/#faq">Garantie</a></li>
              <li><a href="/#newsletter">Contact</a></li>
            </ul>
          </div>
          <div>
            <h4>Légal</h4>
            <ul>
              <li><a href="/cgv">Conditions générales de vente</a></li>
              <li><a href="/confidentialite">Politique de confidentialité</a></li>
              <li><a href="/mentions-legales">Mentions légales</a></li>
              <li><a href="/cookies">Cookies</a></li>
              <li><CookieSettingsLink /></li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <span style={{ display: "inline-flex", gap: 10, alignItems: "center" }}>
            <Truck size={16} /> Livraison en Suisse · © {new Date().getFullYear()} SAFEYA
          </span>
          <span className="payments" aria-label="Moyens de paiement prévus">
            {["Visa", "Mastercard", "TWINT", "Apple Pay", "Google Pay"].map((m) => (
              <span key={m}>{m}</span>
            ))}
          </span>
        </div>
      </div>
    </footer>
  );
}
