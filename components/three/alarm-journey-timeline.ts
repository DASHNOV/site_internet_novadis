export const shots = {
  overview: [0, 0, 0.056, 0.094],
  field: [0.132, 0.158, 0.274, 0.3],
  core: [0.508, 0.536, 0.656, 0.682],
  operators: [0.85, 0.878, 1, 1],
} as const;

export const captions = [shots.overview, shots.field, shots.core, shots.operators];
export const lens = {
  start: shots.field[3], align: 0.362, open: 0.378, inside: 0.397,
  plane: 0.404, reveal: 0.474, end: shots.core[0],
};
export const rack = {
  start: shots.core[3], align: 0.723, open: 0.729, inside: 0.747,
  plane: 0.752, reveal: 0.797, end: 0.823,
};
export const screen = { plane: 0.808, pull: 0.828, stop: shots.operators[1] };

export function ramp(p: number, from: number, to: number) {
  return Math.max(0, Math.min(1, (p - from) / (to - from)));
}

export function ease(p: number, from: number, to: number) {
  const x = ramp(p, from, to);
  return x * x * (3 - 2 * x);
}

export function opacityAt(index: number, p: number) {
  const [start, inAt, outAt, end] = captions[index];
  return p < inAt ? ease(p, start, inAt) : p > outAt ? 1 - ease(p, outAt, end) : 1;
}

export function stepAt(p: number) {
  if (p < shots.field[0]) return 0;
  if (p < shots.core[0]) return 1;
  if (p < shots.operators[0]) return 2;
  return 3;
}

// The camera feed is scrubbed by the scroll while the field shot holds, up to the moment kept as the alarm clip.
export const feedWindow = { start: shots.field[1] - 0.012, end: shots.field[2] };

export type FeedTiming = { crossAt: number; hold: number };

export function feedTime(p: number, { hold }: FeedTiming) {
  return hold * ramp(p, feedWindow.start, feedWindow.end);
}

// The feed turns into bits as it enters the camera and stays digital through the fibre and the rack, up to the operators' screen.
export function binaryAt(p: number) {
  return ease(p, lens.start + 0.006, lens.start + 0.042) * (1 - ease(p, rack.reveal - 0.024, rack.reveal + 0.002));
}

// Scroll position at which the intruder crosses the gate in the feed: the detection fires there.
export function crossingAt({ crossAt, hold }: FeedTiming) {
  return feedWindow.start + (crossAt / hold) * (feedWindow.end - feedWindow.start);
}
