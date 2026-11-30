import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProduct, products } from "@/data/catalog";
import { ProductView } from "@/components/product/ProductView";

export function generateStaticParams() {
  return products.map((p) => ({ slug: p.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = getProduct(slug);
  if (!p) return {};
  return { title: `${p.name} — SAFEYA`, description: p.pitch };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) notFound();
  return <ProductView productId={product.id} />;
}
