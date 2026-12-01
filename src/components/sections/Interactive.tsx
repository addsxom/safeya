"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useState, type FormEvent } from "react";
import { formatCHF, futureCollections } from "@/lib/catalog";
import { useCatalog } from "../CatalogProvider";
import { browserToken } from "@/lib/attribution";
import { Device } from "../Device";
import { Levitate } from "../Levitate";
import { ProductVisual } from "../ProductVisual";
import { Reveal } from "../Reveal";
import { Arrow, Plus } from "../icons";

/* ---------- Coffret à ouverture virtuelle ---------- */
export function GiftBox({ big = false }: { big?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <button
      type="button"
      onClick={() => setOpen((o) => !o)}
      aria-pressed={open}
      aria-label={open ? "Refermer le coffret" : "Ouvrir le coffret"}
      style={{ background: "none", border: 0, padding: "40px 0 0", cursor: "pointer", transform: big ? "scale(1.25)" : undefined }}
    >
      <div className={`giftbox${open ? " is-open" : ""}`}>
        <div className="giftbox-base">
          <div className="giftbox-inside">
            <span className="rose" />
            <Device body="#DAB4AD" accent="#D4B17B" width={34} label="" />
            <span className="choco" />
          </div>
        </div>
        <div className="giftbox-lid">
          <span className="giftbox-ribbon" />
          <span style={{ position: "relative", background: "inherit", padding: "0 6px" }}>SAFEYA</span>
        </div>
      </div>
      <span style={{ display: "block", marginTop: 16, fontSize: 12, opacity: 0.7 }}>
        {open ? "Refermer" : "Toucher pour ouvrir"}
      </span>
    </button>
  );
}

