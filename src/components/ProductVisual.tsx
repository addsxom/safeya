"use client";

import Image from "next/image";
import type { ProductImageSet } from "@/lib/catalog";
import { useCatalog } from "./CatalogProvider";
import { Device } from "./Device";

/**
 * Visuel d'un produit dans une couleur : l'image détourée si elle est
 * renseignée (admin > produit > couleur), sinon l'alarme provisoire en CSS.
 * `width` = largeur de l'alarme en pixels.
 */
export function ProductVisual({
  productId,
  finishId,
  view = "front",
  width = 120,
  label,
}: {
  productId: string;
  finishId: string;
  view?: keyof ProductImageSet;
  width?: number;
  label?: string;
}) {
  const { getProduct, getFinish, getProductImage } = useCatalog();
  const product = getProduct(productId);
  const finish = getFinish(finishId);
  const src = getProductImage(productId, finishId, view);

  if (src) {
    return (
      <Image
        src={src}
        alt={`${product?.name ?? "SAFEYA"} ${finish?.name ?? ""}`.trim()}
        width={Math.round(width * 2)}
        height={Math.round(width * 4)}
        style={{ width, height: "auto", display: "block" }}
        className="product-img"
        draggable={false}
      />
    );
  }

  return <Device body={finish?.body} accent={finish?.accent} width={width} label={label} />;
}
