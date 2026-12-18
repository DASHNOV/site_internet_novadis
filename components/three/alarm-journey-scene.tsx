"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Html, PerformanceMonitor, useGLTF, useTexture } from "@react-three/drei";
import type { MotionValue } from "framer-motion";
import * as THREE from "three";
import { Fibre, Optic } from "./alarm-journey-fibre";
import { Ground, Processing } from "./alarm-journey-lighting";
import { GLASS, MOUNT, OPTIC_RADIUS, PANEL, PANEL_HEIGHT, PANEL_WIDTH, PLATE, SCALE, SLOT, fillDistance, layout, makePath } from "./alarm-journey-path";
import { crossingAt, ease, feedWindow, lens, opacityAt, rack, screen, shots, type FeedTiming } from "./alarm-journey-timeline";
import { FEED_WIDTH, FeedCard, type FeedFrames, type FeedProps, type FeedView } from "./alarm-journey-feed";

const CAMERA_PATH = "/novadis/models/axis-p1465-le.glb";
const SETS_PATH = "/novadis/models/alarm-journey-sets.glb";
const RACK_PATH = "/novadis/models/server-rack.glb";
const ROOM_PATH = "/novadis/models/control-room.glb";
const PRIMARY = new THREE.Color("#36a4d9");
const ALERT = new THREE.Color("#ef4444");
const BACKGROUND = "#0b1220";
const ALARM_SCREEN_SIZE: [number, number] = [PANEL_WIDTH, PANEL_HEIGHT];
const FEEDS: Record<number, [number, number, number]> = {
  0: [0.3, 0.3, 0.27],
  2: [0.72, 0.45, 0.27],
};
const DETECTION_BOX = [0.24, 0.42, 0.66, 0.86];

export type HotspotLabel = { label: string; sublabel?: string };

type JourneyProps = {
  progress: MotionValue<number>;
  hotspots: [HotspotLabel, HotspotLabel, HotspotLabel];
  feed: string;
  gateFeed: string;
  frames: FeedFrames;
  timing: FeedTiming;
  detection: string;
  active: boolean;
  onReady: () => void;
  onTooSlow: () => void;
};

// The feed card pinned to the left of a piece of equipment; it shrinks into it when the camera dives in.
function PinnedFeed({ anchor, show, dive, ...feed }: FeedProps & {
  anchor: THREE.Vector3; show: [number, number]; dive: [number, number];
}) {
  const element = useRef<HTMLDivElement>(null);
  const [showFrom, showTo] = show;
  const [diveFrom, diveTo] = dive;
  const view = useCallback<FeedView>((p) => ({
    opacity: ease(p, showFrom, showTo) * (1 - ease(p, diveFrom + (diveTo - diveFrom) * 0.6, diveTo)),
    scale: 1 - 0.88 * ease(p, diveFrom, diveTo),
  }), [showFrom, showTo, diveFrom, diveTo]);
  useFrame(() => {
    if (!element.current) return;
    const p = feed.progress.get();
    const into = ease(p, diveFrom, diveTo);
    const { opacity, scale } = view(p);
    const style = element.current.style;
    style.opacity = String(opacity);
    style.visibility = opacity > 0 ? "visible" : "hidden";
    const gap = 20 * (1 - into);
    style.transform = `translate(calc(${-100 + 50 * into}% - ${gap}px), -50%) scale(${scale})`;
  });
  return (
    <Html position={anchor} style={{ pointerEvents: "none" }} zIndexRange={[9, 0]}>
      <div ref={element} style={{ width: FEED_WIDTH, opacity: 0, visibility: "hidden" }}>
        <FeedCard {...feed} view={view} />
      </div>
    </Html>
  );
}

function useModel(source: THREE.Object3D) {
  const instance = useMemo(() => {
    const object = source.clone(true);
    const materials = new Map<string, THREE.MeshStandardMaterial>();
    function local(material: THREE.MeshStandardMaterial) {
      let copy = materials.get(material.name);
      if (!copy) {
        copy = material.clone();
        materials.set(material.name, copy);
      }
      return copy;
    }
    object.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      node.material = Array.isArray(node.material) ? node.material.map(local) : local(node.material);
    });
    return { object, materials };
  }, [source]);
  useEffect(() => () => instance.materials.forEach((material) => material.dispose()), [instance]);
  return instance;
}

