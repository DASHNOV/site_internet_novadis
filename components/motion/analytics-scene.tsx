"use client";

import { useRef, useState } from "react";
import { motion, transform, useMotionValueEvent, useTransform } from "framer-motion";
import { BellRing, ScanSearch, ShieldAlert } from "lucide-react";
import { EventToast, FilmScene, HudPanel, LockBox, Shockwave, StaticFilmScene, useFrameSequence } from "@/components/motion/film-scene";
import { analyticsScene, type Box, type Detection } from "@/data/analytics-scene";
import { cn } from "@/lib/utils";
import { useLiteMode } from "@/lib/use-lite-mode";

const PLAY: [number, number] = [0.02, 0.94];
// A still image played through the film machinery: one frame, the scroll drives the overlays.
const STILL = { frameCount: 1, framePath: () => analyticsScene.image };
// In fraction of the play range: the scan sweeps the scene, the rule applies, then the alert.
const SCAN_END = 0.28;
const RULE_AT = 0.36;
const ALERT_AT = 0.68;
// The scan only sweeps the band of the frame where the objects stand.
const SCAN_BAND: [number, number] = [0.42, 0.78];

const { detections, kinds, verdicts, zone, counter, hud, event } = analyticsScene;

function union(boxes: Box[]): Box {
  return [
    Math.min(...boxes.map((b) => b[0])),
    Math.min(...boxes.map((b) => b[1])),
    Math.max(...boxes.map((b) => b[2])),
    Math.max(...boxes.map((b) => b[3])),
  ];
}

const intruders = detections.filter((d) => d.group === "intruders");
const target = union(intruders.map((d) => d.box));
const guards = union(detections.filter((d) => d.group === "guards").map((d) => d.box));

function stepAt(progress: number) {
  if (progress < RULE_AT) return 0;
  return progress < ALERT_AT ? 1 : 2;
}

function scanAt(progress: number) {
  return transform(progress, [0, SCAN_END], SCAN_BAND);
}

const seenAt = (box: Box, scan: number) => scan >= (box[1] + box[3]) / 2;

function placement([x0, y0, x1, y1]: Box) {
  return { left: `${x0 * 100}%`, top: `${y0 * 100}%`, width: `${(x1 - x0) * 100}%`, height: `${(y1 - y0) * 100}%` };
}

function Tag({ children, tone, end }: { children: string; tone: "glow" | "danger" | "muted"; end?: boolean }) {
  return (
    <p
      className={cn(
        "absolute bottom-full mb-1 whitespace-nowrap",
        end ? "right-0" : "left-0",
        " rounded-sm px-1.5 py-px font-mono text-[10px] uppercase tracking-[0.12em] backdrop-blur transition-colors duration-300 sm:text-[11px]",
        tone === "glow" && "bg-night/80 text-glow",
        tone === "danger" && "bg-danger text-white",
        tone === "muted" && "bg-night/80 text-white/80",
      )}
    >
      {children}
    </p>
  );
}

function DetectionBox({ detection, seen, step }: { detection: Detection; seen: boolean; step: number }) {
  const kept = detection.group === "intruders";
  const ruled = step >= 1;
  const tone = !ruled ? "glow" : kept ? "danger" : "muted";
  // The guards share one tag over their group, their boxes are too close for one each.
  const tag = detection.group === "guards" ? null : ruled ? verdicts[detection.group] : `${kinds[detection.kind]} ${Math.round(detection.confidence * 100)} %`;

  return (
    <div
      className={cn(
        "pointer-events-none absolute rounded-[2px] border transition-[opacity,scale,border-color,background-color] duration-500",
        seen && step < 2 ? "scale-100" : "scale-125",
        !seen || step === 2 ? "opacity-0" : tone === "muted" ? "opacity-80" : "opacity-100",
        tone === "glow" && "border-glow bg-glow/10",
        tone === "danger" && "border-danger bg-danger/15",
        tone === "muted" && "border-dashed border-white/50 bg-transparent",
      )}
      style={placement(detection.box)}
    >
      {tag && (
        <Tag end={detection.tagEnd} tone={tone}>
          {tag}
        </Tag>
      )}
    </div>
  );
}

function RuleZone({ visible }: { visible: boolean }) {
  const points = zone.points.map(([x, y]) => `${x * 100},${y * 100}`).join(" ");
  const [right, bottom] = zone.points[1];
  return (
    <div className={cn("pointer-events-none absolute inset-0 transition-opacity duration-700", visible ? "opacity-100" : "opacity-0")}>
      <svg aria-hidden className="absolute inset-0 h-full w-full" preserveAspectRatio="none" viewBox="0 0 100 100">
        <polygon
          fill="rgb(var(--danger) / 0.1)"
          points={points}
          stroke="rgb(var(--danger) / 0.7)"
          strokeDasharray="6 5"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <p
        className="absolute mt-2 -translate-x-full whitespace-nowrap rounded-sm border border-danger/60 bg-night/85 px-1.5 py-px font-mono text-[10px] uppercase tracking-[0.12em] text-white backdrop-blur sm:text-[11px]"
        style={{ left: `${right * 100}%`, top: `${bottom * 100}%` }}
      >
        {zone.label}
      </p>
    </div>
  );
}

