import {
  resolveMetallicPaintOptions,
  type MetallicPaintOptions,
} from "../utils/metallicPaintConfig.ts";

export interface MetallicSurfaceRenderer {
  canvas: HTMLCanvasElement;
  update(
    timeSeconds: number,
    mouseX: number,
    mouseY: number,
    introProgress: number,
  ): void;
  dispose(): void;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function createMetallicSurfaceRenderer(
  input: Partial<MetallicPaintOptions> | undefined,
  width: number,
  height: number,
): MetallicSurfaceRenderer | null {
  const options = resolveMetallicPaintOptions(input);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext("2d");
  if (!context) return null;

  const render = (
    timeSeconds: number,
    mouseX: number,
    mouseY: number,
    introProgress: number,
  ) => {
    const w = canvas.width;
    const h = canvas.height;
    const intro = options.intro ? clamp01(introProgress) : 1;
    if (intro <= 0) {
      context.clearRect(0, 0, w, h);
      return;
    }

    const phase = timeSeconds * options.speed;
    const tiltX = (clamp01(mouseX) - 0.5) * options.mouseTilt * w * 0.4;
    const tiltY = (clamp01(mouseY) - 0.5) * options.mouseTilt * h * 0.35;
    const angle = ((options.angle + options.rotation) * Math.PI) / 180;
    const reach = Math.max(w, h) * options.scale;
    const drift = Math.sin(phase * 0.7) * w * options.distortion * 0.35;
    const dx = Math.cos(angle) * reach;
    const dy = Math.sin(angle) * reach;
    const centerX = w / 2 + tiltX + drift;
    const centerY = h / 2 + tiltY;

    const metal = context.createLinearGradient(
      centerX - dx / 2,
      centerY - dy / 2,
      centerX + dx / 2,
      centerY + dy / 2,
    );
    const density = Math.round(options.density);
    const bandCount = density * 2 + 3;
    for (let index = 0; index < bandCount; index++) {
      const position = index / (bandCount - 1);
      const bright = index % 2 === 0;
      metal.addColorStop(
        position,
        bright
          ? index % 4 === 0
            ? "#122238"
            : options.color
          : "#53697D",
      );
    }

    context.clearRect(0, 0, w, h);
    context.globalAlpha = intro;
    context.fillStyle = metal;
    context.fillRect(0, 0, w, h);

    const shimmerCenter =
      ((phase * 0.18) % 1.5 - 0.25) * w + Math.sin(phase) * options.distortion * w;
    const shimmerWidth = Math.max(12, w * (0.08 + options.softness * 0.18));
    const shimmer = context.createLinearGradient(
      shimmerCenter - shimmerWidth,
      0,
      shimmerCenter + shimmerWidth,
      0,
    );
    shimmer.addColorStop(0, "rgba(255, 255, 255, 0)");
    shimmer.addColorStop(0.5, `rgba(255, 255, 255, ${0.2 + options.dispersion * 0.45})`);
    shimmer.addColorStop(1, "rgba(255, 255, 255, 0)");
    context.globalAlpha = intro;
    context.fillStyle = shimmer;
    context.fillRect(0, 0, w, h);

    const highlightRadius = Math.max(w, h) * (0.16 + options.scale * 0.18);
    const highlight = context.createRadialGradient(
      clamp01(mouseX) * w,
      clamp01(mouseY) * h,
      0,
      clamp01(mouseX) * w,
      clamp01(mouseY) * h,
      highlightRadius,
    );
    const highlightAlpha = 0.12 + options.softness * 0.2;
    highlight.addColorStop(0, `rgba(255, 255, 255, ${highlightAlpha})`);
    highlight.addColorStop(1, "rgba(255, 255, 255, 0)");
    context.fillStyle = highlight;
    context.fillRect(0, 0, w, h);

    if (options.edgeBend > 0) {
      const edge = context.createLinearGradient(0, 0, 0, h);
      const edgeAlpha = options.edgeBend * 0.18;
      edge.addColorStop(0, `rgba(4, 12, 24, ${edgeAlpha})`);
      edge.addColorStop(0.5, "rgba(4, 12, 24, 0)");
      edge.addColorStop(1, `rgba(4, 12, 24, ${edgeAlpha})`);
      context.fillStyle = edge;
      context.fillRect(0, 0, w, h);
    }

    context.globalAlpha = 1;
  };

  return {
    canvas,
    update: render,
    dispose() {
      context.clearRect(0, 0, canvas.width, canvas.height);
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}