function illuminate(material: THREE.MeshStandardMaterial, strength: number) {
  material.emissiveIntensity = strength;
}

function useSet(name: string, step: number, progress: MotionValue<number>) {
  const { nodes } = useGLTF(SETS_PATH);
  const { object, materials } = useModel(nodes[name]);
  const glow = materials.get("Edge_Glow");
  useFrame(() => {
    if (!glow) return;
    glow.emissive.copy(PRIMARY);
    illuminate(glow, 0.85 + opacityAt(step, progress.get()) * 1.3);
  });
  return object;
}

function Field({ progress, timing }: Pick<JourneyProps, "progress" | "timing">) {
  const set = useSet("Field", 1, progress);
  const camera = useModel(useGLTF(CAMERA_PATH).scene);
  const cone = useRef<THREE.MeshBasicMaterial>(null);
  const spot = useRef<THREE.MeshBasicMaterial>(null);
  const beam = useMemo(() => {
    const aim = set.getObjectByName("Camera_Target")!.position;
    const axis = GLASS.clone().sub(aim);
    return {
      aim, length: axis.length(),
      midpoint: GLASS.clone().lerp(aim, 0.5),
      rotation: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()),
    };
  }, [set]);

  useFrame(() => {
    const p = progress.get();
    if (!cone.current || !spot.current) return;
    // The gate stays shut: the zone turns red when the intruder climbs over it in the feed.
    const crossing = crossingAt(timing);
    const detected = ease(p, crossing - 0.004, crossing + 0.012);
    const strength = 1 - ease(p, lens.start, lens.align);
    cone.current.color.lerpColors(PRIMARY, ALERT, detected);
    cone.current.opacity = strength * (0.14 + 0.09 * detected);
    spot.current.color.copy(cone.current.color);
    spot.current.opacity = strength * (0.22 + 0.14 * detected);
  });

  return (
    <>
      <primitive object={set} />
      <group position={MOUNT} rotation-y={Math.PI / 2}>
        <primitive object={camera.object} position-z={PLATE * SCALE} scale={SCALE} />
      </group>
      <group position={GLASS}>
        <Optic progress={progress} radius={OPTIC_RADIUS} />
      </group>
      <mesh position={beam.midpoint} quaternion={beam.rotation}>
        <coneGeometry args={[beam.length * 0.255, beam.length, 48, 1, true]} />
        <meshBasicMaterial ref={cone} transparent toneMapped={false} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh position={[beam.aim.x - 0.48, 0.032, beam.aim.z]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.87, 48]} />
        <meshBasicMaterial ref={spot} transparent toneMapped={false} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
    </>
  );
}

function Rack({ position, index, progress }: { position: THREE.Vector3; index: number; progress: MotionValue<number> }) {
  const { object, materials } = useModel(useGLTF(RACK_PATH).scene);
  const leds = materials.get("LED")!;
  const status = materials.get("LED_Status")!;
  const glass = materials.get("Rack_Glass")!;
  useEffect(() => { glass.setValues({ opacity: 0.13 }); }, [glass]);
  useFrame(({ clock }) => {
    const p = progress.get();
    const wave = ease(p, lens.reveal, rack.start) * 4 - index;
    const power = Math.max(0, 1 - Math.abs(wave - 1));
    illuminate(leds, 2 + 5 * power + 0.42 * Math.sin(clock.elapsedTime * 2 + index));
    status.emissive.lerpColors(PRIMARY, ALERT, index === 1 ? ease(wave, 0.7, 1.5) : 0);
    illuminate(status, 2 + 3 * power);
  });
  return <primitive object={object} position={position} />;
}

function Core({ progress }: Pick<JourneyProps, "progress">) {
  const set = useSet("Core", 2, progress);
  return (
    <>
      <primitive object={set} />
      {[0, 1, 2].map((index) => (
        <Rack key={index} index={index} position={set.getObjectByName(`Rack_Slot_${index}`)!.position} progress={progress} />
      ))}
      <Processing progress={progress} />
    </>
  );
}

