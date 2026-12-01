import type { ReactNode } from "react";
import { ConsentBanner } from "@/components/ConsentBanner";
import { Nav } from "@/components/Nav";
import { Providers } from "@/components/Providers";
import { Footer } from "@/components/sections/Static";
import { Trackers } from "@/components/Trackers";
import { getDict, getLocale } from "@/i18n/server";
import { loadCatalog } from "@/lib/catalog-server";
import { stripeMode } from "@/lib/stripe";
import { trackerIds } from "@/lib/trackers-config";

/** Boutique : catalogue lu dans la base, textes dans la langue du visiteur. */
export default async function ShopLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const [dict, baseCatalog] = await Promise.all([getDict(locale), loadCatalog(locale)]);
  const catalog = { ...baseCatalog, payments: stripeMode() };
  const ids = trackerIds();
  return (
    <Providers catalog={catalog} locale={locale} dict={dict}>
      <div className="proto-bar" role="note">
        {catalog.payments === "test" ? dict.banner.test : dict.banner.construction}
      </div>
      <Nav />
      {children}
      <Footer />
      <ConsentBanner hasTrackers={!!(ids.ga || ids.meta || ids.tiktok)} />
      <Trackers ids={ids} />
    </Providers>
  );
}
