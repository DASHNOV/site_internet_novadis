"use client";

import { useEffect, useRef } from "react";
import { motion, useTransform, type MotionValue } from "framer-motion";
import { crossingAt, ease, feedTime, lens, rack, ramp, screen, type FeedTiming } from "./alarm-journey-timeline";

export type FeedFrames = { src: string; columns: number; rows: number; count: number };

export type FeedProps = {
  frames: FeedFrames;
  timing: FeedTiming;
  detection: string;
  progress: MotionValue<number>;
};

export const FEED_WIDTH = "clamp(112px, 17vw, 248px)";

function clock(seconds: number) {
  const whole = Math.floor(seconds);
  return `00:00:${String(whole).padStart(2, "0")}`;
}

// The camera feed as a small monitor: the frame comes from the scroll, the alarm frame shows once the intruder crosses.
export function FeedCard({ frames, timing, detection, progress }: FeedProps) {
  const sprite = useRef<HTMLDivElement>(null);
  const alarm = useRef<HTMLDivElement>(null);
  const time = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const { columns, rows, count } = frames;
    const fps = (count - 1) / timing.hold;
    const crossing = crossingAt(timing);
    let shown = -1;
    let alarmed: boolean | undefined;
    function draw(p: number) {
      const t = feedTime(p, timing);
      const index = Math.min(count - 1, Math.round(t * fps));
      if (index !== shown && sprite.current && time.current) {
        shown = index;
        const column = index % columns;
        const row = Math.floor(index / columns);
        sprite.current.style.backgroundPosition = `${(column / (columns - 1)) * 100}% ${(row / (rows - 1)) * 100}%`;
        time.current.textContent = clock(t);
      }
      const next = p >= crossing;
      if (next !== alarmed && alarm.current) {
        alarmed = next;
        alarm.current.style.opacity = next ? "1" : "0";
      }
    }
    draw(progress.get());
    return progress.on("change", draw);
  }, [frames, timing, progress]);

  return (
    <div className="relative aspect-video w-full overflow-hidden border border-white/45 bg-night shadow-[0_0_28px_#36a4d955]">
      <div
        className="absolute inset-0"
        ref={sprite}
        style={{
          backgroundImage: `url(${frames.src})`,
          backgroundSize: `${frames.columns * 100}% ${frames.rows * 100}%`,
        }}
      />
      <span className="absolute left-1.5 top-1 flex items-center gap-1.5 font-mono text-[9px] tracking-[0.12em] text-white/85">
        <span className="size-1.5 animate-pulse rounded-full bg-danger" />
        <span ref={time} />
      </span>
      <div className="absolute inset-0 border-2 border-danger" ref={alarm} style={{ opacity: 0 }}>
        <span className="absolute inset-x-0 bottom-0 truncate bg-danger px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase tracking-[0.06em] text-white sm:text-[9px] sm:tracking-[0.12em]">
          {detection}
        </span>
      </div>
    </div>
  );
}

// Inside each fibre run the feed rides ahead of the camera; in the last one it opens into the alarm screen.
export function FeedInTransit(props: FeedProps) {
  const { progress } = props;
  const opacity = useTransform(progress, (p) => {
    if (p < lens.reveal) return ease(p, lens.open, lens.inside) * (1 - ease(p, lens.reveal - 0.022, lens.reveal));
    return ease(p, rack.open, rack.inside) * (1 - ease(p, rack.reveal + 0.004, screen.plane));
  });
  const scale = useTransform(progress, (p) => {
    if (p < lens.reveal) return 0.62 - 0.22 * ramp(p, lens.inside, lens.reveal);
    const width = typeof window === "undefined" ? 1 : window.innerWidth;
    const card = Math.min(248, Math.max(112, width * 0.17));
    const open = ease(p, rack.reveal - 0.02, screen.plane);
    return 0.48 + (width / card - 0.48) * open;
  });

  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
      style={{ opacity, scale, width: FEED_WIDTH }}
    >
      <FeedCard {...props} />
    </motion.div>
  );
}
