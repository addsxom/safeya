import type { Metadata } from "next";
import Link from "next/link";
import { getDict } from "@/i18n/server";
import { findReviewOrder } from "@/lib/reviews";
import { ReviewForm } from "./ReviewForm";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const d = await getDict();
  return { title: d.reviewForm.metaTitle, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ t?: string; etat?: string }> }) {
  const d = await getDict();
  const R = d.reviewForm;
  const { t, etat } = await searchParams;
  const token = typeof t === "string" && TOKEN.test(t) ? t : null;
  const found = etat === "merci" || !token ? null : await findReviewOrder(token);
  const todo = found?.items.filter((i) => !i.reviewed) ?? [];

  return (
    <main className="order-page">
      <div className="container">
        <div className="order-card glass review-card">
          <p className="eyebrow">{R.eyebrow}</p>
          {etat === "merci" ? (
            <>
              <h1 className="display h2">{R.thanksTitle}</h1>
              <p className="lead">{R.thanksLead}</p>
            </>
          ) : !found ? (
            <>
              <h1 className="display h2">{R.invalidTitle}</h1>
              <p className="lead">{R.invalidLead}</p>
            </>
          ) : todo.length === 0 ? (
            <h1 className="display h2">{R.alreadyDone}</h1>
          ) : (
            <ReviewForm token={token!} items={todo} R={R} />
          )}
          <p style={{ marginTop: 28 }}>
            <Link href="/">{d.common.backToShop}</Link>
          </p>
        </div>
      </div>
    </main>
  );
}
