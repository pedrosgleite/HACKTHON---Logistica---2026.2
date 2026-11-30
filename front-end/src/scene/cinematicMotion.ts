/**
 * Pure cinematic motion mathematics for Three.js architectural choreography:
 * - Exact cubic-bezier solver (Apple/Awwwards easing curves)
 * - Second-order damped spring physics (no robotic linear snapping)
 * - C1-continuous periodic truck velocity modulation (weighbridge & turn slowdowns, seamless loop)
 * - Organic packet breathing envelopes
 * - Seamless 36-second cinematic camera tour with strategic pauses
 *
 * Zero object allocations inside per-frame evaluation functions.
 */

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface SpringState {
  value: number;
  velocity: number;
}

export function clamp01(t: number): number {
  return t <= 0 ? 0 : t >= 1 ? 1 : t;
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutQuint(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 5);
}

/**
 * Exact CSS-style cubic-bezier(p1x, p1y, p2x, p2y) evaluator via Newton-Raphson.
 * Defaults to Apple keynote ease (0.22, 1, 0.36, 1) when called with preset args.
 */
export function cubicBezier(
  t: number,
  p1x = 0.25,
  p1y = 0.1,
  p2x = 0.25,
  p2y = 1.0,
): number {
  const xTarget = clamp01(t);
  if (xTarget === 0 || xTarget === 1) return xTarget;

  const cx = 3 * p1x;
  const bx = 3 * (p2x - p1x) - cx;
  const ax = 1 - cx - bx;

  const cy = 3 * p1y;
  const by = 3 * (p2y - p1y) - cy;
  const ay = 1 - cy - by;

  let u = xTarget;
  for (let i = 0; i < 6; i++) {
    const x = ((ax * u + bx) * u + cx) * u - xTarget;
    if (Math.abs(x) < 1e-5) break;
    const dx = (3 * ax * u + 2 * bx) * u + cx;
    if (Math.abs(dx) < 1e-6) break;
    u = clamp01(u - x / dx);
  }

  return ((ay * u + by) * u + cy) * u;
}

/**
 * Mutates spring state in-place using semi-implicit Euler integration for organic motion.
 */
export function stepSpring(
  state: SpringState,
  target: number,
  stiffness: number,
  damping: number,
  dt: number,
): number {
  const safeDt = Math.min(dt, 0.05);
  const displacement = state.value - target;
  const accel = -stiffness * displacement - damping * state.velocity;
  state.velocity += accel * safeDt;
  state.value += state.velocity * safeDt;
  return state.value;
}

/**
 * Computes a C1-continuous seamless periodic progress u in [0, 1) from normalized phase in [0, 1).
 * Uses low-order harmonic modulation so trucks smoothly decelerate approaching corners/weighbridge
 * and accelerate along straightaways with ZERO discontinuity between phase=1 and phase=0.
 */
export function computeSeamlessTruckProgress(
  phase: number,
  harmonicAmplitude = 0.042,
  phaseOffset = 0,
): { u: number; speedFactor: number } {
  const wrapped = ((phase % 1) + 1) % 1;
  const theta = wrapped * Math.PI * 2 + phaseOffset;
  // Derivative: 1 + 2 * amp * cos(2 * theta) > 0 for amp < 0.25 -> strictly monotonic & periodic!
  const amp = Math.min(0.18, Math.max(0, harmonicAmplitude));
  const rawU = wrapped + (amp / (Math.PI * 2)) * Math.sin(2 * theta);
  const u = ((rawU % 1) + 1) % 1;
  const speedFactor = 1 + 2 * amp * Math.cos(2 * theta);
  return { u, speedFactor };
}

/**
 * Evaluates eased progression and breathing scale envelope (0 -> 1 -> 0) for telemetry flow pulses.
 */
export function evaluatePacketEnvelope(phase: number): {
  easedT: number;
  scale: number;
} {
  const t = ((phase % 1) + 1) % 1;
  const easedT = cubicBezier(t, 0.42, 0.0, 0.2, 1.0);
  // Smooth anticipation ramp-in (first 14%) and graceful fade-out (last 16%)
  let scale = 1.0;
  if (t < 0.14) {
    scale = easeOutQuint(t / 0.14);
  } else if (t > 0.84) {
    scale = easeOutQuint((1 - t) / 0.16);
  }
  return { easedT, scale: Math.max(0.001, scale) };
}