function useFeedTextures(src: string) {
  const image = useTexture(src);
  return useMemo(() => {
    const textures = new Map<number, THREE.Texture>();
    Object.entries(FEEDS).forEach(([screen, [left, top, width]]) => {
      const texture = image.clone();
      // glTF UVs run top-down: keep the image unflipped so the crop offsets read as on the picture.
      texture.flipY = false;
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.repeat.set(width, width);
      texture.offset.set(left, top);
      texture.needsUpdate = true;
      textures.set(Number(screen), texture);
    });
    return textures;
  }, [image]);
}

function useDetectionOverlay(label: string) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = Math.round((1024 * ALARM_SCREEN_SIZE[1]) / ALARM_SCREEN_SIZE[0]);
    const ctx = canvas.getContext("2d")!;
    const [l, t, r, b] = DETECTION_BOX;
    const x0 = l * canvas.width;
    const y0 = t * canvas.height;
    const x1 = r * canvas.width;
    const y1 = b * canvas.height;
    const arm = 47;
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 10;
    ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    ctx.lineWidth = 19;
    ctx.beginPath();
    for (const [cx, cy, dx, dy] of [
      [x0, y0, 1, 1],
      [x1, y0, -1, 1],
      [x0, y1, 1, -1],
      [x1, y1, -1, -1],
    ]) {
      ctx.moveTo(cx + dx * arm, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * arm);
    }
    ctx.stroke();
    ctx.font = "700 50px ui-monospace, SFMono-Regular, Menlo, monospace";
    const text = label.toUpperCase();
    const width = Math.min(canvas.width - x0 - 20, ctx.measureText(text).width + 40);
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(x0, y0 - 78, width, 78);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(text, x0 + 20, y0 - 21, width - 40);
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    return result;
  }, [label]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

function followHold(video: HTMLVideoElement, progress: MotionValue<number>, active: boolean, hold: number) {
  let holding: boolean | undefined;
  function sync() {
    if (video.readyState < 1) return;
    const next = progress.get() >= screen.stop;
    if (next === holding) return;
    holding = next;
    if (!next) {
      video.pause();
      // An explicit seek presents the kept frame, also on inline iOS video.
      video.currentTime = hold;
    } else if (active && !video.ended) {
      void video.play().catch(() => {});
    }
  }
  const unsubscribe = progress.on("change", sync);
  video.addEventListener("loadedmetadata", sync);
  sync();
  return () => {
    video.removeEventListener("loadedmetadata", sync);
    unsubscribe();
    video.pause();
  };
}

function useFilm(src: string, progress: MotionValue<number>, active: boolean, hold: number) {
  const ref = useRef<THREE.MeshBasicMaterial>(null);
  useEffect(() => {
    const material = ref.current;
    if (!material) return;
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.defaultMuted = true;
    const texture = new THREE.VideoTexture(video);
    texture.colorSpace = THREE.SRGBColorSpace;
    material.map = texture;
    material.needsUpdate = true;
    const present = () => { texture.needsUpdate = true; };
    video.addEventListener("seeked", present);
    video.src = src;
    return () => {
      video.pause();
      video.removeEventListener("seeked", present);
      material.map = null;
      texture.dispose();
      video.removeAttribute("src");
      video.load();
    };
  }, [src]);

  useEffect(() => {
    const video = ref.current?.map?.image as HTMLVideoElement | undefined;
    if (!video) return;
    return followHold(video, progress, active, hold);
  }, [src, active, progress, hold]);
  return ref;
}

function prepareWall(screens: THREE.MeshStandardMaterial[], feeds: Map<number, THREE.Texture>) {
  screens[4].visible = false;
  feeds.forEach((texture, i) => {
    screens[i].emissiveMap = texture;
    screens[i].needsUpdate = true;
  });
  for (const screen of screens) {
    screen.emissive.setScalar(1);
    screen.metalness = 0;
    screen.roughness = 0.75;
    screen.polygonOffset = true;
    screen.polygonOffsetUnits = -8;
  }
}

