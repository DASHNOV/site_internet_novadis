"use client";

import { useEffect, useRef } from "react";
import { motion, useTransform, type MotionValue } from "framer-motion";
import { binaryAt, crossingAt, ease, feedTime, lens, rack, ramp, screen, type FeedTiming } from "./alarm-journey-timeline";

export type FeedFrames = { src: string; columns: number; rows: number; count: number };

export type FeedProps = {
  frames: FeedFrames;
  timing: FeedTiming;
  detection: string;
  progress: MotionValue<number>;
  view?: FeedView;
};

// How the card is shown at a scroll position: its opacity and the scale it is drawn at.
export type FeedView = (p: number) => { opacity: number; scale: number };

export const FEED_WIDTH = "clamp(112px, 17vw, 248px)";

function clock(seconds: number) {
  const whole = Math.floor(seconds);
  return `00:00:${String(whole).padStart(2, "0")}`;
}

const CELL_WIDTH = 6.5;
const CELL_HEIGHT = 9;
const FRONT = 0.28;
const FLICKER_MS = 80;
const MAX_BACKING = 1600;

function channels(value: string) {
  return `rgb(${value.trim().split(/\s+/).join(",")})`;
}

const unchanged: FeedView = () => ({ opacity: 1, scale: 1 });

// The picture redrawn as 0s and 1s, cell by cell, each digit as bright as the part of the frame it replaces.
// It reads no layout while scrolling: its size comes from a ResizeObserver and its on-screen scale from `view`.
function BitLayer({ frames, timing, progress, view = unchanged }: Pick<FeedProps, "frames" | "timing" | "progress" | "view">) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    const surface = element;
    const pen = context;
    const { columns, rows, count } = frames;
    const fps = (count - 1) / timing.hold;
    const sheet = new Image();
    sheet.src = frames.src;
    const sampler = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const style = getComputedStyle(surface);
    const accent = channels(style.getPropertyValue("--accent"));
    const night = channels(style.getPropertyValue("--night"));
    const font = style.fontFamily;
    let width = 0;
    let height = 0;
    let cols = 0;
    let lines = 0;
    let seeds = new Float32Array(0);
    let light: Float32Array | null = null;
    let sampled = "";
    let painted = false;
    let frame = 0;
    let drawn = { tick: -1, amount: -1, index: -1, cols: 0, backing: 0 };

    const observer = new ResizeObserver(([entry]) => {
      width = entry.contentRect.width;
      height = entry.contentRect.height;
      drawn.backing = -1;
    });
    observer.observe(surface);

    // Cells keep their size on screen, so the digits stay readable while the card shrinks into the fibre.
    function layout(scale: number) {
      const shrink = Math.min(1, Math.max(0.35, scale));
      const nextCols = Math.max(6, Math.round((width * shrink) / CELL_WIDTH));
      const nextLines = Math.max(4, Math.round((height * shrink) / CELL_HEIGHT));
      if (nextCols === cols && nextLines === lines) return;
      cols = nextCols;
      lines = nextLines;
      seeds = new Float32Array(cols * lines * 3);
      let state = 911;
      const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < cols * lines; i++) {
        seeds[i * 3] = 0.72 * random() + 0.28 * ((i % cols) / cols);
        seeds[i * 3 + 1] = 0.05 + 0.4 * random();
        seeds[i * 3 + 2] = random() * 2;
      }
      sampled = "";
    }

    // Grows or shrinks the backing store in large steps only: the card in transit is scaled up to the whole screen.
    function fit(scale: number) {
      const target = Math.min(MAX_BACKING, Math.max(64, Math.round(width * scale * devicePixelRatio)));
      if (drawn.backing !== -1 && target <= surface.width * 1.3 && target >= surface.width * 0.6) return;
      surface.width = target;
      surface.height = Math.round((target * height) / width);
      drawn.backing = target;
    }

    function luminance(index: number) {
      const key = `${index}:${cols}x${lines}`;
      if (key === sampled) return light;
      if (!sampler || !sheet.complete || !sheet.naturalWidth) return null;
      const w = sheet.naturalWidth / columns;
      const h = sheet.naturalHeight / rows;
      sampler.canvas.width = cols;
      sampler.canvas.height = lines;
      sampler.drawImage(sheet, (index % columns) * w, Math.floor(index / columns) * h, w, h, 0, 0, cols, lines);
      try {
        const data = sampler.getImageData(0, 0, cols, lines).data;
        light = new Float32Array(cols * lines);
        for (let i = 0; i < light.length; i++) {
          light[i] = (0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2]) / 255;
        }
      } catch {
        light = null;
      }
      sampled = key;
      return light;
    }

    function clear() {
      if (!painted) return;
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.clearRect(0, 0, surface.width, surface.height);
      painted = false;
      drawn = { ...drawn, tick: -1 };
    }

    function paint(amount: number, tick: number, shade: Float32Array | null) {
      const cellWidth = width / cols;
      const cellHeight = height / lines;
      pen.setTransform(surface.width / width, 0, 0, surface.height / height, 0, 0);
      pen.clearRect(0, 0, width, height);
      pen.fillStyle = night;
      if (amount >= 1) {
        pen.globalAlpha = 0.95;
        pen.fillRect(0, 0, width, height);
      } else {
        for (let i = 0; i < cols * lines; i++) {
          const lead = amount * (1 + FRONT) - seeds[i * 3];
          if (lead <= 0) continue;
          pen.globalAlpha = 0.95 * Math.min(1, lead / FRONT);
          pen.fillRect((i % cols) * cellWidth, Math.floor(i / cols) * cellHeight, cellWidth + 0.5, cellHeight + 0.5);
        }
      }
      pen.font = `${Math.round(cellHeight * 0.95)}px ${font}`;
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      // Settled digits first in one colour, then the white front, to keep colour switches to two per paint.
      for (let pass = 0; pass < 2; pass++) {
        pen.fillStyle = pass === 0 ? accent : "#fff";
        for (let i = 0; i < cols * lines; i++) {
          const lead = amount * (1 + FRONT) - seeds[i * 3];
          if (lead <= 0) continue;
          const settled = Math.min(1, lead / FRONT);
          if ((settled >= 1) !== (pass === 0)) continue;
          pen.globalAlpha = pass === 0 ? 0.22 + 0.78 * (shade ? shade[i] : 0.5) : 0.3 + 0.65 * (1 - settled);
          const bit = Math.floor(seeds[i * 3 + 2] + tick * seeds[i * 3 + 1]) & 1;
          pen.fillText(bit ? "1" : "0", ((i % cols) + 0.5) * cellWidth, (Math.floor(i / cols) + 0.5) * cellHeight + 0.5);
        }
      }
      pen.globalAlpha = 1;
      painted = true;
    }

    function render(now: number) {
      const p = progress.get();
      const amount = binaryAt(p);
      if (amount <= 0) {
        clear();
        frame = 0;
        return;
      }
      frame = requestAnimationFrame(render);
      const { opacity, scale } = view(p);
      if (opacity <= 0.01 || !width || !height) {
        clear();
        return;
      }
      const tick = Math.floor(now / FLICKER_MS);
      const index = Math.min(count - 1, Math.round(feedTime(p, timing) * fps));
      const level = Math.round(amount * 200) / 200;
      fit(scale);
      layout(scale);
      if (tick === drawn.tick && level === drawn.amount && index === drawn.index && cols === drawn.cols && drawn.backing !== -1 && painted) return;
      drawn = { tick, amount: level, index, cols, backing: drawn.backing };
      paint(level, tick, luminance(index));
    }

    function wake(p: number) {
      if (!frame && binaryAt(p) > 0) frame = requestAnimationFrame(render);
    }
    wake(progress.get());
    const stop = progress.on("change", wake);
    return () => {
      stop();
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [frames, timing, progress, view]);

  return <canvas aria-hidden className="absolute inset-0 size-full font-mono" ref={canvas} />;
}

