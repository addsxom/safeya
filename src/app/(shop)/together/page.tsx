import type { Metadata } from "next";
import { Reveal } from "@/components/Reveal";
import { Hand, Megaphone, Shield, Users } from "@/components/icons";
import { Newsletter } from "@/components/sections/Interactive";

export const metadata: Metadata = {
  title: "SAFEYA Together — La solidarité non plus",
  description: "Le mouvement solidaire SAFEYA : sensibilisation, distributions gratuites, démonstrations encadrées et communauté.",
};

const pillars = [
  {
    icon: <Megaphone size={22} />,
    title: "Alerter pour quelqu'un d'autre",
    text: "Une alarme ne sert pas qu'à soi. Témoin d'une situation inquiétante, la déclencher peut attirer l'attention et faire intervenir d'autres personnes — sans s'exposer.",
  },
  {
    icon: <Users size={22} />,
    title: "Distributions gratuites",
    text: "Des alarmes offertes lors d'opérations ciblées, en lien avec des associations et des lieux de vie (campus, festivals, soirées).",
  },
  {
    icon: <Hand size={22} />,
    title: "Démonstrations encadrées",
    text: "Apprendre les bons réflexes en groupe, dans un cadre sûr : déclencher, s'éloigner, appeler les secours.",
  },
  {
    icon: <Shield size={22} />,
    title: "Partenariats",
    text: "Associations, écoles, organisateurs d'événements : nous construisons des actions communes. Les premiers partenaires seront annoncés ici.",
  },
];

export default function TogetherPage() {
  return (
    <main>
      <section className="section together-hero">
        <div className="container">
          <Reveal>
            <p className="eyebrow">Mouvement SAFEYA Together</p>
            <h1 className="display" style={{ fontSize: "clamp(48px, 7vw, 96px)" }}>
              Ta liberté n&apos;a pas d&apos;heure.
              <br />
              <span className="gold-text">La solidarité non plus.</span>
            </h1>
            <p className="lead">
              SAFEYA Together réunit celles et ceux qui veulent rendre l&apos;espace public plus sûr pour tout le monde — en
              sachant réagir pour soi, et pour les autres.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="section section--espresso">
        <div className="container">
          <div className="features" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
            {pillars.map((p, i) => (
              <Reveal key={p.title} delay={i * 0.08}>
                <article className="feature glass" style={{ height: "100%" }}>
                  <div className="feature-icon">{p.icon}</div>
                  <h2 style={{ fontSize: 18, margin: "0 0 8px" }}>{p.title}</h2>
                  <p>{p.text}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <Reveal>
            <div className="together">
              <h2 className="display h2">Les bons réflexes</h2>
              <ol className="reflexes">
                <li>
                  <strong>Ne vous mettez jamais en danger.</strong> Gardez vos distances, n&apos;intervenez pas physiquement.
                </li>
                <li>
                  <strong>Alertez.</strong> Le signal sonore attire l&apos;attention et peut faire fuir un agresseur.
                </li>
                <li>
                  <strong>Appelez les secours.</strong> 117 (police), 144 (ambulance), 112 (urgence européenne).
                </li>
                <li>
                  <strong>Restez disponible</strong> pour témoigner, si vous le pouvez en sécurité.
                </li>
              </ol>
              <p className="disclaimer">
                SAFEYA ne remplace pas les services de secours et n&apos;encourage aucune intervention dangereuse. Les opérations
                de distribution et de démonstration sont encadrées.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      <Newsletter source="together" />
    </main>
  );
}