function ScreenSpill({ alarm }: { alarm: React.RefObject<THREE.MeshBasicMaterial | null> }) {
  const falloff = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    const pool = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    pool.addColorStop(0, "white");
    pool.addColorStop(0.52, "rgba(255,255,255,0.43)");
    pool.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(canvas);
  }, []);
  useEffect(() => () => falloff.dispose(), [falloff]);
  const light = { map: falloff, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending } as const;
  return (
    <>
      <mesh position={[0, 0.033, 1.24]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[5, 3.9]} />
        <meshBasicMaterial {...light} color={PRIMARY} opacity={0.33} />
      </mesh>
      <mesh position={[0, 0.764, 1.9]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[2.38, 0.79]} />
        <meshBasicMaterial {...light} color={PRIMARY} opacity={0.48} />
      </mesh>
      <mesh position={[0.08, 0.765, 1.94]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[0.95, 0.7]} />
        <meshBasicMaterial ref={alarm} {...light} color={ALERT} opacity={0} />
      </mesh>
    </>
  );
}

function Operators({ progress, active, feed, gateFeed, timing, detection, spill }: JourneyProps & { spill: React.RefObject<THREE.PointLight | null> }) {
  const set = useSet("Operators", 3, progress);
  const { object, materials } = useModel(useGLTF(ROOM_PATH).scene);
  const feeds = useFeedTextures(feed);
  const display = useFilm(gateFeed, progress, active, timing.hold);
  const overlay = useDetectionOverlay(detection);
  const room = useRef<THREE.Group>(null);
  const film = useRef<THREE.Mesh>(null);
  const frame = useRef<THREE.Mesh>(null);
  const pool = useRef<THREE.MeshBasicMaterial>(null);
  const frameMaterial = useRef<THREE.MeshBasicMaterial>(null);
  const screens = useMemo(() => Array.from({ length: 6 }, (_, i) => materials.get(`Screen_${i}`)!),
    [materials]);

  useEffect(() => {
    prepareWall(screens, feeds);
    return () => feeds.forEach((texture) => texture.dispose());
  }, [feeds, screens]);

  useFrame(({ clock, size }) => {
    if (!room.current || !film.current || !frame.current || !frameMaterial.current) return;
    const p = progress.get();
    const virtual = p >= rack.reveal && p < screen.pull;
    room.current.visible = !virtual;
    // A window on the virtual side keeps the full camera feed visible through the plane crossing.
    const distance = fillDistance(size.width / size.height);
    film.current.position.z = virtual
      ? PANEL.z + distance * ((p - screen.plane) / (screen.pull - screen.plane) - 1)
      : PANEL.z;
    const video = display.current?.map?.image as HTMLVideoElement | undefined;
    if (!video || !Number.isFinite(video.duration)) return;
    // The film resumes where the feed was kept: the intruder is already over the gate, so the alarm frame settles at once.
    const lock = p >= screen.stop ? ease(video.currentTime, timing.hold, timing.hold + 0.45) : 0;
    if (spill.current) spill.current.intensity = 2.8 * lock;
    if (pool.current) pool.current.opacity = 0.32 * lock;
    frame.current.visible = lock > 0;
    frame.current.scale.setScalar(1 + 0.035 * (1 - lock));
    frameMaterial.current.opacity = lock;
    for (let i = 0; i < screens.length; i++) {
      illuminate(screens[i], 2.15 + 0.16 * Math.sin(clock.elapsedTime * 0.8 + i * 1.7));
    }
  });

  return (
    <>
      <group ref={room}>
        <primitive object={set} />
        <primitive object={object} />
        <mesh position={[0, PANEL.y, PANEL.z + 0.003]} ref={frame} visible={false}>
          <planeGeometry args={ALARM_SCREEN_SIZE} />
          <meshBasicMaterial ref={frameMaterial} map={overlay} toneMapped={false} transparent depthWrite={false} />
        </mesh>
        <ScreenSpill alarm={pool} />
      </group>
      <mesh position={PANEL} ref={film}>
        <planeGeometry args={ALARM_SCREEN_SIZE} />
        <meshBasicMaterial ref={display} color={[1.22, 1.22, 1.22]} toneMapped={false} />
      </mesh>
    </>
  );
}

