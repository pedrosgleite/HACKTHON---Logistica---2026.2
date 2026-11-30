export interface MetallicPaintOptions {
  color: string;
  density: number;
  softness: number;
  dispersion: number;
  distortion: number;
  edgeBend: number;
  angle: number;
  scale: number;
  speed: number;
  rotation: number;
  mouseTilt: number;
  intro: boolean;
}

export const DEFAULT_METALLIC_PAINT_OPTIONS: MetallicPaintOptions = {
  color: "#E8F4FF",
  density: 2,
  softness: 0.55,
  dispersion: 0.25,
  distortion: 0.06,
  edgeBend: 0.4,
  angle: 70,
  scale: 0.6,
  speed: 1,
  rotation: 0,
  mouseTilt: 0.5,
  intro: true,
};

export function resolveMetallicPaintOptions(
  options?: Partial<MetallicPaintOptions>,
): MetallicPaintOptions {
  return {
    ...DEFAULT_METALLIC_PAINT_OPTIONS,
    ...options,
    density: clamp(options?.density ?? DEFAULT_METALLIC_PAINT_OPTIONS.density, 1, 8),
    softness: clamp(options?.softness ?? DEFAULT_METALLIC_PAINT_OPTIONS.softness, 0, 1),
    dispersion: clamp(
      options?.dispersion ?? DEFAULT_METALLIC_PAINT_OPTIONS.dispersion,
      0,
      1,
    ),
    distortion: clamp(
      options?.distortion ?? DEFAULT_METALLIC_PAINT_OPTIONS.distortion,
      0,
      1,
    ),
    edgeBend: clamp(
      options?.edgeBend ?? DEFAULT_METALLIC_PAINT_OPTIONS.edgeBend,
      0,
      1,
    ),
    scale: clamp(options?.scale ?? DEFAULT_METALLIC_PAINT_OPTIONS.scale, 0.1, 2),
    speed: clamp(options?.speed ?? DEFAULT_METALLIC_PAINT_OPTIONS.speed, 0.1, 4),
    mouseTilt: clamp(
      options?.mouseTilt ?? DEFAULT_METALLIC_PAINT_OPTIONS.mouseTilt,
      0,
      1,
    ),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;
}
