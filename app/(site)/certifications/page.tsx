import type { Metadata } from "next";
import { Reveal } from "@/components/motion/reveal";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { CtaBanner } from "@/components/sections/cta-banner";
import { PageHero } from "@/components/sections/page-hero";
import { NormsList } from "@/components/sections/partner-cloud";
import { certificationsPage as copy } from "@/data/pages";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: copy.navLabel,
  description: copy.metaDescription,
  path: "/certifications",
});

export default function CertificationsPage() {
  return (
    <main className="relative">
      <SiteHeader />
      <PageHero title={copy.hero.title} description={copy.hero.description} />
      <section className="shell-wide section-y">
        <Reveal>
          <NormsList />
        </Reveal>
      </section>
      <CtaBanner />
      <SiteFooter />
    </main>
  );
}