function Hotspot({ label, sublabel, position, index, progress, above }: HotspotLabel & {
  position: [number, number, number]; index: number; progress: MotionValue<number>; above?: boolean;
}) {
  const element = useRef<HTMLDivElement>(null);
  useFrame(() => {
    if (!element.current) return;
    const opacity = opacityAt(index, progress.get());
    const style = element.current.style;
    if (Number(style.opacity) !== opacity) style.opacity = String(opacity);
  });
  return (
    <Html position={position} style={{ pointerEvents: "none" }} zIndexRange={[10, 0]}>
      <div ref={element} className={above
        ? "flex -translate-x-1/2 -translate-y-[calc(100%-12px)] flex-col-reverse items-center gap-1 opacity-0"
        : index === 3
        ? "flex -translate-x-[calc(100%-12px)] -translate-y-1/2 flex-row-reverse items-center gap-2 opacity-0"
        : "flex -translate-x-3 -translate-y-1/2 items-center gap-2 opacity-0"}>
        <span className="grid size-6 shrink-0 place-items-center rounded-full border border-white/80 shadow-[0_0_20px_#36a4d980]">
          <span className="size-1.5 rounded-full bg-white" />
        </span>
        <span className={above ? "hidden h-3 w-px bg-white/60 sm:block" : "hidden h-px w-6 bg-white/60 sm:block"} />
        <span className="hidden w-[min(17vw,220px)] border-l border-primary bg-[#0b1220]/85 px-3 py-2 font-mono text-[11px] uppercase leading-5 tracking-[0.14em] text-white sm:block">
          {label}
          {sublabel && <span className="mt-1 block text-[10px] text-white/65">{sublabel}</span>}
        </span>
      </div>
    </Html>
  );
}

function Stage(props: JourneyProps & { light: boolean }) {
  const { progress, hotspots } = props;
  const { width, height } = useThree((state) => state.size);
  const positions = useMemo(() => layout(width / height, width), [width, height]);
  const path = useMemo(() => makePath(positions), [positions]);
  const field = useRef<THREE.Group>(null);
  const core = useRef<THREE.Group>(null);
  const operators = useRef<THREE.Group>(null);
  const ground = useRef<THREE.Group>(null);
  const spill = useRef<THREE.PointLight>(null);
  const feed = { frames: props.frames, timing: props.timing, detection: props.detection, progress };

  useFrame(({ camera }) => {
    const p = progress.get();
    path(camera as THREE.PerspectiveCamera, p);
    const overview = p < lens.inside;
    const racks = p > lens.reveal && p < rack.inside;
    const wall = p > rack.reveal;
    if (ground.current) ground.current.visible = overview || racks || p >= screen.pull;
    if (field.current) field.current.visible = overview;
    if (core.current) core.current.visible = overview || racks;
    if (operators.current) operators.current.visible = overview || wall;
  }, -1);

  return (
    <>
      <group ref={ground}>
        <Ground {...positions} progress={progress} />
      </group>
      {/* Outside the toggled groups: a change in light count recompiles every material mid-scroll. */}
      <group position={positions.field}>
        <pointLight color="#ffcc94" distance={5} intensity={6} position={[1.8, 3.28, -1.6]} />
      </group>
      <group position={positions.core}>
        <pointLight color={PRIMARY} distance={5} intensity={7} position={[0, 2.38, 1.1]} />
      </group>
      <group position={positions.operators}>
        <pointLight color={PRIMARY} distance={4} intensity={7.5} position={[-0.4, 1.65, 1.04]} />
        <pointLight color={ALERT} distance={2.25} intensity={0} position={[0.26, 1.25, 1.39]} ref={spill} />
      </group>
      <group position={positions.field} ref={field}>
        <Field progress={progress} timing={props.timing} />
        <Hotspot {...hotspots[0]} position={[0.06, 2.74, 0.05]} index={1} progress={progress} />
        <PinnedFeed {...feed} anchor={GLASS} show={[feedWindow.start - 0.014, feedWindow.start + 0.006]} dive={[lens.start, lens.open]} />
      </group>
      <group position={positions.core} ref={core}>
        <Core progress={progress} />
        <PinnedFeed {...feed} anchor={SLOT} show={[lens.reveal, shots.core[1]]} dive={[rack.start, rack.open]} />
        <Hotspot {...hotspots[1]} position={[0.69, 1.35, 0.09]} index={2} progress={progress} />
      </group>
      <group position={positions.operators} ref={operators}>
        <Operators {...props} spill={spill} />
        <Hotspot {...hotspots[2]} above={!positions.side} position={positions.side ? [-1.85, 1.71, 0.03] : [-0.95, 2.26, 0.03]} index={3} progress={progress} />
      </group>
      <Fibre field={positions.field} progress={progress} light={props.light} />
    </>
  );
}

