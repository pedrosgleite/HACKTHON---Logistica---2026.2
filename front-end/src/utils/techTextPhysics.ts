import type { MetallicPaintOptions } from './metallicPaintConfig.ts';

export type TechTextReveal = 'letter' | 'all' | 'sweep';
export type TechTextIntro = 'none' | 'fade' | 'slide' | 'type';
export type TechTextLineStyle = 'dashed' | 'dotted' | 'solid';
export type TechTextAlign = 'left' | 'center' | 'right';

export interface TechTextProps {
  text: string;
  fontWeight?: number | string;
  fontSize?: number;
  reveal?: TechTextReveal;
  dashLength?: number;
  dashGap?: number;
  specks?: number;
  intro?: TechTextIntro;
  introDuration?: number;
  clickKick?: boolean;
  guides?: boolean;
  fontFamily?: string;
  letterSpacing?: number;
  accentColor?: string;
  reach?: number;
  softness?: number;
  lineStyle?: TechTextLineStyle;
  strokeWidth?: number;
  speed?: number;
  bounce?: number;
  selection?: boolean;
  labels?: boolean;
  color?: string;
  align?: TechTextAlign;
  draggable?: boolean;
  sweep?: boolean;
  metallicOnHover?: boolean;
  metallicOptions?: Partial<MetallicPaintOptions>;
  className?: string;
}

export interface LetterSpringBody {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  scale: number;
  vScale: number;
  reveal: number;
  metallic: number;
}

export interface LetterLayoutSlot {
  char: string;
  index: number;
  baseX: number;
  baseY: number;
  width: number;
  height: number;
}

export function createLetterSpringBody(): LetterSpringBody {
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    rot: 0,
    vRot: 0,
    scale: 1,
    vScale: 0,
    reveal: 0,
    metallic: 0,
  };
}

/**
 * Computes responsive horizontal layout slots for each glyph given measured widths.
 */
export function computeLetterLayout(
  chars: string[],
  widths: number[],
  containerWidth: number,
  containerHeight: number,
  fontSize: number,
  letterSpacingEm: number,
  align: TechTextAlign,
  paddingX = 20,
): LetterLayoutSlot[] {
  const trackingPx = fontSize * letterSpacingEm;
  const totalWidth = widths.reduce(
    (sum, w, i) => sum + w + (i < widths.length - 1 ? trackingPx : 0),
    0,
  );

  let startX = paddingX;
  if (align === 'center') {
    startX = (containerWidth - totalWidth) / 2;
  } else if (align === 'right') {
    startX = containerWidth - paddingX - totalWidth;
  }

  const centerY = containerHeight * 0.54;
  const glyphHeight = fontSize * 0.78;
  const slots: LetterLayoutSlot[] = [];
  let cursorX = startX;

  for (let i = 0; i < chars.length; i++) {
    const w = Math.max(fontSize * 0.25, widths[i] ?? fontSize * 0.6);
    slots.push({
      char: chars[i],
      index: i,
      baseX: cursorX + w / 2,
      baseY: centerY,
      width: w,
      height: glyphHeight,
    });
    cursorX += w + trackingPx;
  }

  return slots;
}

/**
 * Smooth proximity falloff [0..1] based on pointer distance, reach radius, and softness.
 */
export function computeProximityInfluence(
  dx: number,
  dy: number,
  reach: number,
  softness: number,
): number {
  const safeReach = Math.max(20, reach);
  const dist = Math.hypot(dx, dy);
  if (dist >= safeReach) return 0;
  const normalized = 1 - dist / safeReach;
  const exponent = Math.max(0.45, 2.2 - Math.min(1, Math.max(0, softness)) * 1.45);
  return Math.pow(normalized, exponent);
}

/**
 * Periodic left-to-right scanning sweep envelope [0..1] across letter index.
 */
export function computeSweepFactor(
  index: number,
  total: number,
  timeSeconds: number,
  speed: number,
): number {
  if (total <= 0) return 0;
  const cycle = 3.8 / Math.max(0.2, speed);
  const progress = (timeSeconds % cycle) / cycle;
  // Sweep moves from -0.35 to total + 0.35 with brief calm pause at end of cycle
  const head = progress * (total + 2.4) - 0.8;
  const dist = Math.abs(index - head);
  return Math.exp(-(dist * dist) / 0.55);
}

/**
 * Advances a 2D letter spring toward its rest offset (0, 0) with configurable bounce [0..1].
 */
export function stepLetterSpring(
  body: LetterSpringBody,
  targetX: number,
  targetY: number,
  targetRot: number,
  targetScale: number,
  bounce: number,
  dt: number,
): void {
  const clampedDt = Math.min(0.05, Math.max(0.001, dt));
  const b = Math.min(0.95, Math.max(0.05, bounce));
  const stiffness = 190 + b * 95;
  // Higher bounce -> lower damping ratio for crisp elastic settle
  const damping = 2 * Math.sqrt(stiffness) * (0.86 - b * 0.42);

  const ax = (targetX - body.x) * stiffness - body.vx * damping;
  const ay = (targetY - body.y) * stiffness - body.vy * damping;
  body.vx += ax * clampedDt;
  body.vy += ay * clampedDt;
  body.x += body.vx * clampedDt;
  body.y += body.vy * clampedDt;

  const aRot = (targetRot - body.rot) * (stiffness * 0.9) - body.vRot * (damping * 0.95);
  body.vRot += aRot * clampedDt;
  body.rot += body.vRot * clampedDt;

  const aScale = (targetScale - body.scale) * (stiffness * 1.1) - body.vScale * damping;
  body.vScale += aScale * clampedDt;
  body.scale += body.vScale * clampedDt;
}

/**
 * Computes responsive font size so the word always fits horizontally inside the container.
 */
export function resolveResponsiveFontSize(
  desiredFontSize: number,
  measuredWidthAtDesired: number,
  containerWidth: number,
  paddingX = 24,
): number {
  const available = Math.max(120, containerWidth - paddingX * 2);
  if (measuredWidthAtDesired <= available || measuredWidthAtDesired <= 0) {
    return desiredFontSize;
  }
  return Math.max(32, Math.floor(desiredFontSize * (available / measuredWidthAtDesired)));
}