/* ---------- 6. Collections & couleurs ---------- */
export function Collections() {
  const { collections: allCollections, getProduct, products } = useCatalog();
  const collections = allCollections.filter((c) => c.finishes.length > 0);
  const showcase = getProduct("essential") ?? products[0];
  const [colId, setColId] = useState(collections[0]?.id);
  const col = collections.find((c) => c.id === colId) ?? collections[0];
  const [finishId, setFinishId] = useState(col?.finishes[0]?.id);
  if (!col || !showcase) return null;
  const finish = col.finishes.find((f) => f.id === finishId) ?? col.finishes[0];

  return (
    <section className="section section--espresso" id="collections" aria-labelledby="collections-title">
      <div className="container">
        <div className="collections">
          <div className="collection-stage">
            <div className="bubble" />
            <AnimatePresence mode="wait">
              <motion.div
                key={finish.id}
                initial={{ opacity: 0, rotateY: -70, scale: 0.9 }}
                animate={{ opacity: 1, rotateY: 0, scale: 1 }}
                exit={{ opacity: 0, rotateY: 70, scale: 0.9 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                style={{ perspective: 800 }}
              >
                <Levitate max={16}>
                  <ProductVisual productId={showcase.id} finishId={finish.id} width={170} />
                </Levitate>
              </motion.div>
            </AnimatePresence>
          </div>

          <Reveal>
            <p className="eyebrow">Collections & couleurs</p>
            <h2 id="collections-title" className="display h2">
              SAFEYA <span className="gold-text">{col.name}</span>
            </h2>
            <p className="lead">{col.tagline}</p>

            <div className="tabs glass" role="tablist" aria-label="Collections" style={{ marginTop: 28 }}>
              {collections.map((c) => (
                <button
                  key={c.id}
                  role="tab"
                  type="button"
                  className="tab"
                  aria-selected={c.id === colId}
                  onClick={() => {
                    setColId(c.id);
                    setFinishId(c.finishes[0].id);
                  }}
                >
                  {c.id === colId && <motion.span layoutId="tab-pill" className="tab-pill" />}
                  <span style={{ position: "relative" }}>{c.name}</span>
                </button>
              ))}
            </div>

            <div className="finish-list" role="group" aria-label={`Finitions ${col.name}`}>
              {col.finishes.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className="finish"
                  aria-pressed={f.id === finish.id}
                  onClick={() => setFinishId(f.id)}
                >
                  <span className="finish-dot" style={{ background: f.body }} />
                  {f.name}
                </button>
              ))}
            </div>

            <div className="future">
              Collections à venir :<br />
              {futureCollections.map((c) => (
                <span key={c}>{c}</span>
              ))}
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ---------- 11. Coffrets & éditions limitées ---------- */
const upcomingBoxes = [
  { name: "Everyday", text: "Alarme Essential, mini-lampe, pochette." },
  { name: "Night Out", text: "Alarme et accessoires de soirée." },
  { name: "Travel", text: "Alarme et accessoires de voyage." },
];

export function Gifts() {
  const { getProduct } = useCatalog();
  const love = getProduct("love");
  if (!love) return null;
  return (
    <section className="section section--ivory" id="coffrets" aria-labelledby="gifts-title">
      <div className="container">
        <Reveal className="section-head">
          <p className="eyebrow">Coffrets & éditions limitées</p>
          <h2 id="gifts-title" className="display h2">
            Offrir une attention <span style={{ color: "var(--bordeaux)" }}>qui protège.</span>
          </h2>
        </Reveal>
        <div className="gifts">
          <Reveal>
            <article className="gift-feature" style={{ height: "100%" }}>
              <div>
                <span className="range-badge">{love.badge}</span>
                <h3 className="range-title">
                  Coffret <em>Saint-Valentin</em>
                </h3>
                <p className="range-pitch">{love.pitch}</p>
                <p className="range-pitch" style={{ fontStyle: "italic", marginTop: 12 }}>
                  « Parce que je t&apos;aime, même quand je ne suis pas à tes côtés. »
                </p>
                <div className="range-foot" style={{ marginTop: 28, justifyContent: "flex-start", gap: 24 }}>
                  <span className="price">
                    {formatCHF(love.priceCHF)}
                    <small>Prix provisoire</small>
                  </span>
                  <Link href={`/produits/${love.slug}`} className="btn btn--bordeaux">
                    Découvrir le coffret
                    <span className="btn-arrow">
                      <Arrow />
                    </span>
                  </Link>
                </div>
              </div>
              <GiftBox big />
            </article>
          </Reveal>
          <div className="gift-list">
            {upcomingBoxes.map((b, i) => (
              <Reveal key={b.name} delay={i * 0.08}>
                <div className="gift-item glass">
                  <div>
                    <strong>SAFEYA {b.name}</strong>
                    <span>{b.text}</span>
                  </div>
                  <span className="soon">À venir</span>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- 13. FAQ ---------- */
const faqs = [
  {
    q: "Les produits sont-ils déjà disponibles ?",
    a: "Pas encore. Les modèles présentés sont des prototypes : visuels, couleurs et prix sont provisoires. Inscrivez-vous à la newsletter pour être prévenu du lancement.",
  },
  {
    q: "Quelle est la différence entre Essential et Connect ?",
    a: "Essential est une alarme sonore autonome, sans application. Connect ajoute une liaison avec votre smartphone pour prévenir vos proches — fonctionnalités sous réserve de validation technique.",
  },
  {
    q: "SAFEYA remplace-t-elle les services d'urgence ?",
    a: "Non. SAFEYA aide à attirer l'attention, mais ne remplace jamais les secours. En Suisse : 117 (police), 144 (ambulance), 118 (pompiers), 112 (numéro européen).",
  },
  {
    q: "Où livrez-vous ?",
    a: "Le lancement est prévu en Suisse uniquement. D'autres pays suivront lorsque les exigences locales seront validées.",
  },
  {
    q: "Quels moyens de paiement seront acceptés ?",
    a: "Visa, Mastercard, TWINT, Apple Pay et Google Pay, via un prestataire de paiement sécurisé. Vos données bancaires ne sont jamais stockées sur notre site.",
  },
  {
    q: "Quelle garantie ?",
    a: "Les conditions de garantie seront publiées avec les produits officiels.",
  },
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section className="section section--ivory" id="faq" aria-labelledby="faq-title">
      <div className="container">
        <Reveal className="section-head section-head--center">
          <p className="eyebrow">Questions fréquentes</p>
          <h2 id="faq-title" className="display h2">
            Vos questions.
          </h2>
        </Reveal>
        <div className="faq">
          {faqs.map((f, i) => {
            const isOpen = open === i;
            return (
              <div key={f.q} className="faq-item glass" data-open={isOpen}>
                <h3 style={{ margin: 0 }}>
                  <button
                    type="button"
                    className="faq-q"
                    aria-expanded={isOpen}
                    aria-controls={`faq-${i}`}
                    onClick={() => setOpen(isOpen ? null : i)}
                  >
                    {f.q}
                    <span className="faq-plus">
                      <Plus />
                    </span>
                  </button>
                </h3>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={`faq-${i}`}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                      style={{ overflow: "hidden" }}
                    >
                      <p className="faq-a">{f.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ---------- 14. Newsletter ---------- */
export function Newsletter({ source = "accueil" }: { source?: "accueil" | "together" } = {}) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState("busy");
    setError(null);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: String(form.get("email") ?? ""),
          website: String(form.get("website") ?? ""),
          source,
          clientToken: browserToken(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Inscription momentanément indisponible.");
      setState("done");
    } catch (err) {
      setError((err as Error).message);
      setState("error");
    }
  }

  return (
    <section className="section" id="newsletter" aria-labelledby="news-title">
      <div className="container">
        <Reveal>
          <div className="newsletter glass">
            <div>
              <p className="eyebrow">Newsletter</p>
              <h2 id="news-title" className="display" style={{ fontSize: "clamp(34px, 4.5vw, 54px)" }}>
                {source === "together" ? "Rejoindre la communauté." : "Soyez les premiers informés."}
              </h2>
              <p className="lead" style={{ fontSize: 16 }}>
                Lancement, éditions limitées, actions SAFEYA Together. Pas plus d&apos;un e-mail par mois.
              </p>
            </div>
            <div>
              {state === "done" ? (
                <p className="news-ok" role="status">
                  Merci ! Vérifiez votre boîte mail et cliquez sur le lien pour confirmer votre inscription.
                </p>
              ) : (
                <form className="news-form" onSubmit={submit}>
                  <label htmlFor={`news-email-${source}`} className="sr-only">
                    Adresse e-mail
                  </label>
                  <input id={`news-email-${source}`} name="email" type="email" required maxLength={200} placeholder="Votre adresse e-mail" autoComplete="email" />
                  {/* Champ piège invisible (robots) */}
                  <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hp" />
                  <button className="btn btn--gold" type="submit" disabled={state === "busy"}>
                    S&apos;inscrire
                    <span className="btn-arrow">
                      <Arrow />
                    </span>
                  </button>
                </form>
              )}
              {error && (
                <p className="news-note" role="alert" style={{ color: "#e59a9a" }}>
                  {error}
                </p>
              )}
              {state !== "done" && (
                <p className="news-note">
                  Inscription confirmée par e-mail, désinscription en un clic. <Link href="/confidentialite">Politique de confidentialité</Link>.
                </p>
              )}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