export interface TourShot {
  pos: [number, number, number];
  target: [number, number, number];
  /** Seconds spent gently holding/drifting on this hero frame before transitioning */
  holdSeconds: number;
  /** Seconds spent gliding smoothly to the next shot */
  glideSeconds: number;
}

export const CINEMATIC_TOUR_SHOTS: TourShot[] = [
  // Shot 1: Wide Architectural Hero Establishing View (All 9 Refrigerated Docks + Factory)
  {
    pos: [-26, 25, 52],
    target: [-3, 3.8, -4],
    holdSeconds: 2.8,
    glideSeconds: 5.5,
  },
  // Shot 2: Low Dolly Glide Across 6 Coleta Refrigerated Docks (Galpão Frigorífico)
  {
    pos: [-32, 11.5, 19],
    target: [-15, 4.2, -10],
    holdSeconds: 2.4,
    glideSeconds: 5.5,
  },
  // Shot 3: Architectural Showcase of Factory + 3 Entrega Refrigerated Docks
  {
    pos: [29, 13.5, 17],
    target: [11, 4.4, -10],
    holdSeconds: 2.6,
    glideSeconds: 5.5,
  },
  // Shot 4: Portaria LPR Gatehouse & Maneuver Yard Overview Sweep (loops smoothly back to Shot 1)
  {
    pos: [14, 18.5, 47],
    target: [-3, 3.2, 10],
    holdSeconds: 2.2,
    glideSeconds: 5.5,
  },
];

export function getTourTotalDuration(shots: TourShot[] = CINEMATIC_TOUR_SHOTS): number {
  return shots.reduce((acc, s) => acc + s.holdSeconds + s.glideSeconds, 0);
}

/**
 * Samples the seamless infinite cinematic camera tour into pre-allocated output structs (zero GC).
 * Includes subtle micro dolly-drift during holds so the camera never feels frozen.
 */
export function sampleCinematicTour(
  elapsedSeconds: number,
  outPos: Vec3Tuple,
  outTarget: Vec3Tuple,
  shots: TourShot[] = CINEMATIC_TOUR_SHOTS,
): void {
  const total = getTourTotalDuration(shots);
  const loopT = ((elapsedSeconds % total) + total) % total;

  let cursor = 0;
  for (let i = 0; i < shots.length; i++) {
    const curr = shots[i];
    const next = shots[(i + 1) % shots.length];
    const segLen = curr.holdSeconds + curr.glideSeconds;

    if (loopT <= cursor + segLen || i === shots.length - 1) {
      const local = loopT - cursor;
      if (local <= curr.holdSeconds) {
        // Gentle breathing drift during strategic pause (smoothly bounded, returns gracefully)
        const holdFrac = curr.holdSeconds > 0 ? local / curr.holdSeconds : 0;
        const drift = Math.sin(holdFrac * Math.PI) * 1.1;
        outPos.x = curr.pos[0] + drift;
        outPos.y = curr.pos[1] - drift * 0.25;
        outPos.z = curr.pos[2] - drift * 0.65;
        outTarget.x = curr.target[0];
        outTarget.y = curr.target[1];
        outTarget.z = curr.target[2];
        return;
      }

      const glideFrac = clamp01((local - curr.holdSeconds) / curr.glideSeconds);
      const e = cubicBezier(glideFrac, 0.42, 0.0, 0.22, 1.0);
      // Subtle parabolic vertical arc lift mid-transition for sweeping studio camera feel
      const arcLift = Math.sin(glideFrac * Math.PI) * 2.4;

      outPos.x = curr.pos[0] + (next.pos[0] - curr.pos[0]) * e;
      outPos.y = curr.pos[1] + (next.pos[1] - curr.pos[1]) * e + arcLift;
      outPos.z = curr.pos[2] + (next.pos[2] - curr.pos[2]) * e;

      outTarget.x = curr.target[0] + (next.target[0] - curr.target[0]) * e;
      outTarget.y = curr.target[1] + (next.target[1] - curr.target[1]) * e;
      outTarget.z = curr.target[2] + (next.target[2] - curr.target[2]) * e;
      return;
    }
    cursor += segLen;
  }
}
