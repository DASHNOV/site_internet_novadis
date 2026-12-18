"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  motion,
  useMotionValue,
  useInView,
  useMotionValueEvent,
  useScroll,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { useSiteContent } from "@/components/content-provider";
import { opacityAt, stepAt } from "./alarm-journey-timeline";
import { FeedInTransit } from "./alarm-journey-feed";
import { cn } from "@/lib/utils";
import { useLiteMode } from "@/lib/use-lite-mode";
import { hasHardwareWebgl } from "@/lib/webgl";

const AlarmJourneyScene = dynamic(
  () => import("@/components/three/alarm-journey-scene").then((m) => m.AlarmJourneyScene),
  { ssr: false },
);

function useSteps() {
  const { alarmJourney, architectureLayers, getSolution } = useSiteContent();
  return alarmJourney.steps.map((step) => ({
    ...step,
    layerLabel: architectureLayers.find((layer) => layer.id === step.layer)?.label ?? "",
    solution: getSolution(step.slug)!,
  }));
}

const staticSubscription = () => () => {};

function StepText({ index, progress, children }: { index: number; progress: MotionValue<number>; children: React.ReactNode }) {
  const opacity = useTransform(progress, (p) => opacityAt(index, p));
  const y = useTransform(opacity, (amount) => 16 * (1 - amount));

  return (
    <motion.div className="pointer-events-none absolute inset-x-0 bottom-0" style={{ opacity, y }}>
      {children}
    </motion.div>
  );
}

function Scrim({ progress }: { progress: MotionValue<number> }) {
  const opacity = useTransform(progress, (p) => opacityAt(stepAt(p), p) * (stepAt(p) === 3 ? 0.49 : 1));
  const detail = useTransform(progress, (p) => stepAt(p) === 0 ? 0 : opacityAt(stepAt(p), p));
  return (
    <>
      <motion.div
        className="pointer-events-none absolute inset-0 bg-linear-to-t from-[#0b1220] to-transparent to-45%"
        style={{ opacity }}
      />
      <motion.div
        className="pointer-events-none absolute inset-0 bg-linear-to-t from-[#0b1220] from-30% to-transparent to-51% lg:landscape:bg-linear-to-r lg:landscape:from-5% lg:landscape:to-60%"
        style={{ opacity: detail }}
      />
    </>
  );
}