const mobile = "(pointer: coarse), (width < 768px)";
function listen(onChange: () => void) {
  const query = window.matchMedia(mobile);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

// A 60 Hz screen often settles at exactly 30 frames per second (one frame every other refresh): that is smooth enough,
// so the floor sits below it, at 24.
const MAX_FRAME_S = 1 / 24;
const WINDOW_S = 2;
const WARMUP_S = 3;

// Once the light version is on, a machine whose median frame stays over 1/24 s for two windows in a row gives up the scene.
// The median ignores the few long frames of loading and shader compilation; the warm-up skips them altogether.
function SpeedFloor({ onTooSlow }: { onTooSlow: () => void }) {
  const state = useRef({ since: 0, start: 0, last: 0, strikes: 0, done: false, deltas: [] as number[] });
  useFrame(() => {
    const s = state.current;
    const now = performance.now() / 1000;
    // A pause (scene off screen, hidden tab) is not slowness: the warm-up starts again.
    if (!s.last || now - s.last > 0.5) {
      s.since = s.last = now;
      s.start = 0;
      s.strikes = 0;
      s.deltas.length = 0;
      return;
    }
    const delta = now - s.last;
    s.last = now;
    if (s.done || now - s.since < WARMUP_S) return;
    if (!s.start) s.start = now;
    s.deltas.push(delta);
    if (now - s.start < WINDOW_S) return;
    const sorted = s.deltas.sort((a, b) => a - b);
    s.strikes = sorted[sorted.length >> 1] > MAX_FRAME_S ? s.strikes + 1 : 0;
    s.start = now;
    s.deltas.length = 0;
    if (s.strikes >= 2) {
      s.done = true;
      onTooSlow();
    }
  });
  return null;
}

export function AlarmJourneyScene(props: JourneyProps) {
  const [degraded, setDegraded] = useState(false);
  const phone = useSyncExternalStore(listen, () => window.matchMedia(mobile).matches, () => true);
  return (
    <Canvas
      onCreated={props.onReady}
      camera={{ fov: 36, near: 0.001, far: 100 }}
      dpr={degraded ? 1 : [1, phone ? 1.2 : 1.5]}
      frameloop={props.active ? "always" : "never"}
      gl={{ antialias: !phone, alpha: false }}
    >
      <PerformanceMonitor onDecline={() => setDegraded(true)} />
      {degraded && <SpeedFloor onTooSlow={props.onTooSlow} />}
      <color args={[BACKGROUND]} attach="background" />
      <fog args={[BACKGROUND, 16, 58]} attach="fog" />
      <hemisphereLight args={["#d8ebff", "#455879", 0.85]} />
      <directionalLight color="#e2efff" intensity={2.2} position={[4, 9, 6]} />
      <directionalLight color="#66c5ff" intensity={2.8} position={[-3, 5, -6]} />
      <Suspense fallback={null}>
        <Stage {...props} light={phone || degraded} />
        <Environment files="/novadis/hdri/potsdamer_platz_1k.hdr" environmentIntensity={0.68} />
      </Suspense>
    </Canvas>
  );
}

useGLTF.preload(CAMERA_PATH);
useGLTF.preload(SETS_PATH);
useGLTF.preload(RACK_PATH);
useGLTF.preload(ROOM_PATH);
