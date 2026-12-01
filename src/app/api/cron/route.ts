import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { flushOutbox } from "@/lib/email";
import { sweepStaleOrders } from "@/lib/orders";
import { safeErr } from "@/lib/request";
import { sendDueReviewInvites } from "@/lib/reviews";
import { stripeMode } from "@/lib/stripe";

export const dynamic = "force-dynamic";

function authorized(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  if (secret.length < 32) return false;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Tâches périodiques, déclenchées par un planificateur externe avec CRON_SECRET */
export async function GET(req: Request) {
  if (!authorized(req)) return new NextResponse(null, { status: 404 });
  const result: Record<string, number | string> = {};
  try {
    if (stripeMode() !== "absent") result.sweep = (await sweepStaleOrders(25)) ?? 0;
  } catch (e) {
    result.sweep = safeErr(e);
  }
  try {
    result.reviewInvites = await sendDueReviewInvites(50);
  } catch (e) {
    result.reviewInvites = safeErr(e);
  }
  try {
    await flushOutbox(50);
    result.outbox = "ok";
  } catch (e) {
    result.outbox = safeErr(e);
  }
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
