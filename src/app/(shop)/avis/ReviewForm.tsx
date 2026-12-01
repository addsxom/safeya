"use client";

import { useActionState } from "react";
import type { Dict } from "@/i18n/dictionaries/fr";
import type { ReviewableItem } from "@/lib/reviews";
import { submitReviewAction, type ReviewFormState } from "./actions";

const INITIAL: ReviewFormState = { error: false, attempt: 0, values: {} };

/** Formulaire d'avis : en cas d'erreur, la saisie est conservée et le jeton ne passe pas par l'adresse */
export function ReviewForm({ token, items, R }: { token: string; items: ReviewableItem[]; R: Dict["reviewForm"] }) {
  const [state, action, pending] = useActionState(submitReviewAction, INITIAL);
  const v = state.values;
  return (
    <form key={state.attempt} action={action} className="review-form">
      <input type="hidden" name="t" value={token} />
      <h1 className="display h2">{R.title}</h1>
      <p className="lead">{R.lead}</p>
      {state.error && (
        <p className="form-error" role="alert">
          {R.error}
        </p>
      )}
      {items.map((it) => (
        <fieldset key={it.productId} className="review-item">
          <legend>
            <strong>{it.productName}</strong> <span className="muted">· {it.finishName}</span>
          </legend>
          <input type="hidden" name="productId" value={it.productId} />
          <div className="star-input" role="radiogroup" aria-label={R.rating}>
            {[5, 4, 3, 2, 1].map((n) => (
              <label key={n} title={`${n}/5`}>
                <input type="radio" name={`rating_${it.productId}`} value={n} defaultChecked={v[`rating_${it.productId}`] === String(n)} />
                <span aria-hidden="true">★</span>
                <span className="sr-only">{n}/5</span>
              </label>
            ))}
          </div>
          <label className="field-line">
            <span>{R.titleLabel}</span>
            <input name={`title_${it.productId}`} maxLength={100} defaultValue={v[`title_${it.productId}`] ?? ""} />
          </label>
          <label className="field-line">
            <span>{R.body}</span>
            <textarea
              name={`body_${it.productId}`}
              rows={4}
              minLength={10}
              maxLength={2000}
              placeholder={R.bodyPlaceholder}
              defaultValue={v[`body_${it.productId}`] ?? ""}
            />
          </label>
          <label className="check-line">
            <input type="checkbox" name={`skip_${it.productId}`} defaultChecked={v[`skip_${it.productId}`] === "on"} /> {R.skip}
          </label>
        </fieldset>
      ))}
      <label className="field-line">
        <span>{R.name}</span>
        <input name="author" required minLength={2} maxLength={40} autoComplete="given-name" defaultValue={v.author ?? ""} />
      </label>
      <button className="btn btn--gold" type="submit" disabled={pending} style={{ marginTop: 20 }}>
        {R.submit}
      </button>
    </form>
  );
}
