import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductView } from "@/components/product/ProductView";
import { getCatalogApi, loadCatalog } from "@/lib/catalog-server";

export async function generateStaticParams() {
  const { products } = await loadCatalog();
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = (await getCatalogApi()).getProduct(slug);
  if (!p) return {};
  return { title: `${p.name} — SAFEYA`, description: p.pitch };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = (await getCatalogApi()).getProduct(slug);
  // getProduct accepte aussi l'identifiant : on exige le slug exact
  if (!product || product.slug !== slug) notFound();
  return <ProductView productId={product.id} />;
}
