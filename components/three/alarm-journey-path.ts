import { MathUtils, PerspectiveCamera, Vector3 } from "three";
import { ease, lens, rack, ramp, screen, shots } from "./alarm-journey-timeline";

const { lerp, degToRad } = MathUtils;
export const SCALE = 2.8;
export const OPTIC_RADIUS = 0.0125 * SCALE;
export const PLATE = 0.226;
export const MOUNT = new Vector3(-0.995, 2.55, 0.05);
export const GLASS = MOUNT.clone().add(new Vector3(PLATE + 0.1329, 0.066, 0).multiplyScalar(SCALE));
export const SLOT = new Vector3(0, 0.03 + 1.09277, -0.45 + 0.515);
export const PANEL = new Vector3(0, 1.24, -0.0045);
export const PANEL_WIDTH = 1.194;
export const PANEL_HEIGHT = 0.664;
export const EXIT_FOV = 46;

export function fillDistance(aspect: number) {
  return Math.min(PANEL_HEIGHT, PANEL_WIDTH / aspect) / (2 * Math.tan(degToRad(EXIT_FOV / 2)));
}

export function layout(aspect: number, width: number) {
  const stack = 1 - ease(aspect, 0.53, 1.24);
  const side = width >= 1024 && aspect > 1;
  const field = new Vector3(lerp(-6.5, -1.05, stack), 0, 5.3 * stack);
  const core = new Vector3(0, 0, -0.9);
  const operators = new Vector3(lerp(6, 0.6, stack), 0, lerp(-1, -7, stack));
  return { field, core, operators, stack, side, aspect };
}

type Layout = ReturnType<typeof layout>;

function pose(origin: Vector3, focus: Vector3, yaw: number, pitch: number, distance: number) {
  const target = focus.clone().add(origin);
  const eye = new Vector3().setFromSphericalCoords(distance, degToRad(90 - pitch), degToRad(yaw)).add(target);
  return { target, eye };
}

function framing(aspect: number, fov: number, width: number, height: number) {
  return Math.max(height, width / aspect) / (2 * Math.tan(degToRad(fov / 2)));
}

