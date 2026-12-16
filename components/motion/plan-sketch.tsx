"use client";

import { useEffect, useRef } from "react";
import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { planAnimation as plan } from "@/data/image-animations";

const HALF_ANGLE = 28;
const STEP = 0.5;
const START = 0.4;

type Camera = (typeof plan.cameras)[number];

function sector(reach: number, aim: number, half: number) {
  const point = (degrees: number) => {
    const radians = (degrees * Math.PI) / 180;
    return `${(reach * Math.cos(radians)).toFixed(1)} ${(reach * Math.sin(radians)).toFixed(1)}`;
  };
  return `M0 0L${point(aim - half)}A${reach} ${reach} 0 0 1 ${point(aim + half)}Z`;
}

function PlacedCamera({ camera, delay, drawn, still }: { camera: Camera; delay: number; drawn: boolean; still: boolean }) {
  const opening = useMotionValue(0);
  const d = useTransform(opening, (amount) => sector(camera.reach, camera.aim, Math.max(0.5, HALF_ANGLE * amount)));

  useEffect(() => {
    if (!drawn) return;
    if (still) return opening.set(1);
    const controls = animate(opening, 1, { delay: delay + 0.2, duration: 0.7, ease: [0.16, 1, 0.3, 1] });
    return () => controls.stop();
  }, [drawn, still, delay, opening]);

  return (
    <g transform={`translate(${camera.x} ${camera.y})`}>
      <motion.path
        animate={{ opacity: drawn ? 1 : 0 }}
        d={d}
        fill="rgb(var(--primary))"
        fillOpacity={0.16}
        initial={false}
        stroke="rgb(var(--primary-strong))"
        strokeDasharray="5 4"
        strokeWidth={1.6}
        transition={{ delay: delay + 0.2, duration: 0.3 }}
      />
      <motion.circle
        animate={drawn ? { opacity: 1, r: still ? 7 : [0, 9, 7] } : { opacity: 0, r: 0 }}
        fill="rgb(var(--surface))"
        initial={false}
        r={7}
        stroke="rgb(var(--primary-strong))"
        strokeWidth={2.4}
        transition={{ delay, duration: 0.45 }}
      />
      <motion.circle
        animate={{ opacity: drawn ? 1 : 0 }}
        fill="rgb(var(--primary-strong))"
        initial={false}
        r={2.6}
        transition={{ delay: delay + 0.15, duration: 0.2 }}
      />
    </g>
  );
}

// Cameras placed on the plan one after another, as the engineers would, once the photo comes into view.
export function PlanSketch() {
  const ref = useRef<SVGSVGElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -15% 0px" });
  const reduceMotion = useReducedMotion();
  const { width, height } = plan.size;

  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0 h-full w-full"
      preserveAspectRatio="xMidYMid slice"
      ref={ref}
      viewBox={`0 0 ${width} ${height}`}
    >
      <g transform={`matrix(${plan.plane.join(" ")})`}>
        {plan.cameras.map((camera, index) => (
          <PlacedCamera
            camera={camera}
            delay={reduceMotion ? 0 : START + index * STEP}
            drawn={inView || !!reduceMotion}
            still={!!reduceMotion}
            key={`${camera.x}-${camera.y}`}
          />
        ))}
      </g>
    </svg>
  );
}