function GuardsGroup({ seen, step }: { seen: boolean; step: number }) {
  const ruled = step >= 1;
  const [x0, y0, x1, y1] = guards;
  const pad = 0.008;
  return (
    <div
      className={cn(
        "pointer-events-none absolute rounded-[3px] border border-dashed transition-[opacity,border-color] duration-500",
        ruled ? "border-white/45" : "border-transparent",
        seen && step < 2 ? "opacity-100" : "opacity-0",
      )}
      style={placement([x0 - pad, y0 - pad, x1 + pad, y1 + pad])}
    >
      <Tag tone={ruled ? "muted" : "glow"}>{ruled ? verdicts.guards : analyticsScene.guardsTag}</Tag>
    </div>
  );
}

function AlertHud({ visible }: { visible: boolean }) {
  const [x0, y0, x1, y1] = target;
  const pad = 0.012;
  return (
    <LockBox box={[x0 - pad, y0 - pad * 2, x1 + pad, y1 + pad]} tone="danger" visible={visible}>
      {visible && <Shockwave tone="danger" />}
      <HudPanel side="right" tone="danger">
        <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-muted-strong">{hud.source}</p>
        <div className="mt-2 flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 flex-none text-danger" />
          <p className="text-sm font-semibold text-white">{hud.rule}</p>
        </div>
        <p className="mt-1 text-sm text-foreground">{hud.detail}</p>
        <p className="mt-2 font-mono text-[12px] uppercase tracking-[0.14em] text-danger">{hud.priority}</p>
      </HudPanel>
    </LockBox>
  );
}

function Counter({ visible, seen, ruled }: { visible: boolean; seen: number; ruled: boolean }) {
  return (
    <div
      aria-live="polite"
      className={cn(
        // On phones it would cover the title for most of the scene.
        "absolute right-6 top-28 w-72 rounded-xl border border-glow/30 max-sm:hidden bg-[rgb(var(--background-dark))]/85 px-5 py-4 backdrop-blur transition-all duration-500 lg:right-12",
        visible ? "translate-y-0 opacity-100" : "-translate-y-3 opacity-0",
      )}
    >
      <p className="flex items-center gap-2 font-mono text-[12px] uppercase tracking-[0.14em] text-muted-strong">
        <ScanSearch className="h-4 w-4 flex-none text-glow" />
        {hud.camera}
      </p>
      <dl className="mt-3 space-y-1.5 border-t border-white/10 pt-3">
        <div className="flex items-baseline justify-between">
          <dt className="text-sm text-foreground">{counter.detected}</dt>
          <dd className="font-mono text-lg font-semibold tabular-nums text-white">{seen}</dd>
        </div>
        <div className={cn("flex items-baseline justify-between transition-opacity duration-500", ruled ? "opacity-100" : "opacity-0")}>
          <dt className="text-sm text-foreground">{counter.kept}</dt>
          <dd className="font-mono text-lg font-semibold tabular-nums text-danger">{intruders.length}</dd>
        </div>
      </dl>
    </div>
  );
}

export function AnalyticsScene() {
  const lite = useLiteMode();
  const sectionRef = useRef<HTMLElement>(null);
  const sequence = useFrameSequence(sectionRef, STILL, PLAY, !lite);
  const [progress, setProgress] = useState(0);
  useMotionValueEvent(sequence.frameProgress, "change", setProgress);

  // Function forms: a plain range would be offloaded to a native scroll timeline that ignores clamping.
  const scanTop = useTransform(sequence.frameProgress, (v) => `${scanAt(v) * 100}%`);
  const scanOpacity = useTransform(sequence.frameProgress, (v) => transform(v, [0, 0.02, SCAN_END - 0.03, SCAN_END], [0, 1, 1, 0]));
  // The camera closes in on the alert, as the PTZ would.
  const scale = useTransform(sequence.frameProgress, (v) => transform(v, [ALERT_AT, 0.92], [1, 1.12]));

  if (lite) return <StaticFilmScene {...analyticsScene} />;

  const step = stepAt(progress);
  const scan = scanAt(progress);
  const seen = detections.map((d) => seenAt(d.box, scan));
  const guardsSeen = detections.every((d, i) => d.group !== "guards" || seen[i]);

  return (
    <FilmScene
      active={step}
      // Keeps the two people in view on portrait screens.
      anchor={0.6}
      filmStyle={{ scale, transformOrigin: `${((target[0] + target[2]) / 2) * 100}% ${((target[1] + target[3]) / 2) * 100}%` }}
      hint={analyticsScene.scrollHint}
      overlay={
        <>
          <Counter ruled={step >= 1} seen={seen.filter(Boolean).length} visible={progress > 0.01 && step < 2} />
          <EventToast icon={BellRing} tone="danger" visible={step === 2} {...event} />
        </>
      }
      sectionRef={sectionRef}
      sequence={{ ...sequence, poster: analyticsScene.image }}
      stage={
        <>
          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 h-24 -translate-y-full border-b border-glow/80 bg-gradient-to-b from-transparent to-glow/15"
            style={{ top: scanTop, opacity: scanOpacity }}
          />
          <RuleZone visible={step === 1} />
          <GuardsGroup seen={guardsSeen} step={step} />
          {detections.map((detection, index) => (
            <DetectionBox detection={detection} key={index} seen={seen[index]} step={step} />
          ))}
          <AlertHud visible={step === 2} />
        </>
      }
      text={analyticsScene}
    />
  );
}
