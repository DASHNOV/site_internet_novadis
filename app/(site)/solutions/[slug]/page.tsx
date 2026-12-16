import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { CtaBanner } from "@/components/sections/cta-banner";
import { MediaFrame } from "@/components/sections/media-frame";
import { PageHero } from "@/components/sections/page-hero";
import { SectionHeading } from "@/components/sections/section-heading";
import { Reveal } from "@/components/motion/reveal";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { Button } from "@/components/ui/button";
import { CheckList } from "@/components/ui/check-list";
import { SplitTitle } from "@/components/ui/split-title";
import { AxisExplode } from "@/components/motion/axis-explode";
import { BadgeDoor } from "@/components/motion/badge-door";
import { IntrusionScene } from "@/components/motion/intrusion-scene";
import { SupervisionRoom } from "@/components/three/supervision-room";
import { getPublishedContent, getSiteContent } from "@/lib/content/server";
import { cn } from "@/lib/utils";
import { cleanText } from "@/lib/content/stega";
import { lidarChapter } from "@/data/lidar-walkthrough";
import { amadeusConsole } from "@/data/amadeus-console";
import { AmadeusConsole } from "@/components/amadeus/amadeus-console";
import { AnalyticsScene } from "@/components/motion/analytics-scene";
import { KeypadGlow } from "@/components/motion/keypad-glow";
import { keypadAnimation } from "@/data/image-animations";
import { analyticsScene } from "@/data/analytics-scene";
import { JsonLd } from "@/components/seo/json-ld";
import { pageMetadata, solutionJsonLd } from "@/lib/seo";

// La visite LiDAR (Three.js, splats) ne se charge que sur sa page.
const LidarWalkthrough = dynamic(() => import("@/components/three/lidar-walkthrough").then((m) => m.LidarWalkthrough));

type Params = Promise<{ slug: string }>;

export async function generateStaticParams() {
  const { solutions } = await getPublishedContent();
  return [...solutions.map((solution) => ({ slug: solution.slug })), { slug: lidarChapter.slug }];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const { getSolution } = await getSiteContent();
  const solution = getSolution(slug);
  if (!solution) return {};
  return pageMetadata({ title: cleanText(solution.title), description: cleanText(solution.summary), path: `/solutions/${slug}` });
}

