import { asc, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { audit, getSession } from "@/lib/admin/session";

export const dynamic = "force-dynamic";

/** Échappe une cellule CSV et neutralise les formules (injection dans Excel). */
function cell(v: unknown) {
  let s = v === null || v === undefined ? "" : String(v);
  // Seul le texte peut contenir une formule ; les nombres (ex. -5) restent intacts
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

function csv(header: string[], rows: unknown[][]) {
  // BOM pour qu'Excel lise correctement les accents ; séparateur « ; » (usage suisse/français)
  return "﻿" + [header, ...rows].map((r) => r.map(cell).join(";")).join("\r\n");
}

export async function GET(_req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const s = await getSession();
  if (!s || !s.session.mfaPassed) return new NextResponse("Non autorisé", { status: 401 });
  const { kind } = await params;
  const owner = s.admin.role === "owner";
  const date = new Date().toISOString().slice(0, 10);
  let body: string;

  if (kind === "stock") {
    const rows = await db
      .select({ v: schema.variants, p: schema.products, f: schema.finishes })
      .from(schema.variants)
      .innerJoin(schema.products, eq(schema.variants.productId, schema.products.id))
      .innerJoin(schema.finishes, eq(schema.variants.finishId, schema.finishes.id))
      .orderBy(asc(schema.products.sort), asc(schema.finishes.sort));
    const header = ["SKU", "Produit", "Couleur", "Stock", "Seuil alerte", "En vente", "Prix TTC CHF", ...(owner ? ["Coût CHF", "Valeur stock coût CHF"] : [])];
    body = csv(
      header,
      rows.map(({ v, p, f }) => [
        v.sku,
        p.name,
        f.name,
        v.stock,
        v.lowStockThreshold,
        v.active && p.active ? "oui" : "non",
        (p.priceCents / 100).toFixed(2),
        ...(owner ? [p.costCents === null ? "" : (p.costCents / 100).toFixed(2), p.costCents === null ? "" : ((p.costCents * v.stock) / 100).toFixed(2)] : []),
      ]),
    );
  } else if (kind === "mouvements") {
    const rows = await db
      .select({ m: schema.stockMovements, sku: schema.variants.sku, email: schema.adminUsers.email })
      .from(schema.stockMovements)
      .innerJoin(schema.variants, eq(schema.stockMovements.variantId, schema.variants.id))
      .leftJoin(schema.adminUsers, eq(schema.stockMovements.adminId, schema.adminUsers.id))
      .orderBy(desc(schema.stockMovements.createdAt));
    body = csv(
      ["Date", "SKU", "Quantité", "Motif", "Lot", "Note", "Par"],
      rows.map(({ m, sku, email }) => [m.createdAt.toISOString(), sku, m.delta, m.reason, m.lot, m.note, email ?? "système"]),
    );
  } else {
    return new NextResponse("Export inconnu", { status: 404 });
  }

  await audit(s.admin.id, "export.csv", "export", kind);
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="safeya-${kind}-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
