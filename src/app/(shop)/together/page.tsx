import type { Metadata } from "next";
import { getDict } from "@/i18n/server";
import { Reveal } from "@/components/Reveal";
import { Hand, Megaphone, Shield, Users } from "@/components/icons";
import { Newsletter } from "@/components/sections/Interactive";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDict();
  return { title: t.togetherPage.metaTitle, description: t.togetherPage.metaDescription };
}

const PILLAR_ICONS = [Megaphone, Users, Hand, Shield];

export default async function TogetherPage() {
  const t = (await getDict()).togetherPage;
  return (
    <main>
      <section className="section together-hero">
        <div className="container">
          <Reveal>
            <p className="eyebrow">{t.eyebrow}</p>
            <h1 className="display" style={{ fontSize: "clamp(48px, 7vw, 96px)" }}>
              {t.title1}
              <br />
              <span className="gold-text">{t.title2}</span>
            </h1>
            <p className="lead">{t.lead}</p>
          </Reveal>
        </div>
      </section>

      <section className="section section--espresso">
        <div className="container">
          <div className="features" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
            {t.pillars.map((p, i) => {
              const Icon = PILLAR_ICONS[i] ?? Shield;
              return (
                <Reveal key={i} delay={i * 0.08}>
                  <article className="feature glass" style={{ height: "100%" }}>
                    <div className="feature-icon">
                      <Icon size={22} />
                    </div>
                    <h2 style={{ fontSize: 18, margin: "0 0 8px" }}>{p.title}</h2>
                    <p>{p.text}</p>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <Reveal>
            <div className="together">
              <h2 className="display h2">{t.reflexesTitle}</h2>
              <ol className="reflexes">
                {t.reflexes.map((r, i) => (
                  <li key={i}>
                    <strong>{r.strong}</strong> {r.text}
                  </li>
                ))}
              </ol>
              <p className="disclaimer">{t.disclaimer}</p>
            </div>
          </Reveal>
        </div>
      </section>

      <Newsletter source="together" />
    </main>
  );
}
