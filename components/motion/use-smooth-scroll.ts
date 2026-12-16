"use client";

import { useEffect, type RefObject } from "react";
import { useReducedMotion, useScroll, useSpring, type MotionValue } from "framer-motion";

type Offset = NonNullable<Parameters<typeof useScroll>[0]>["offset"];

// A mouse wheel moves the page in ~100px notches, so scroll-scrubbed scenes jumped once per notch
// while a trackpad looked fluid. The spring eases the progress between notches; damping is above
// critical so it never overshoots the 0–1 range.
const SPRING = { stiffness: 300, damping: 40, restDelta: 0.0005 };

export function useSmoothScroll(target: RefObject<HTMLElement | null>, offset: Offset): MotionValue<number> {
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({ target, offset });
  const smooth = useSpring(scrollYProgress, SPRING);

  // Landing mid-page (reload, anchor) starts at the right place instead of sweeping up from 0.
  useEffect(() => {
    const frame = requestAnimationFrame(() => smooth.jump(scrollYProgress.get()));
    return () => cancelAnimationFrame(frame);
  }, [smooth, scrollYProgress]);

  return reduceMotion ? scrollYProgress : smooth;
}
