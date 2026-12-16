"use client";

import { useRef } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";

const PERCENT = /^\s*(\d+(?:,\d+)?)\s*%\s*$/;

// Fills in step with CountUp (same duration and easing) for figures given as a percentage.
// Other figures keep an empty track of the same height, so labels stay aligned across the row.
export function PercentBar({ value }: { value: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -8% 0px" });
  const reduceMotion = useReducedMotion();
  const match = value.match(PERCENT);
  const share = match ? Math.min(100, Number(match[1].replace(",", "."))) / 100 : 0;

  return (
    <div aria-hidden className="h-[3px] w-full max-w-40" ref={ref}>
      {match && (
        <div className="h-full w-full bg-hairline">
          <motion.div
            animate={{ scaleX: inView || reduceMotion ? share : 0 }}
            className="h-full w-full origin-left bg-primary"
            initial={false}
            transition={reduceMotion ? { duration: 0 } : { duration: 1.6, ease: [0.16, 1, 0.3, 1] }}
          />
        </div>
      )}
    </div>
  );
}
