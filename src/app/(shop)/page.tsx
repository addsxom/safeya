import { Hero } from "@/components/Hero";
import { Collections, Faq, Gifts, Newsletter } from "@/components/sections/Interactive";
import { Compare, DemoVideo, Features, Mission, Quality, Ranges, Reviews, Together } from "@/components/sections/Static";

export default function Home() {
  return (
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
  );
}
