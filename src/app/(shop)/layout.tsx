import type { ReactNode } from "react";
import { ConsentBanner } from "@/components/ConsentBanner";
import { Nav } from "@/components/Nav";
import { Providers } from "@/components/Providers";
import { Footer } from "@/components/sections/Static";
import { Trackers } from "@/components/Trackers";
import { loadCatalog } from "@/lib/catalog-server";
import { stripeMode } from "@/lib/stripe";
import { trackerIds } from "@/lib/trackers-config";

/** Boutique : le catalogue est lu dans la base puis transmis au navigateur. */
export default async function ShopLayout({ children }: { children: ReactNode }) {
  const catalog = { ...(await loadCatalog()), payments: stripeMode() };
  const ids = trackerIds();
  return (
    <Providers catalog={catalog}>
      <div className="proto-bar" role="note">
        {catalog.payments === "test"
          ? "Boutique en mode test — produits en développement, prix provisoires. Aucun paiement réel : utilisez une carte de test."
          : "Site en construction — produits en développement, visuels et prix provisoires. Aucune vente pour le moment."}
      </div>
      <Nav />
      {children}
      <Footer />
      <ConsentBanner hasTrackers={!!(ids.ga || ids.meta || ids.tiktok)} />
      <Trackers ids={ids} />
    </Providers>
  );
}
