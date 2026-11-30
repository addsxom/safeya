"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState, type ReactNode } from "react";
import { formatCHF, type Product, type Spec } from "@/lib/catalog";
import { useCart } from "@/lib/cart";
import { useCatalog } from "../CatalogProvider";
import { Levitate } from "../Levitate";
import { ProductVisual } from "../ProductVisual";
import { Reveal } from "../Reveal";
import { Arrow, Shield, Star, Truck } from "../icons";
import { GiftBox } from "../sections/Interactive";

type View = "face" | "profil" | "packaging" | "video";

/* ---------- Galerie : produit en relief (image détourée ou visuel provisoire) ---------- */
function Viewer({ product, finishId }: { product: Product; finishId: string }) {
  const { getProductImage } = useCatalog();
  const [view, setView] = useState<View>("face");
  const isBox = product.line === "Coffret";
  const hasRealImage = !!getProductImage(product.id, finishId, "front");

  const views: { id: View; label: string }[] = [
    { id: "face", label: isBox ? "Coffret" : "Face" },
    ...(isBox ? [] : [{ id: "profil" as View, label: "Profil" }]),
    { id: "packaging", label: "Packaging" },
    { id: "video", label: "Vidéo" },
  ];

  return (
    <div className="viewer">
      <div className="viewer-stage glass">
        <div className="bubble" style={{ inset: "10%" }} />
        <AnimatePresence mode="wait">
          <motion.div
            key={view}
            className="viewer-inner"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.35 }}
          >
            {view === "face" && isBox && <GiftBox big />}
            {view === "face" && !isBox && (
              <Levitate max={18}>
                <ProductVisual productId={product.id} finishId={finishId} width={180} />
              </Levitate>
            )}
            {view === "profil" &&
              (getProductImage(product.id, finishId, "side") ? (
                <Levitate max={18}>
                  <ProductVisual productId={product.id} finishId={finishId} view="side" width={180} />
                </Levitate>
              ) : (
                <div style={{ transform: "perspective(900px) rotateY(55deg)" }}>
                  <ProductVisual productId={product.id} finishId={finishId} width={180} />
                </div>
              ))}
            {view === "packaging" && (
              <div className="ecrin">
                <span className="ecrin-lid">SAFEYA</span>
                <div className="ecrin-base">
                  <ProductVisual productId={product.id === "love" ? "connect" : product.id} finishId={finishId} width={60} label="" />
                </div>
              </div>
            )}
            {view === "video" && (
              <p className="muted" style={{ textAlign: "center", maxWidth: 260 }}>
                Vidéo de démonstration disponible avec les produits officiels.
              </p>
            )}
          </motion.div>
        </AnimatePresence>
        {view === "face" && !isBox && <span className="viewer-hint">Survolez pour voir le relief</span>}
        {!hasRealImage && <span className="viewer-proto">Visuel provisoire</span>}
      </div>
      <div className="viewer-thumbs" role="tablist" aria-label="Vues du produit">
        {views.map((v) => (
          <button key={v.id} role="tab" type="button" aria-selected={view === v.id} className="viewer-thumb" onClick={() => setView(v.id)}>
            {v.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function SpecList({ items }: { items: Spec[] }) {
  return (
    <dl className="spec-list">
      {items.map((s) => (
        <div key={s.label}>
          <dt>{s.label}</dt>
          <dd>{s.pending ? <span className="tag-pending" style={{ marginTop: 0 }}>{s.value}</span> : s.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function stockLabel(n: number, low: boolean) {
  if (n <= 0) return { text: "Rupture de stock — bientôt de retour", tone: "out" };
  if (low) return { text: `Plus que ${n} en stock`, tone: "low" };
  return { text: "En stock", tone: "ok" };
}

export function ProductView({ productId }: { productId: string }) {
  const { getProduct, getFinish, collections, products, shipping } = useCatalog();
  const product = getProduct(productId)!;
  const cart = useCart();
  const firstAvailable = product.finishIds.find((id) => (product.stock[id] ?? 0) > 0) ?? product.finishIds[0];
  const [finishId, setFinishId] = useState(firstAvailable);
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState<string | null>(null);
  const addRef = useRef<HTMLButtonElement>(null);

  const finish = getFinish(finishId)!;
  const inCart = cart.lines.find((l) => l.productId === product.id && l.finishId === finishId)?.qty ?? 0;
  const max = Math.max(0, cart.maxQty(product.id, finishId) - inCart);
  const stock = stockLabel(product.stock[finishId] ?? 0, product.lowStock[finishId] ?? false);

  const grouped = collections
    .map((c) => ({ ...c, finishes: c.finishes.filter((f) => product.finishIds.includes(f.id)) }))
    .filter((c) => c.finishes.length > 0);

  function addToCart() {
    const ok = cart.add(product.id, finishId, qty, addRef.current);
    setMsg(ok ? null : "Quantité indisponible pour cette couleur.");
    if (ok) setQty(1);
  }

  const related = product.related.map((id) => products.find((p) => p.id === id)!).filter(Boolean);

  const sections: { title: string; body: ReactNode }[] = [
    { title: "Description", body: <p>{product.description}</p> },
    ...(product.contents
      ? [{ title: "Contenu du coffret", body: <ul className="bullets">{product.contents.map((c) => <li key={c}>{c}</li>)}</ul> }]
      : []),
    { title: "Caractéristiques techniques", body: <SpecList items={product.specs} /> },
    { title: "Matériaux", body: <ul className="bullets">{product.materials.map((m) => <li key={m}>{m}</li>)}</ul> },
    { title: "Tests de résistance et de durabilité", body: <SpecList items={product.tests} /> },
    { title: "Autonomie", body: <SpecList items={product.battery} /> },
    { title: "Utilisation", body: <ol className="bullets">{product.usage.map((u) => <li key={u}>{u}</li>)}</ol> },
    { title: "Packaging", body: <p>{product.packaging}</p> },
    { title: "Garantie", body: <p>{product.warranty}</p> },
    {
      title: "Livraison & retours",
      body: (
        <>
          <ul className="bullets">
            {shipping.options.map((o) => (
              <li key={o.id}>
                {o.name} : {formatCHF(o.priceCHF)} — {o.delay}
              </li>
            ))}
            <li>Livraison offerte dès {formatCHF(shipping.freeFromCHF)} d&apos;achat.</li>
            <li>Livraison en {shipping.country} uniquement pour le lancement.</li>
          </ul>
          <p className="muted">Tarifs et délais provisoires. La politique de retour sera publiée avant l&apos;ouverture des ventes.</p>
        </>
      ),
    },
  ];

  return (
    <main className="product-page">
      <div className="container">
        <nav className="breadcrumb" aria-label="Fil d'Ariane">
          <Link href="/">Accueil</Link> <span aria-hidden>/</span> <Link href="/#gammes">Boutique</Link> <span aria-hidden>/</span>{" "}
          <span aria-current="page">{product.name}</span>
        </nav>

        <div className="product-grid">
          <Viewer product={product} finishId={finishId} />

          <div className="product-info">
            {product.badge && <span className="range-badge">{product.badge}</span>}
            <h1 className="display" style={{ fontSize: "clamp(42px, 5vw, 64px)", marginTop: 14 }}>
              {product.name.replace("SAFEYA ", "")}
              <span className="gold-text" style={{ display: "block", fontSize: "0.42em", fontStyle: "normal", letterSpacing: "0.3em", marginTop: 8 }}>
                SAFEYA
              </span>
            </h1>
            <p className="lead" style={{ fontSize: 17 }}>
              {product.pitch}
            </p>

            <div className="price" style={{ fontSize: 30, marginTop: 24 }}>
              {formatCHF(product.priceCHF)}
              <small>Prix provisoire · TVA incluse</small>
            </div>

            <fieldset className="color-picker">
              <legend>
                Couleur : <strong>{finish.name}</strong>
              </legend>
              {grouped.map((c) => (
                <div key={c.id} className="color-group">
                  <span className="muted">{c.name}</span>
                  <div className="color-row">
                    {c.finishes.map((f) => {
                      const out = (product.stock[f.id] ?? 0) <= 0;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          className={`swatch swatch--lg${out ? " swatch--out" : ""}`}
                          style={{ background: f.body }}
                          aria-label={`${f.name}${out ? " (rupture)" : ""}`}
                          aria-pressed={f.id === finishId}
                          title={f.name}
                          onClick={() => {
                            setFinishId(f.id);
                            setQty(1);
                            setMsg(null);
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </fieldset>

            <p className={`stock stock--${stock.tone}`} role="status">
              <span className="stock-dot" />
              {stock.text}
              <span className="muted"> · stock de démonstration</span>
            </p>

            <div className="buy-row">
              <div className="qty qty--lg" role="group" aria-label="Quantité">
                <button type="button" aria-label="Diminuer" disabled={qty <= 1} onClick={() => setQty((q) => Math.max(1, q - 1))}>
                  −
                </button>
                <span aria-live="polite">{qty}</span>
                <button type="button" aria-label="Augmenter" disabled={qty >= max} onClick={() => setQty((q) => Math.min(max, q + 1))}>
                  +
                </button>
              </div>
              <button ref={addRef} type="button" className="btn btn--gold add-btn" disabled={max <= 0} onClick={addToCart}>
                {max <= 0 ? ((product.stock[finishId] ?? 0) <= 0 ? "Indisponible" : "Quantité max. au panier") : "Ajouter au panier"}
                {max > 0 && (
                  <span className="btn-arrow">
                    <Arrow />
                  </span>
                )}
              </button>
            </div>
            {msg && (
              <p className="stock stock--out" role="alert">
                {msg}
              </p>
            )}

            <ul className="reassure">
              <li>
                <Truck size={18} /> Livraison offerte dès {formatCHF(shipping.freeFromCHF)} en {shipping.country}
              </li>
              <li>
                <Shield size={18} /> Paiement sécurisé (bientôt disponible)
              </li>
            </ul>
            <p className="footnote" style={{ marginTop: 12 }}>
              Prototype : produit pas encore en vente. Le panier fonctionne en démonstration.
            </p>
          </div>
        </div>

        <section className="product-details" aria-label="Détails du produit">
          {sections.map((s, i) => (
            <details key={s.title} className="detail glass" open={i === 0}>
              <summary>
                {s.title}
                <span className="faq-plus" aria-hidden>
                  +
                </span>
              </summary>
              <div className="detail-body">{s.body}</div>
            </details>
          ))}
        </section>

        <Reveal>
          <section className="product-block" aria-labelledby="reviews-title">
            <h2 id="reviews-title" className="display" style={{ fontSize: 40 }}>
              Avis clients vérifiés
            </h2>
            <div className="reviews-empty glass" style={{ marginTop: 24 }}>
              <div className="stars" aria-hidden>
                {[0, 1, 2, 3, 4].map((i) => (
                  <Star key={i} />
                ))}
              </div>
              <p style={{ margin: 0, color: "var(--ink-soft)" }}>
                Aucun avis pour l&apos;instant. Seuls les acheteurs vérifiés pourront noter ce produit après réception.
              </p>
              <span className="soon">Bientôt</span>
            </div>
          </section>
        </Reveal>

        <Reveal>
          <section className="product-block" aria-labelledby="related-title">
            <h2 id="related-title" className="display" style={{ fontSize: 40 }}>
              Complétez votre sélection
            </h2>
            <div className="related">
              {related.map((r) => {
                return (
                  <Link key={r.id} href={`/produits/${r.slug}`} className="related-card glass">
                    <div className="related-visual">
                      {r.line === "Coffret" ? <span className="mini-box" /> :<ProductVisual productId={r.id} finishId={r.finishIds[0]} width={44} />}
                    </div>
                    <div>
                      <strong>{r.name}</strong>
                      <span className="muted">{formatCHF(r.priceCHF)}</span>
                    </div>
                    <span className="btn-arrow">
                      <Arrow />
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        </Reveal>
      </div>
    </main>
  );
}