export function makePath({ field, core, operators, side, stack, aspect }: Layout) {
  const wide = pose(core, new Vector3(0, 1.18, 1), -5, lerp(21, 54, stack),
    framing(aspect, 36, lerp(21, 8.6, stack), lerp(10, 23, stack)));
  const watch = pose(field, new Vector3(0.7, 1.6, 0), 34, 13,
    framing(aspect, 36, side ? 10.1 : 5.85, side ? 5.45 : 8.5));
  const process = pose(core, new Vector3(0, 1.3, 0), 24, 10,
    framing(aspect, 36, side ? 5.75 : 3.32, side ? 3.56 : 5.65));
  const room = pose(operators, PANEL, -6, 12,
    framing(aspect, 39, side ? 6.45 : 4.12, side ? 3.65 : 6.4));
  const closeUp = pose(operators, PANEL, -2, 11.5,
    framing(aspect, 39, side ? 5.32 : 3.86, side ? 3.18 : 5.85));
  const glass = GLASS.clone().add(field);
  const slot = SLOT.clone().add(core);
  const panel = PANEL.clone().add(operators);
  const behindLens = glass.clone().add(new Vector3(-1.5, 0, 0));
  const behindRack = slot.clone().add(new Vector3(0, 0, -1.5));
  const axis = new Vector3();
  const target = new Vector3();
  const x = side ? 0.65 : 0.5;
  const y = side ? 0.53 : 0.348;
  const centerY = 0.54;
  const fill = fillDistance(aspect);
  const pullRatio = (room.eye.z - panel.z) / fill;

  function dive(camera: PerspectiveCamera, shot: typeof watch, point: Vector3, first: boolean, p: number) {
    const cue = first ? lens : rack;
    const t = ramp(p, cue.start, cue.align);
    const lock = ease(t, 0, 0.79);
    const close = ramp(p, cue.align, cue.plane);
    axis.subVectors(shot.eye, point);
    const radius = axis.length();
    const yaw = lerp(Math.atan2(axis.x, axis.z), first ? Math.PI / 2 : 0, lock);
    const pitch = Math.acos(axis.y / radius);
    const macro = first ? 0.24 : 0.36;
    // Logarithmic dolly keeps the tiny optical stack on screen for a readable stretch.
    const distance = radius * Math.pow(macro / radius, t * t * (2 - t)) *
      Math.pow(1 - close, first ? 2.35 : 1.75);
    camera.position.setFromSphericalCoords(distance, lerp(pitch, Math.PI / 2, lock), yaw).add(point);
    target.lerpVectors(shot.target, point, ease(t, 0, 0.61));
    if (t === 1) target.set(first ? -1 : 0, 0, first ? 0 : -1).add(point);
    return lock;
  }

  return (camera: PerspectiveCamera, p: number) => {
    let cx = x;
    let cy = y;
    let fov = 36;
    if (p < lens.start) {
      const t = ease(p, shots.overview[2], shots.field[1]);
      camera.position.lerpVectors(wide.eye, watch.eye, t);
      target.lerpVectors(wide.target, watch.target, t);
      cx = lerp(0.5, x, t);
      cy = lerp(side ? 0.445 : 0.428, y, t);
    } else if (p < lens.plane || (p >= rack.start && p < rack.plane)) {
      const first = p < lens.plane;
      const cue = first ? lens : rack;
      const lock = dive(camera, first ? watch : process, first ? glass : slot, first, p);
      cx = lerp(x, 0.5, lock);
      cy = lerp(y, centerY, lock);
      fov = 36 - 6 * lock + 42 * ease(p, cue.open, cue.plane);
    } else if (p < rack.start) {
      const arrival = ease(p, lens.reveal, shots.core[1]);
      camera.position.copy(process.eye);
      camera.position.z += 2.5 * (1 - arrival);
      // Keep the entry tangent through the glass even while the fibre covers the frame.
      if (p < lens.reveal) {
        const t = ramp(p, lens.plane, lens.reveal);
        camera.position.multiplyScalar(t * t)
          .addScaledVector(behindLens, 2 * t * (1 - t))
          .addScaledVector(glass, (1 - t) * (1 - t));
      }
      target.copy(process.target);
      cx = lerp(0.5, x, arrival);
      cy = lerp(centerY, y, arrival);
      fov = lerp(72, 36, arrival);
    } else {
      const travel = ease(p, rack.plane, rack.reveal);
      const cross = (p - screen.plane) / (screen.pull - screen.plane);
      const pull = ramp(p, screen.pull, screen.stop);
      const t = (Math.pow(pullRatio, pull * (1 + pull - pull * pull)) - 1) / (pullRatio - 1);
      camera.position.copy(panel);
      camera.position.z += fill * Math.min(cross, 1);
      if (p < rack.reveal) {
        const u = ramp(p, rack.plane, rack.reveal);
        camera.position.multiplyScalar(u * u)
          .addScaledVector(behindRack, 2 * u * (1 - u))
          .addScaledVector(slot, (1 - u) * (1 - u));
      }
      const push = ease(p, screen.stop, 1);
      camera.position.lerp(room.eye, t).lerp(closeUp.eye, push);
      target.copy(panel);
      if (p < screen.pull) target.z -= 2;
      cx = lerp(0.5, side ? 0.635 - 0.012 * push : 0.5, ease(t, 0, 1));
      cy = lerp(0.5, side ? 0.55 + 0.013 * push : 0.343, ease(t, 0, 1));
      fov = lerp(lerp(72, EXIT_FOV, travel), 39, t);
    }
    camera.lookAt(target);
    const macro = p < lens.plane ? ease(p, lens.start, lens.align) :
      p < rack.plane ? ease(p, rack.start, rack.align) : 0;
    camera.near = lerp(0.08, 0.001, macro);
    camera.fov = fov;
    camera.setViewOffset(aspect, 1, (0.5 - cx) * aspect, 0.5 - cy, aspect, 1);
  };
}
