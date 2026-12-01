import type { Dict } from "@/i18n/dictionaries/fr";
import { fmt } from "@/i18n/config";
import type { PublicReview } from "@/lib/reviews";
import { Star } from "./icons";

export function Stars({ rating, label }: { rating: number; label: string }) {
  return (
    <span className="stars stars--on" role="img" aria-label={label}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} style={{ opacity: i <= Math.round(rating) ? 1 : 0.25 }} />
      ))}
    </span>
  );
}

/** Liste d'avis vérifiés (texte des clients affiché tel quel, échappé par React) */
export function ReviewList({ reviews, t, intl }: { reviews: PublicReview[]; t: Dict; intl: string }) {
  return (
    <ul className="review-list">
      {reviews.map((r) => (
        <li key={r.id} className="review glass">
          <div className="review-head">
            <Stars rating={r.rating} label={fmt(t.reviews.stars, { n: r.rating })} />
            <span className="review-verified">{t.reviews.verified}</span>
          </div>
          {r.title && <strong className="review-title">{r.title}</strong>}
          <p className="review-body">{r.body}</p>
          <p className="review-meta">
            {r.authorName}
            {r.publishedAt && <> · {r.publishedAt.toLocaleDateString(intl)}</>}
          </p>
          {r.reply && (
            <div className="review-reply">
              <strong>{t.reviews.reply}</strong>
              <p>{r.reply}</p>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