// The camera feed as a small monitor: the frame comes from the scroll, the alarm frame shows once the intruder crosses.
export function FeedCard({ frames, timing, detection, progress, view }: FeedProps) {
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
      <BitLayer frames={frames} progress={progress} timing={timing} view={view} />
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

function transitOpacity(p: number) {
  if (p < lens.reveal) return ease(p, lens.open, lens.inside) * (1 - ease(p, lens.reveal - 0.022, lens.reveal));
  return ease(p, rack.open, rack.inside) * (1 - ease(p, rack.reveal + 0.004, screen.plane));
}

function transitScale(p: number) {
  if (p < lens.reveal) return 0.62 - 0.22 * ramp(p, lens.inside, lens.reveal);
  const width = typeof window === "undefined" ? 1 : window.innerWidth;
  const card = Math.min(248, Math.max(112, width * 0.17));
  const open = ease(p, rack.reveal - 0.02, screen.plane);
  return 0.48 + (width / card - 0.48) * open;
}

const transitView: FeedView = (p) => ({ opacity: transitOpacity(p), scale: transitScale(p) });

// Inside each fibre run the feed rides ahead of the camera; in the last one it opens into the alarm screen.
export function FeedInTransit(props: FeedProps) {
  const { progress } = props;
  const opacity = useTransform(progress, transitOpacity);
  const scale = useTransform(progress, transitScale);

  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
      style={{ opacity, scale, width: FEED_WIDTH }}
    >
      <FeedCard {...props} view={transitView} />
    </motion.div>
  );
}
