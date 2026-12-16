import type { Metadata } from "next";
import { ArrowUpRight, Mail } from "lucide-react";
import { getSiteContent } from "@/lib/content/server";
import { ContactForm } from "@/components/sections/contact-form";
import { MediaFrame } from "@/components/sections/media-frame";
import { PageHero } from "@/components/sections/page-hero";
import { Reveal } from "@/components/motion/reveal";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { IconBadge } from "@/components/ui/icon-badge";
import { AccentTitle, SplitTitle } from "@/components/ui/split-title";
import { salesContactsCopy } from "@/data/contact-form";
import { contactServicesCopy } from "@/data/pages";
import { contactDetails, serviceEmails } from "@/data/site";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Contact",
  description: "Contactez Novadis pour échanger sur la sûreté, la convergence et la modernisation de vos systèmes de sécurité.",
  path: "/contact",
});

export default async function ContactPage() {
  const { mediaLibrary, contactChannels, contactTopics, contactPage: copy } = await getSiteContent();
  return (
    <main className="relative">
      <SiteHeader />
      <PageHero title={copy.hero.title} description={copy.hero.description}>
        <MediaFrame
          priority
          alt={copy.hero.mediaAlt}
          caption={copy.hero.mediaCaption}
          className="aspect-[16/11]"
          kind="image"
          src={mediaLibrary.pageContact}
        />
      </PageHero>

      <section className="shell-wide pt-10">
        <ul className="grid border-l border-t border-hairline sm:grid-cols-3">
          {contactChannels.map((channel) => (
            <li className="border-b border-r border-hairline" key={channel.label}>
              <a
                className="group flex h-full items-start gap-4 bg-surface p-6 transition-colors duration-150 hover:bg-background-soft"
                href={channel.href}
              >
                <IconBadge className="mt-0.5" icon={channel.icon} />
                <span className="flex-1">
                  <span className="block text-sm text-muted-strong">{channel.label}</span>
                  <span className="mt-1 block text-sm font-semibold text-foreground-strong group-hover:text-primary-strong">
                    {channel.value}
                  </span>
                </span>
                <ArrowUpRight aria-hidden className="cta-arrow h-4 w-4 text-primary-strong" />
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="shell-wide pt-16 sm:pt-20">
        <Reveal className="max-w-2xl">
          <h2 className="section-title text-balance text-[clamp(1.75rem,2.6vw,2.25rem)]">
            <SplitTitle text={contactServicesCopy.title} />
          </h2>
          <p className="mt-4 text-base leading-7 text-muted-strong">{contactServicesCopy.intro}</p>
        </Reveal>
        <Reveal className="mt-8" delay={0.06}>
          <ul className="grid border-l border-t border-hairline sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {serviceEmails.map((item) => (
              <li className="border-b border-r border-hairline" key={item.email}>
                <a
                  className="group flex h-full flex-col gap-2 bg-surface p-6 transition-colors duration-150 hover:bg-background-soft"
                  href={`mailto:${item.email}`}
                >
                  <span className="font-display text-lg font-bold tracking-tight text-foreground-strong">{item.service}</span>
                  <span className="text-sm leading-6 text-muted-strong">{item.scope}</span>
                  <span className="mt-auto flex items-center gap-2 pt-3 text-sm font-semibold text-primary-strong">
                    <Mail aria-hidden className="h-4 w-4 shrink-0" />
                    <span className="break-all">{item.email}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </Reveal>
      </section>

      <section className="section-y">
        <div className="shell-wide grid gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
          <Reveal>
            <h2 className="section-title text-balance text-[clamp(1.75rem,2.6vw,2.25rem)]">
              <SplitTitle text={copy.topicsTitle} />
            </h2>
            <ul className="mt-8 border-t border-hairline">
              {contactTopics.map((item) => (
                <li className="border-b border-hairline py-4 text-base leading-7 text-foreground-strong" key={item}>
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-9 max-w-md text-sm leading-7 text-muted-strong">{copy.meetingNote}</p>
          </Reveal>

          <Reveal delay={0.06}>
            <div className="panel scroll-mt-24 p-6 sm:p-10" id={salesContactsCopy.formAnchor}>
              <h2 className="section-title text-balance text-[clamp(1.75rem,2.6vw,2.25rem)]">
                <AccentTitle title={copy.formTitle} />
              </h2>
              <ContactForm contacts={[]} defaultContact="" fallbackEmail={contactDetails.email} />
            </div>
          </Reveal>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