export default async function SolutionDetailPage({ params }: { params: Params }) {
  const { slug } = await params;
  const { getSolution, badgeDoor, intrusionScene, supervisionRoom, axisExplode, solutionDetailPage: copy } =
    await getSiteContent();
  const solution = getSolution(slug);
  if (!solution) notFound();
  const isLidarPage = lidarChapter.slug === slug;
  const hasConsole = amadeusConsole.solutionSlug === slug;
  const hasKeypad = keypadAnimation.solutionSlug === slug && keypadAnimation.imagePattern.test(solution.media.src);

  return (
    <main className="relative">
      <JsonLd data={solutionJsonLd({ slug, title: cleanText(solution.title), summary: cleanText(solution.summary) })} />
      <SiteHeader />
      <nav aria-label="Fil d'Ariane" className={cn("shell-wide pt-6", hasConsole && "lg:pt-1")}>
        <Link
          className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-strong hover:text-primary-strong"
          href={isLidarPage ? `/solutions/${lidarChapter.parentSlug}` : "/solutions"}
        >
          <ArrowLeft aria-hidden className="h-4 w-4" />
          {isLidarPage ? lidarChapter.backLabel : copy.backLink}
        </Link>
      </nav>
      <PageHero title={solution.title} description={solution.intro} stacked={hasConsole}>
        {hasConsole ? (
          <>
            <AmadeusConsole className="xl:mx-[calc(50%-min(800px,50vw-32px))]" />
            <p className="mt-8 max-w-3xl text-base leading-7 text-muted-strong">{amadeusConsole.section.help}</p>
            <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {amadeusConsole.section.legends.map((legend, index) => (
                <li className="flex gap-3" key={legend.title}>
                  <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-primary-strong text-[13px] font-bold text-white">
                    {index + 1}
                  </span>
                  <div>
                    <p className="font-display text-base font-bold text-foreground-strong">{legend.title}</p>
                    <p className="mt-1 text-sm leading-6 text-muted-strong">{legend.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <MediaFrame
            priority
            alt={solution.media.alt}
            className="aspect-[16/11]"
            kind={solution.media.kind}
            overlay={hasKeypad && <KeypadGlow />}
            poster={solution.media.poster}
            src={solution.media.src}
          />
        )}
      </PageHero>

      {slug === badgeDoor.solutionSlug && (
        <div className="mt-16">
          <BadgeDoor />
        </div>
      )}

      {slug === intrusionScene.solutionSlug && (
        <div className="mt-16">
          <IntrusionScene />
        </div>
      )}

      {slug === supervisionRoom.solutionSlug && (
        <div className="mt-16">
          <SupervisionRoom />
        </div>
      )}

      {lidarChapter.parentSlug === slug && (
        <section className="section-y pb-0!">
          <div className="shell-wide flex flex-col gap-10 lg:flex-row lg:items-center lg:gap-16">
            <Reveal className="lg:w-1/2">
              <MediaFrame alt={lidarChapter.imageAlt} className="aspect-[4/3]" kind="image" src={lidarChapter.image} />
            </Reveal>
            <Reveal className="lg:w-1/2" delay={0.06}>
              <h2 className="section-title text-balance text-[clamp(1.75rem,2.8vw,2.5rem)]">{lidarChapter.title}</h2>
              <p className="mt-6 max-w-xl text-base leading-7 text-muted-strong sm:text-lg">{lidarChapter.description}</p>
              <div className="mt-9">
                <Link href={`/solutions/${lidarChapter.slug}`}>
                  <Button variant="outline">
                    {lidarChapter.cta}
                    <ArrowUpRight className="cta-arrow h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </Reveal>
          </div>
        </section>
      )}

      {isLidarPage && (
        <div className="mt-16">
          <LidarWalkthrough />
        </div>
      )}

      {slug === axisExplode.solutionSlug && (
        <div className="mt-16">
          <AxisExplode />
        </div>
      )}

      {slug === analyticsScene.solutionSlug && (
        <div className="mt-16">
          <AnalyticsScene />
        </div>
      )}

      <section className="section-y">
        <div className="shell-wide grid border-y border-hairline lg:grid-cols-2">
          <Reveal className="h-full border-hairline py-12 lg:border-r lg:py-14 lg:pr-14">
            <h2 className="section-title text-balance text-[clamp(1.75rem,2.6vw,2.25rem)]">
              <SplitTitle lead={2} text={copy.contextTitle} />
            </h2>
            <p className="mt-5 text-base leading-7 text-muted-strong">{solution.problem}</p>
            <h3 className="mt-10 font-display text-lg font-bold text-foreground-strong">{copy.capabilitiesTitle}</h3>
            <CheckList className="mt-4" items={solution.capabilities} />
          </Reveal>

          <Reveal className="h-full border-t border-hairline py-12 lg:border-t-0 lg:py-14 lg:pl-14" delay={0.06}>
            <h2 className="section-title text-balance text-[clamp(1.75rem,2.6vw,2.25rem)]">
              <SplitTitle lead={2} text={copy.answerTitle} />
            </h2>
            <p className="mt-5 text-base leading-7 text-muted-strong">{solution.solution}</p>
            <h3 className="mt-10 font-display text-lg font-bold text-foreground-strong">{copy.benefitsTitle}</h3>
            <CheckList className="mt-4" items={solution.benefits} tone="success" />
          </Reveal>
        </div>
      </section>

      <section className="section-soft section-y">
        <div className="shell-wide">
          <SectionHeading title={copy.outcomesTitle} />
          <ul className="mt-12 grid border-l border-t border-hairline sm:grid-cols-2 lg:grid-cols-4">
            {solution.outcomes.map((outcome) => (
              <li
                className="border-b border-r border-hairline bg-surface p-6 font-display text-lg font-bold leading-snug text-foreground-strong sm:p-7"
                key={outcome}
              >
                {outcome}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <CtaBanner />
      <SiteFooter />
    </main>
  );
}
