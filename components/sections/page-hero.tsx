import type { ReactNode } from "react";
import { Reveal } from "@/components/motion/reveal";
import { SplitTitle } from "@/components/ui/split-title";
import { cn } from "@/lib/utils";

type PageHeroProps = {
  title: string;
  description: string;
  children?: ReactNode;
  /** Places wide content under the title instead of beside it. */
  stacked?: boolean;
};

export function PageHero({ title, description, children, stacked = false }: PageHeroProps) {
  return (
    <section className="border-b border-hairline">
      <div
        className={cn(
          "shell-wide grid pb-16 lg:pb-24",
          stacked
            ? "grid-cols-[minmax(0,1fr)] gap-10 pt-8 lg:gap-6 lg:pt-1"
            : "gap-12 pt-14 lg:grid-cols-[minmax(0,1fr)_minmax(360px,1fr)] lg:items-center lg:pt-20",
        )}
      >
        <div className={cn(!stacked && "max-w-3xl")}>
          <Reveal>
            <h1
              className={cn(
                "section-title text-balance",
                stacked ? "text-[clamp(2.5rem,4vw,3.25rem)]" : "text-[clamp(2.5rem,5vw,4.25rem)]",
              )}
            >
              <SplitTitle text={title} />
            </h1>
          </Reveal>
          <Reveal delay={0.08}>
            <p className={cn("text-base leading-7 text-muted-strong sm:text-lg", stacked ? "mt-5 lg:mt-2" : "mt-6 max-w-xl")}>{description}</p>
          </Reveal>
        </div>
        {children && <Reveal delay={0.14}>{children}</Reveal>}
      </div>
    </section>
  );
}
