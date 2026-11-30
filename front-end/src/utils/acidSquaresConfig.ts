export type AcidSquaresLighting = 'split' | 'top' | 'center' | 'ambient';
export type AcidSquaresShape = 'square' | 'circle' | 'diamond';
export type AcidSquaresPulseOrigin = 'center' | 'corners' | 'top' | 'random';
export type AcidSquaresHoverEffect = 'press' | 'lift' | 'glow' | 'none';
export type AcidSquaresDetail = 'low' | 'medium' | 'high';

export interface AcidSquaresProps {
  color?: string;
  accentColor?: string;
  secondaryColor?: string;
  tileSize?: number;
  gap?: number;
  roundness?: number;
  rotation?: number;
  waves?: number;
  pulse?: number;
  lighting?: AcidSquaresLighting;
  tilt?: number;
  grain?: number;
  intro?: boolean;
  mouseInteraction?: boolean;
  softness?: number;
  bulge?: number;
  gloss?: number;
  waveScale?: number;
  speed?: number;
  shape?: AcidSquaresShape;
  pulseSpeed?: number;
  pulseSpacing?: number;
  pulseWidth?: number;
  pulseOrigin?: AcidSquaresPulseOrigin;
  brightness?: number;
  zoom?: number;
  depth?: number;
  fade?: number;
  opacity?: number;
  hoverEffect?: AcidSquaresHoverEffect;
  mouseStrength?: number;
  mouseRadius?: number;
  pulseOnClick?: boolean;
  detail?: AcidSquaresDetail;
  lightMode?: boolean;
  className?: string;
}

export const ARGOS_ACID_SQUARES_COLORS = {
  color: '#071426',
  accentColor: '#36CFFF',
  secondaryColor: '#1677FF',
} as const;

export function parseHexColor(hex: string, fallback: [number, number, number]): [number, number, number] {
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = parseInt(cleaned[0] + cleaned[0], 16) / 255;
    const g = parseInt(cleaned[1] + cleaned[1], 16) / 255;
    const b = parseInt(cleaned[2] + cleaned[2], 16) / 255;
    return [r, g, b];
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    const r = parseInt(cleaned.slice(0, 2), 16) / 255;
    const g = parseInt(cleaned.slice(2, 4), 16) / 255;
    const b = parseInt(cleaned.slice(4, 6), 16) / 255;
    return [r, g, b];
  }
  return fallback;
}

export function encodeLightingMode(mode: AcidSquaresLighting): number {
  switch (mode) {
    case 'split':
      return 0;
    case 'top':
      return 1;
    case 'center':
      return 2;
    case 'ambient':
      return 3;
  }
}

export function encodeShapeMode(shape: AcidSquaresShape): number {
  switch (shape) {
    case 'square':
      return 0;
    case 'circle':
      return 1;
    case 'diamond':
      return 2;
  }
}

export function encodePulseOrigin(origin: AcidSquaresPulseOrigin): number {
  switch (origin) {
    case 'center':
      return 0;
    case 'corners':
      return 1;
    case 'top':
      return 2;
    case 'random':
      return 3;
  }
}

export function encodeHoverEffect(effect: AcidSquaresHoverEffect): number {
  switch (effect) {
    case 'press':
      return 0;
    case 'lift':
      return 1;
    case 'glow':
      return 2;
    case 'none':
      return 3;
  }
}

export function resolveDetailDprCap(detail: AcidSquaresDetail, isSoftwareGl: boolean): number {
  if (isSoftwareGl) return 1;
  switch (detail) {
    case 'low':
      return 1;
    case 'medium':
      return 1.5;
    case 'high':
      return 2;
  }
}
