"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState, type ReactNode } from "react";
import { formatCHF, type Product, type Spec } from "@/lib/catalog";
import { useCart } from "@/lib/cart";
import { useCatalog } from "../CatalogProvider";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/config";
import type { Dict } from "@/i18n/dictionaries/fr";
import type { PublicReview } from "@/lib/reviews";
import { ReviewList, Stars } from "../ReviewList";
import { Levitate } from "../Levitate";
import { ProductVisual } from "../ProductVisual";
import { Reveal } from "../Reveal";
import { Arrow, Shield, Star, Truck } from "../icons";
import { GiftBox } from "../sections/Interactive";

type View = "face" | "profil" | "packaging" | "video";

/* ---------- Galerie : produit en relief (image détourée ou visuel provisoire) ---------- */
function Viewer({ product, finishId }: { product: Product; finishId: string }) {
  const { getProductImage } = useCatalog();
  const { t } = useI18n();
  const [view, setView] = useState<View>("face");
  const isBox = product.line === "Coffret";
  const hasRealImage = !!getProductImage(product.id, finishId, "front");

  const views: { id: View; label: string }[] = [
    { id: "face", label: isBox ? t.product.views.box : t.product.views.face },
    ...(isBox ? [] : [{ id: "profil" as View, label: t.product.views.profile }]),
    { id: "packaging", label: t.product.views.packaging },
    { id: "video", label: t.product.views.video },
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
                {t.product.videoSoon}
              </p>
            )}
          </motion.div>
        </AnimatePresence>
        {view === "face" && !isBox && <span className="viewer-hint">{t.product.hoverHint}</span>}
        {!hasRealImage && <span className="viewer-proto">{t.product.provisionalVisual}</span>}
      </div>
      <div className="viewer-thumbs" role="tablist" aria-label={t.product.viewsLabel}>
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

function stockLabel(n: number, low: boolean, t: Dict) {
  if (n <= 0) return { text: t.product.stockOut, tone: "out" };
  if (low) return { text: fmt(t.product.stockLow, { n }), tone: "low" };
  return { text: t.product.stockOk, tone: "ok" };
}

export function ProductView({
  productId,
  reviews,
  summary,
}: {
  productId: string;
  reviews: PublicReview[];
  summary: { count: number; average: number | null };
}) {
  const { getProduct, getFinish, collections, products, shipping, payments } = useCatalog();
  const { t, intl } = useI18n();
  const P = t.product;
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
  const stock = stockLabel(product.stock[finishId] ?? 0, product.lowStock[finishId] ?? false, t);

  const grouped = collections
    .map((c) => ({ ...c, finishes: c.finishes.filter((f) => product.finishIds.includes(f.id)) }))
    .filter((c) => c.finishes.length > 0);

  function addToCart() {
    const ok = cart.add(product.id, finishId, qty, addRef.current);
    setMsg(ok ? null : P.qtyUnavailable);
    if (ok) setQty(1);
  }

  const related = product.related.map((id) => products.find((p) => p.id === id)!).filter(Boolean);

  const sections: { title: string; body: ReactNode }[] = [
    { title: P.sections.description, body: <p>{product.description}</p> },
    ...(product.contents
      ? [{ title: P.sections.contents, body: <ul className="bullets">{product.contents.map((c) => <li key={c}>{c}</li>)}</ul> }]
      : []),
    { title: P.sections.specs, body: <SpecList items={product.specs} /> },
    { title: P.sections.materials, body: <ul className="bullets">{product.materials.map((m) => <li key={m}>{m}</li>)}</ul> },
    { title: P.sections.tests, body: <SpecList items={product.tests} /> },
    { title: P.sections.battery, body: <SpecList items={product.battery} /> },
    { title: P.sections.usage, body: <ol className="bullets">{product.usage.map((u) => <li key={u}>{u}</li>)}</ol> },
    { title: P.sections.packaging, body: <p>{product.packaging}</p> },
    { title: P.sections.warranty, body: <p>{product.warranty}</p> },
    {
      title: P.sections.shipping,
      body: (
        <>
          <ul className="bullets">
            {shipping.options.map((o) => (
              <li key={o.id}>
                {o.name} : {formatCHF(o.priceCHF)} — {o.delay}
              </li>
            ))}
            <li>{fmt(P.shippingFree, { amount: formatCHF(shipping.freeFromCHF) })}</li>
            <li>{fmt(P.shippingCountry, { country: shipping.country })}</li>
          </ul>
          <p className="muted">{P.shippingNote}</p>
        </>
      ),
    },
  ];

  return (
    <main className="product-page">
      <div className="container">
        <nav className="breadcrumb" aria-label={t.common.breadcrumb}>
          <Link href="/">{t.common.home}</Link> <span aria-hidden>/</span> <Link href="/#gammes">{t.common.shop}</Link> <span aria-hidden>/</span>{" "}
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
              <small>{product.provisional ? P.priceProvisional : P.priceFinal}</small>
            </div>

            <fieldset className="color-picker">
              <legend>
                {P.color} : <strong>{finish.name}</strong>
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
                          aria-label={`${f.name}${out ? P.outSuffix : ""}`}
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
              {product.provisional && <span className="muted">{P.demoStock}</span>}
            </p>

            <div className="buy-row">
              <div className="qty qty--lg" role="group" aria-label={P.qty}>
                <button type="button" aria-label={P.decrease} disabled={qty <= 1} onClick={() => setQty((q) => Math.max(1, q - 1))}>
                  −
                </button>
                <span aria-live="polite">{qty}</span>
                <button type="button" aria-label={P.increase} disabled={qty >= max} onClick={() => setQty((q) => Math.min(max, q + 1))}>
                  +
                </button>
              </div>
              <button ref={addRef} type="button" className="btn btn--gold add-btn" disabled={max <= 0} onClick={addToCart}>
                {max <= 0 ? ((product.stock[finishId] ?? 0) <= 0 ? P.unavailable : P.maxInCart) : P.add}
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
                <Truck size={18} /> {fmt(P.freeShipping, { amount: formatCHF(shipping.freeFromCHF), country: shipping.country })}
              </li>
              <li>
                <Shield size={18} /> {payments === "absent" ? P.securePaymentSoon : P.securePayment}
              </li>
            </ul>
            {product.provisional && (
              <p className="footnote" style={{ marginTop: 12 }}>
                {P.prototypeNote}
              </p>
            )}
          </div>
        </div>

        <section className="product-details" aria-label={P.detailsLabel}>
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
              {t.reviews.productTitle}
            </h2>
            {summary.count > 0 && summary.average !== null && (
              <p className="review-summary">
                <Stars rating={summary.average} label={fmt(t.reviews.stars, { n: summary.average })} />{" "}
                {fmt(t.reviews.average, { avg: summary.average.toLocaleString(intl), n: summary.count })}
              </p>
            )}
            {reviews.length > 0 ? (
              <div style={{ marginTop: 24 }}>
                <ReviewList reviews={reviews} t={t} intl={intl} />
              </div>
            ) : (
              <div className="reviews-empty glass" style={{ marginTop: 24 }}>
                <div className="stars" aria-hidden>
                  {[0, 1, 2, 3, 4].map((i) => (
                    <Star key={i} />
                  ))}
                </div>
                <p style={{ margin: 0, color: "var(--ink-soft)" }}>{t.reviews.productEmpty}</p>
                <span className="soon">{t.common.comingSoon}</span>
              </div>
            )}
          </section>
        </Reveal>

        <Reveal>
          <section className="product-block" aria-labelledby="related-title">
            <h2 id="related-title" className="display" style={{ fontSize: 40 }}>
              {P.related}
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
