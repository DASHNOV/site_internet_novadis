"use client";

import { useRef } from "react";
import { motion, useInView } from "framer-motion";
import { keypadAnimation as keypad } from "@/data/image-animations";
import { useLiteMode } from "@/lib/use-lite-mode";

// One cycle: the code is typed key by key, a dot per key shows on the screen, then the light turns green.
const CYCLE = 8;
const FIRST_KEY = 1;
const KEY_GAP = 0.55;
const DISARMED = FIRST_KEY + keypad.keys.length * KEY_GAP + 0.25;
const RESET = 6.6;
const FADE = 0.4;

const at = (seconds: number) => Math.min(1, Math.max(0, seconds / CYCLE));
const loop = (times: number[]) => ({ duration: CYCLE, times, repeat: Infinity, ease: "easeOut" as const });

// Opacity steps for a mark that appears at `start` and stays until the reset.
const holdUntilReset = (start: number) => ({
  opacity: [0, 0, 1, 1, 0, 0],
  transition: loop([0, at(start), at(start + 0.12), at(RESET), at(RESET + FADE), 1]),
});

// Drawn over the photo with the same crop as the image (object-cover, centred).
export function KeypadGlow() {
  const ref = useRef<SVGSVGElement>(null);
  const inView = useInView(ref, { margin: "0px 0px -10% 0px" });
  const lite = useLiteMode();
  const play = inView && !lite;
  const { width, height } = keypad.size;
  const dotY = keypad.screen.y + keypad.screen.height / 2;

  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0 h-full w-full"
      preserveAspectRatio="xMidYMid slice"
      ref={ref}
      viewBox={`0 0 ${width} ${height}`}
    >
      <defs>
        <radialGradient id="keypad-key">
          <stop offset="0%" stopColor="rgb(var(--glow))" stopOpacity="0.95" />
          <stop offset="45%" stopColor="rgb(var(--glow))" stopOpacity="0.4" />
          <stop offset="100%" stopColor="rgb(var(--glow))" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="keypad-led">
          <stop offset="0%" stopColor="rgb(var(--success))" stopOpacity="1" />
          <stop offset="35%" stopColor="rgb(var(--success))" stopOpacity="0.85" />
          <stop offset="100%" stopColor="rgb(var(--success))" stopOpacity="0" />
        </radialGradient>
      </defs>
      {play && (
        <>
          {keypad.keys.map((key, index) => {
            const start = FIRST_KEY + index * KEY_GAP;
            return (
              <motion.circle
                animate={{ opacity: [0, 0, 1, 0, 0] }}
                cx={key.x}
                cy={key.y}
                fill="url(#keypad-key)"
                initial={{ opacity: 0 }}
                key={key.label}
                r={26}
                style={{ mixBlendMode: "screen" }}
                transition={loop([0, at(start), at(start + 0.1), at(start + 0.55), 1])}
              />
            );
          })}
          {keypad.keys.map((key, index) => (
            <motion.circle
              animate={holdUntilReset(FIRST_KEY + index * KEY_GAP)}
              cx={keypad.screen.x + keypad.screen.width * (0.32 + index * 0.12)}
              cy={dotY}
              fill="rgb(var(--glow))"
              initial={{ opacity: 0 }}
              key={`dot-${key.label}`}
              r={4.5}
            />
          ))}
          <motion.circle
            animate={holdUntilReset(DISARMED)}
            cx={keypad.led.x}
            cy={keypad.led.y}
            fill="url(#keypad-led)"
            initial={{ opacity: 0 }}
            r={13}
          />
        </>
      )}
    </svg>
  );
}
