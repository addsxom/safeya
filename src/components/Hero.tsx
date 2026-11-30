"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { allFinishes } from "@/data/catalog";
import { Device } from "./Device";
import { Arrow, Pin, Phone, Sparkle, Wave } from "./icons";

const HeroScene = dynamic(() => import("./HeroScene"), { ssr: false });

const heroFinishes = ["ivoire", "rose-nude", "noir-mat", "bordeaux", "titane"]
  .map((id) => allFinishes.find((f) => f.id === id)!)
  .filter(Boolean);

/** La 3D n'est chargée que si l'appareil semble assez puissant et que l'utilisateur n'a pas demandé moins d'animations. */
function useCan3D() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
    const weak = (nav.hardwareConcurrency ?? 8) <= 2 || (nav.deviceMemory ?? 8) <= 2 || nav.connection?.saveData;
    let webgl = false;
    try {
      const c = document.createElement("canvas");
      webgl = !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {
      webgl = false;
    }
    setOk(webgl && !weak);
  }, []);
  return ok;
}

const chips = [
  { icon: <Wave size={16} />, text: "Alarme sonore", sub: "puissance en validation" },
  { icon: <Phone size={16} />, text: "Connectée", sub: "modèle Connect" },
  { icon: <Pin size={16} />, text: "Alerte aux proches", sub: "sous réserve technique" },
  { icon: <Sparkle size={16} />, text: "Design discret", sub: "et élégant" },
];

export function Hero() {
  const can3D = useCan3D();
  const [finish, setFinish] = useState(heroFinishes[0]);

  const appear = (d: number) => ({
    initial: { opacity: 0, y: 30 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 1.1, delay: d, ease: [0.22, 1, 0.36, 1] as const },
  });

  return (
    <section className="hero" id="top" aria-labelledby="hero-title">
      <svg className="hero-silk" viewBox="0 0 1200 800" preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id="silk" x1="0" x2="1">
            <stop offset="0" stopColor="#dab4ad" stopOpacity="0" />
            <stop offset=".5" stopColor="#dab4ad" stopOpacity=".35" />
            <stop offset="1" stopColor="#d4b17b" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M0 520 C 300 380, 520 700, 820 520 S 1200 380, 1200 380" stroke="url(#silk)" strokeWidth="80" fill="none" opacity=".35" />
        <path d="M0 600 C 260 480, 560 760, 860 600 S 1200 470, 1200 470" stroke="url(#silk)" strokeWidth="2" fill="none" />
        <path d="M0 470 C 340 330, 600 640, 900 470 S 1200 330, 1200 330" stroke="url(#silk)" strokeWidth="1.2" fill="none" />
      </svg>

      <div className="container">
        <div className="hero-grid">
          <div>
            <motion.p className="eyebrow" {...appear(0)}>
              SAFEYA
            </motion.p>
            <motion.h1 id="hero-title" className="display" {...appear(0.1)}>
              Ta liberté <br />
              <span className="gold-text">n&apos;a pas d&apos;heure.</span>
            </motion.h1>
            <motion.p className="lead" {...appear(0.25)}>
              Des accessoires de sécurité personnelle élégants, pensés pour vous accompagner partout — et pour
              pouvoir aider les autres.
            </motion.p>
            <motion.div className="hero-cta" {...appear(0.4)}>
              <a href="#gammes" className="btn btn--gold">
                Découvrir la collection
                <span className="btn-arrow">
                  <Arrow />
                </span>
              </a>
              <a href="#mission" className="btn btn--glass">
                Notre mission
              </a>
            </motion.div>
          </div>

          <div className="hero-stage">
            {can3D ? (
              <HeroScene body={finish.body} accent={finish.accent} />
            ) : (
              <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>
                <div className="bubble" style={{ width: "min(78%, 420px)", aspectRatio: "1" }} />
                <div style={{ position: "absolute" }}>
                  <Device body={finish.body} accent={finish.accent} width={150} floating />
                </div>
              </div>
            )}

            <div className="hero-chips">
              {chips.map((c, i) => (
                <motion.div
                  key={c.text}
                  className="chip glass"
                  initial={{ opacity: 0, x: 30 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.9, delay: 0.6 + i * 0.12, ease: [0.22, 1, 0.36, 1] }}
                >
                  <span className="chip-icon">{c.icon}</span>
                  <span>
                    {c.text}
                    <br />
                    <span style={{ color: "var(--ink-faint)" }}>{c.sub}</span>
                  </span>
                </motion.div>
              ))}
            </div>

            <div className="hero-swatches glass" role="group" aria-label="Couleur de l'alarme">
              {heroFinishes.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className="swatch"
                  style={{ background: f.body }}
                  aria-label={f.name}
                  aria-pressed={finish.id === f.id}
                  title={f.name}
                  onClick={() => setFinish(f)}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