function StaticJourney() {
  const { alarmJourney } = useSiteContent();
  const steps = useSteps();
  return (
    <section className="section-dark py-24 lg:py-32">
      <div className="shell-wide">
        <h2 className="section-title max-w-3xl text-balance text-4xl sm:text-5xl">{alarmJourney.title}</h2>
        <figure className="mt-12 max-w-3xl">
          <div className="relative overflow-hidden border-2 border-danger">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt="" className="block aspect-video w-full object-cover" loading="lazy" src={alarmJourney.feedStill} />
          </div>
          <figcaption className="inline-block bg-danger px-3 py-1 font-mono text-[12px] font-bold uppercase tracking-[0.14em] text-white">
            {alarmJourney.detection}
          </figcaption>
        </figure>
        <ol className="mt-14 grid gap-8 lg:grid-cols-3">
          {steps.map((step, index) => (
            <li className="border-t border-white/12 pt-6" key={step.slug}>
              <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-primary">
                {`0${index + 1} · ${step.layerLabel}`}
              </p>
              <h3 className="mt-4 font-display text-2xl font-semibold tracking-tight text-white">
                {step.solution.shortTitle}
              </h3>
              <p className="mt-3 text-sm leading-7 text-foreground">{step.solution.summary}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const motionPreference = "(prefers-reduced-motion: reduce)";

function listenMotion(change: () => void) {
  const query = window.matchMedia(motionPreference);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}

export function AlarmJourney() {
  const [mounted, setMounted] = useState(false);
  const onReady = useCallback(() => setMounted(true), []);
  const lite = useLiteMode();
  const reduced = useSyncExternalStore(listenMotion, () => window.matchMedia(motionPreference).matches, () => false);
  const [gl] = useState(() => typeof window !== "undefined" && hasHardwareWebgl());
  const hydrated = useSyncExternalStore(staticSubscription, () => true, () => false);
  const [slow, setSlow] = useState<SlowSwitch | null>(null);

  // The still section is far shorter than the scroll track: a visitor already inside lands at its start instead of further down the page.
  useLayoutEffect(() => {
    if (slow?.inside) window.scrollTo({ top: slow.top, behavior: "instant" });
  }, [slow]);

  if (hydrated && (!gl || slow || (mounted ? reduced : lite))) return <StaticJourney />;
  return <InteractiveJourney onReady={onReady} onTooSlow={setSlow} />;
}

type SlowSwitch = { top: number; inside: boolean };

function InteractiveJourney({ onReady, onTooSlow }: { onReady: () => void; onTooSlow: (at: SlowSwitch) => void }) {
  const { alarmJourney, uiLabels } = useSiteContent();
  const steps = useSteps();
  const sectionRef = useRef<HTMLElement>(null);
  const near = useInView(sectionRef, { once: true, margin: "800px 0px" });
  const onScreen = useInView(sectionRef);
  const [activeStep, setActiveStep] = useState(0);
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end end"] });

  const progress = useMotionValue(0);
  const [focusable, setFocusable] = useState(0);
  const { crossAt, hold } = alarmJourney;
  const timing = useMemo(() => ({ crossAt, hold }), [crossAt, hold]);
  const tooSlow = useCallback(() => {
    const box = sectionRef.current?.getBoundingClientRect();
    if (box) onTooSlow({ top: box.top + window.scrollY, inside: box.top < 0 });
  }, [onTooSlow]);

  useEffect(() => {
    let frame = 0;
    let last = 0;
    function follow(now: number) {
      frame = 0;
      const goal = scrollYProgress.get();
      const distance = goal - progress.get();
      const snap = Math.abs(distance) > 0.065 || Math.abs(distance) < 0.00005;
      progress.set(snap ? goal : goal - distance * Math.exp(Math.min(last - now, -1) / 55));
      last = now;
      if (!snap) frame = requestAnimationFrame(follow);
    }
    function sync() {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(follow);
    }
    progress.set(scrollYProgress.get());
    const unsubscribe = scrollYProgress.on("change", sync);
    return () => {
      unsubscribe();
      cancelAnimationFrame(frame);
    };
  }, [progress, scrollYProgress]);

  useMotionValueEvent(progress, "change", (value) => {
    const step = stepAt(value);
    setActiveStep(step);
    setFocusable(opacityAt(step, value) > 0.55 ? step : 0);
  });

  return (
    <section className="section-dark relative h-[600vh]" ref={sectionRef}>
      <div className="sticky top-0 h-screen overflow-hidden">
        <div className="absolute inset-0">
          {near && (
            <AlarmJourneyScene
              onReady={onReady}
              onTooSlow={tooSlow}
              active={onScreen}
              detection={alarmJourney.detection}
              feed={alarmJourney.feed}
              frames={alarmJourney.feedFrames}
              gateFeed={alarmJourney.gateFeed}
              timing={timing}
              hotspots={[
                { label: steps[0].solution.shortTitle, sublabel: steps[0].solution.product },
                { label: steps[1].solution.shortTitle, sublabel: steps[1].solution.product },
                { label: steps[2].solution.shortTitle, sublabel: steps[2].solution.product },
              ]}
              progress={progress}
            />
          )}
        </div>
        <Scrim progress={progress} />
        {near && <FeedInTransit detection={alarmJourney.detection} frames={alarmJourney.feedFrames} progress={progress} timing={timing} />}

        <div className="shell-wide relative flex h-full items-end pb-[clamp(1.75rem,7svh,5rem)]">
          <div className="relative h-[340px] w-full max-w-xl lg:landscape:max-w-[38vw]">
            <StepText index={0} progress={progress}>
              <h2 className="section-title text-balance text-4xl sm:text-5xl lg:text-[3.4rem]">{alarmJourney.title}</h2>
            </StepText>
            {steps.map((step, index) => (
              <StepText index={index + 1} key={step.slug} progress={progress}>
                <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-primary">
                  {`0${index + 1} / 0${steps.length} · ${step.layerLabel}`}
                </p>
                <h3 className="mt-4 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                  {step.solution.shortTitle}
                </h3>
                {step.solution.product && (
                  <p className="mt-2 lg:landscape:max-w-[min(27vw,24rem)] font-mono text-[12px] uppercase tracking-[0.14em] text-muted-strong">
                    {step.solution.product}
                  </p>
                )}
                <p className="mt-4 lg:landscape:max-w-[min(27vw,24rem)] text-base leading-7 text-foreground">{step.solution.summary}</p>
                <Link
                  className={cn(
                    "mt-5 inline-flex items-center gap-2 text-sm font-medium text-white",
                    focusable === index + 1 ? "pointer-events-auto" : "pointer-events-none",
                  )}
                  href={`/solutions/${step.slug}`}
                  tabIndex={focusable === index + 1 ? 0 : -1}
                >
                  {uiLabels.learnMore}
                  <ArrowUpRight className="cta-arrow h-4 w-4" />
                </Link>
              </StepText>
            ))}
          </div>
        </div>

        <div
          aria-hidden
          className="pointer-events-none absolute -right-10 top-12 hidden h-56 w-[390px] bg-[radial-gradient(ellipse_at_68%_47%,rgba(11,18,32,.94)_0%,rgba(11,18,32,.78)_32%,transparent_70%)] lg:block"
        />
        <ol aria-hidden className="pointer-events-none absolute right-6 top-28 hidden flex-col gap-4 lg:flex">
          {steps.map((step, index) => (
            <li
              className={cn(
                "flex items-center justify-end gap-3 font-mono text-[12px] uppercase tracking-[0.14em]",
                activeStep === index + 1 ? "text-white" : "text-white/75",
              )}
              key={step.slug}
            >
              {step.layerLabel}
              <span
                className={cn(
                  "h-2 w-2 rounded-full transition-colors duration-300",
                  activeStep === index + 1 ? "bg-primary" : "bg-white/25",
                )}
              />
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
