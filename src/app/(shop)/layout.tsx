import type { ReactNode } from "react";
import { Nav } from "@/components/Nav";
import { Providers } from "@/components/Providers";
import { Footer } from "@/components/sections/Static";
import { loadCatalog } from "@/lib/catalog-server";

/** Boutique : le catalogue est lu dans la base puis transmis au navigateur. */
export default async function ShopLayout({ children }: { children: ReactNode }) {
  const catalog = await loadCatalog();
  return (
    <Providers catalog={catalog}>
      <div className="proto-bar" role="note">
        Site en construction — produits en développement, visuels et prix provisoires. Aucune vente pour le moment.
      </div>
      <Nav />
      {children}
      <Footer />
    </Providers>
  );
}
