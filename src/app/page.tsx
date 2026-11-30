import { Hero } from "@/components/Hero";
import { Nav } from "@/components/Nav";
import { Collections, Faq, Gifts, Newsletter } from "@/components/sections/Interactive";
import {
  Compare,
  DemoVideo,
  Features,
  Footer,
  Mission,
  Quality,
  Ranges,
  Reviews,
  Together,
} from "@/components/sections/Static";

export default function Home() {
  return (
    <>
      <div className="proto-bar" role="note">
        Site en construction — produits en développement, visuels et prix provisoires. Aucune vente pour le moment.
      </div>
      <Nav />
      <main>
        <Hero />
        <Mission />
        <Features />
        <Ranges />
        <Collections />
        <DemoVideo />
        <Compare />
        <Quality />
        <Together />
        <Gifts />
        <Reviews />
        <Faq />
        <Newsletter />
      </main>
      <Footer />
    </>
  );
}
