import { useEffect, useRef } from "react";
import {
  computeLetterLayout,
  computeProximityInfluence,
  computeSweepFactor,
  createLetterSpringBody,
  resolveResponsiveFontSize,
  stepLetterSpring,
  type LetterLayoutSlot,
  type LetterSpringBody,
  type TechTextProps,
} from "../utils/techTextPhysics.ts";
import {
  createMetallicSurfaceRenderer,
  type MetallicSurfaceRenderer,
} from "./MetallicPaint.tsx";

interface SpeckParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  kind: "dot" | "cross";
}

function resolveCssColor(
  el: HTMLElement,
  value: string,
  fallback: string,
): string {
  if (!value || value === "currentColor") {
    const computed = window.getComputedStyle(el).color;
    return computed || fallback;
  }
  return value;
}

export default function TechText({
  text,
  fontWeight = 600,
  fontSize = 150,
  reveal = "letter",
  dashLength = 4,
  dashGap = 2,
  specks = 15,
  intro = "none",
  introDuration = 2,
  clickKick = true,
  guides = false,
  fontFamily = "",
  letterSpacing = -0.05,
  accentColor = "currentColor",
  reach = 200,
  softness = 0.7,
  lineStyle = "dashed",
  strokeWidth = 1.5,
  speed = 1,
  bounce = 0.4,
  selection = true,
  labels = true,
  color = "currentColor",
  align = "center",
  draggable = true,
  sweep = true,
  metallicOnHover = false,
  metallicOptions,
  className = "",
}: TechTextProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const propsRef = useRef({
    text,
    fontWeight,
    fontSize,
    reveal,
    dashLength,
    dashGap,
    specks,
    intro,
    introDuration,
    clickKick,
    guides,
    fontFamily,
    letterSpacing,
    accentColor,
    reach,
    softness,
    lineStyle,
    strokeWidth,
    speed,
    bounce,
    selection,
    labels,
    color,
    align,
    draggable,
    sweep,
    metallicOnHover,
    metallicOptions,
  });

  propsRef.current = {
    text,
    fontWeight,
    fontSize,
    reveal,
    dashLength,
    dashGap,
    specks,
    intro,
    introDuration,
    clickKick,
    guides,
    fontFamily,
    letterSpacing,
    accentColor,
    reach,
    softness,
    lineStyle,
    strokeWidth,
    speed,
    bounce,
    selection,
    labels,
    color,
    align,
    draggable,
    sweep,
    metallicOnHover,
    metallicOptions,
  };

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = wrapper.clientWidth || 520;
    let height = wrapper.clientHeight || 180;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const chars = Array.from(propsRef.current.text);
    const bodies: LetterSpringBody[] = chars.map(() =>
      createLetterSpringBody(),
    );
    let slots: LetterLayoutSlot[] = [];
    let effectiveFontSize = propsRef.current.fontSize;

    // Seed deterministic architectural micro-specks
    const speckCount = Math.max(0, Math.min(60, propsRef.current.specks));
    const particles: SpeckParticle[] = Array.from(
      { length: speckCount },
      (_, i) => {
        const seed = (i + 1) * 1.6180339;
        return {
          x: (((Math.sin(seed * 12.9898) * 43758.5453) % 1) + 1) % 1,
          y: (((Math.sin(seed * 78.233) * 24634.6345) % 1) + 1) % 1,
          vx: Math.cos(seed * 9.1) * 0.012,
          vy: Math.sin(seed * 7.3) * 0.012,
          size: 1.5 + (i % 3) * 0.9,
          alpha: 0.35 + (i % 4) * 0.14,
          phase: seed * 3.1,
          kind: i % 3 === 0 ? "cross" : "dot",
        };
      },
    );

    const pointer = { x: -9999, y: -9999, inside: false };
    const normMouse = { x: 0.5, y: 0.5 };
    let draggingIndex = -1;
    let dragOffsetX = 0;
    let dragOffsetY = 0;
    let draggedMoved = false;

    // Lightweight offscreen metallic surface + scratch glyph compositor
    const metallicSurface: MetallicSurfaceRenderer | null = propsRef.current
      .metallicOnHover
      ? createMetallicSurfaceRenderer(
          propsRef.current.metallicOptions,
          320,
          160,
        )
      : null;
    const glyphScratch = document.createElement("canvas");
    const glyphCtx = glyphScratch.getContext("2d");
    let metallicIntro =
      propsRef.current.metallicOptions?.intro === false ? 1 : 0;

    const buildFontString = (sizePx: number) => {
      const p = propsRef.current;
      const fam = p.fontFamily || '"Plus Jakarta Sans", system-ui, sans-serif';
      return `${p.fontWeight} ${sizePx}px ${fam}`;
    };

    const measureAndLayout = () => {
      const p = propsRef.current;
      width = Math.max(180, wrapper.clientWidth || 520);
      height = Math.max(96, wrapper.clientHeight || 180);
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      glyphScratch.width = Math.round(width * dpr);
      glyphScratch.height = Math.round(height * dpr);

      // Measure width at desired font size to fit cleanly inside container
      ctx.save();
      ctx.font = buildFontString(p.fontSize);
      const rawWidths = chars.map((ch) => ctx.measureText(ch).width);
      const rawTracking = p.fontSize * p.letterSpacing;
      const totalRaw = rawWidths.reduce(
        (sum, w, i) => sum + w + (i < rawWidths.length - 1 ? rawTracking : 0),
        0,
      );
      ctx.restore();

      const maxByHeight = Math.floor(height * 0.72);
      const maxByWidth = resolveResponsiveFontSize(
        p.fontSize,
        totalRaw,
        width,
        18,
      );
      effectiveFontSize = Math.min(p.fontSize, maxByHeight, maxByWidth);

      ctx.save();
      ctx.font = buildFontString(effectiveFontSize);
      const finalWidths = chars.map((ch) => ctx.measureText(ch).width);
      ctx.restore();

      slots = computeLetterLayout(
        chars,
        finalWidths,
        width,
        height,
        effectiveFontSize,
        p.letterSpacing,
        p.align,
        14,
      );
    };

    measureAndLayout();

    // Re-measure once webfonts finish loading for exact glyph metrics
    if (document.fonts && document.fonts.ready) {
      void document.fonts.ready.then(() => {
        measureAndLayout();
      });
    }

    const resizeObserver = new ResizeObserver(() => {
      measureAndLayout();
    });
    resizeObserver.observe(wrapper);

    const getLocalCoords = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    };

    const hitTestLetter = (px: number, py: number): number => {
      for (let i = slots.length - 1; i >= 0; i--) {
        const s = slots[i];
        const b = bodies[i];
        const cx = s.baseX + b.x;
        const cy = s.baseY + b.y;
        if (
          Math.abs(px - cx) <= s.width * 0.56 &&
          Math.abs(py - cy) <= s.height * 0.62
        ) {
          return i;
        }
      }
      return -1;
    };

    const onPointerMove = (e: PointerEvent) => {
      const pos = getLocalCoords(e);
      pointer.x = pos.x;
      pointer.y = pos.y;
      pointer.inside = true;

      if (draggingIndex >= 0 && propsRef.current.draggable) {
        const slot = slots[draggingIndex];
        const body = bodies[draggingIndex];
        if (slot && body) {
          body.x = pos.x - slot.baseX - dragOffsetX;
          body.y = pos.y - slot.baseY - dragOffsetY;
          body.vx = 0;
          body.vy = 0;
          draggedMoved = true;
        }
      }

      if (propsRef.current.draggable) {
        const hit =
          draggingIndex >= 0 ? draggingIndex : hitTestLetter(pos.x, pos.y);
        canvas.style.cursor =
          draggingIndex >= 0 ? "grabbing" : hit >= 0 ? "grab" : "default";
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const pos = getLocalCoords(e);
      pointer.x = pos.x;
      pointer.y = pos.y;
      pointer.inside = true;

      const hit = hitTestLetter(pos.x, pos.y);
      draggedMoved = false;

      if (hit >= 0 && propsRef.current.draggable) {
        draggingIndex = hit;
        const slot = slots[hit];
        const body = bodies[hit];
        dragOffsetX = pos.x - (slot.baseX + body.x);
        dragOffsetY = pos.y - (slot.baseY + body.y);
        canvas.setPointerCapture?.(e.pointerId);
        canvas.style.cursor = "grabbing";
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const pos = getLocalCoords(e);
      const wasDragging = draggingIndex;
      draggingIndex = -1;
      canvas.releasePointerCapture?.(e.pointerId);
      canvas.style.cursor = propsRef.current.draggable ? "grab" : "default";

      if (propsRef.current.clickKick && !draggedMoved) {
        const targetIdx =
          wasDragging >= 0 ? wasDragging : hitTestLetter(pos.x, pos.y);
        if (targetIdx >= 0) {
          const b = bodies[targetIdx];
          b.vy -= 260;
          b.vx += (targetIdx % 2 === 0 ? -1 : 1) * 90;
          b.vRot += (targetIdx % 2 === 0 ? -1 : 1) * 4.2;
          b.vScale += 2.2;
          b.reveal = 1;
        } else {
          // Subtle wave kick across all letters if user clicks near the wordmark
          bodies.forEach((b, i) => {
            b.vy -= 140 + (i % 2) * 35;
            b.vScale += 1.25;
            b.reveal = 1;
          });
        }
      }
    };

    const onPointerLeave = () => {
      pointer.inside = false;
      if (draggingIndex < 0) {
        canvas.style.cursor = "default";
      }
    };

    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointerleave", onPointerLeave);

    let rafId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0.65;

    const drawCornerBrackets = (
      x: number,
      y: number,
      w: number,
      h: number,
      accent: string,
      alpha: number,
    ) => {
      const arm = Math.max(6, Math.min(11, w * 0.16));
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([]);

      // Subtle full dashed selection box
      ctx.save();
      ctx.globalAlpha = alpha * 0.34;
      ctx.lineWidth = 0.9;
      ctx.setLineDash([3, 3]);
      ctx.strokeRect(x, y, w, h);
      ctx.restore();

      // 4 crisp CAD corner L-brackets
      ctx.beginPath();
      // Top-left
      ctx.moveTo(x, y + arm);
      ctx.lineTo(x, y);
      ctx.lineTo(x + arm, y);
      // Top-right
      ctx.moveTo(x + w - arm, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + arm);
      // Bottom-left
      ctx.moveTo(x, y + h - arm);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x + arm, y + h);
      // Bottom-right
      ctx.moveTo(x + w - arm, y + h);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x + w, y + h - arm);
      ctx.stroke();
      ctx.restore();
    };

    const renderFrame = (dt: number) => {
      const p = propsRef.current;
      const baseFill = resolveCssColor(wrapper, p.color, "#F4F7FB");
      const accent = resolveCssColor(wrapper, p.accentColor, "#36CFFF");

      // Smoothly update normalized mouse for MetallicPaint mouseTilt
      const targetNormX = pointer.inside
        ? Math.max(0, Math.min(1, pointer.x / Math.max(1, width)))
        : 0.5;
      const targetNormY = pointer.inside
        ? Math.max(0, Math.min(1, pointer.y / Math.max(1, height)))
        : 0.5;
      const mouseDamp = 1 - Math.exp(-7.5 * dt);
      normMouse.x += (targetNormX - normMouse.x) * mouseDamp;
      normMouse.y += (targetNormY - normMouse.y) * mouseDamp;

      if (metallicSurface && p.metallicOnHover) {
        metallicIntro = Math.min(1, metallicIntro + dt * 0.9);
        metallicSurface.update(
          elapsed,
          normMouse.x,
          normMouse.y,
          metallicIntro,
        );
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // Optional CAD horizontal alignment guides
      if (p.guides && slots.length > 0) {
        const yMid = slots[0].baseY;
        const halfH = slots[0].height / 2;
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.globalAlpha = 0.18;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        for (const gy of [yMid - halfH, yMid, yMid + halfH]) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(width, gy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Compute active letters and draw floating CAD micro-specks
      const spanLeft =
        slots.length > 0 ? slots[0].baseX - slots[0].width * 0.6 : 0;
      const spanRight =
        slots.length > 0
          ? slots[slots.length - 1].baseX + slots[slots.length - 1].width * 0.75
          : width;
      const spanWidth = Math.max(80, spanRight - spanLeft);

      if (particles.length > 0) {
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.fillStyle = accent;
        for (let i = 0; i < particles.length; i++) {
          const sp = particles[i];
          if (!prefersReducedMotion) {
            sp.x = (sp.x + sp.vx * dt * p.speed + 1) % 1;
            sp.y = (sp.y + sp.vy * dt * p.speed + 1) % 1;
          }
          const px = spanLeft + sp.x * spanWidth;
          const py = height * 0.12 + sp.y * (height * 0.76);
          const pulse =
            0.55 + 0.45 * Math.sin(elapsed * 2.1 * p.speed + sp.phase);
          ctx.globalAlpha = sp.alpha * pulse;

          if (sp.kind === "cross") {
            const s = sp.size * 1.4;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(px - s, py);
            ctx.lineTo(px + s, py);
            ctx.moveTo(px, py - s);
            ctx.lineTo(px, py + s);
            ctx.stroke();
          } else {
            ctx.fillRect(
              px - sp.size * 0.5,
              py - sp.size * 0.5,
              sp.size,
              sp.size,
            );
          }
        }
        ctx.restore();
      }

      // Dash pattern configuration
      const dashPattern =
        p.lineStyle === "solid"
          ? []
          : p.lineStyle === "dotted"
            ? [1.5, Math.max(2, p.dashGap * 1.4)]
            : [Math.max(1, p.dashLength), Math.max(1, p.dashGap)];

      ctx.font = buildFontString(effectiveFontSize);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      let mostActiveIdx = -1;
      let highestActivity = 0;

      for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        const body = bodies[i];
        const cx = slot.baseX + body.x;
        const cy = slot.baseY + body.y;

        // Pointer influence
        const prox = pointer.inside
          ? computeProximityInfluence(
              pointer.x - cx,
              pointer.y - cy,
              p.reach,
              p.softness,
            )
          : 0;

        // Ambient left-to-right scanning sweep
        const sweepVal =
          p.sweep && !prefersReducedMotion
            ? computeSweepFactor(i, slots.length, elapsed, p.speed)
            : p.sweep && i === 0
              ? 0.82
              : 0;

        const isDragged = draggingIndex === i;
        const targetReveal =
          p.reveal === "all"
            ? 1
            : p.reveal === "sweep"
              ? Math.max(sweepVal, isDragged ? 1 : 0)
              : Math.min(1, Math.max(prox, sweepVal * 0.92, isDragged ? 1 : 0));

        // Smoothly damp letter reveal & liquid-chrome metallic hover blend
        const revealDamp = 1 - Math.exp(-9 * dt);
        body.reveal += (targetReveal - body.reveal) * revealDamp;

        const targetMetallic = p.metallicOnHover
          ? Math.min(
              1,
              Math.max(prox * 1.18, isDragged ? 1 : 0, sweepVal * 0.35),
            )
          : 0;
        const metalDamp = 1 - Math.exp(-10 * dt);
        body.metallic += (targetMetallic - body.metallic) * metalDamp;

        if (!isDragged) {
          // Subtle magnetic drift & micro-tilt toward pointer when hovering
          let targetX = 0;
          let targetY = 0;
          let targetRot = 0;
          let targetScale = 1;

          if (prox > 0.02 && pointer.inside) {
            const dx = pointer.x - cx;
            const dy = pointer.y - cy;
            targetX = Math.max(-10, Math.min(10, dx * 0.055 * prox));
            targetY = Math.max(-10, Math.min(10, dy * 0.055 * prox));
            targetRot = Math.max(
              -0.08,
              Math.min(0.08, (dx / Math.max(60, p.reach)) * 0.1 * prox),
            );
            targetScale = 1 + prox * 0.045;
          }

          stepLetterSpring(
            body,
            targetX,
            targetY,
            targetRot,
            targetScale,
            p.bounce,
            dt,
          );
        }

        // Track lead active letter for crisp selection/label emphasis
        if (body.reveal > highestActivity) {
          highestActivity = body.reveal;
          mostActiveIdx = i;
        }

        // Optional intro reveal progression
        let introAlpha = 1;
        let introOffsetY = 0;
        if (p.intro !== "none" && p.introDuration > 0) {
          const delay =
            (i / Math.max(1, slots.length)) * p.introDuration * 0.45;
          const prog = Math.min(
            1,
            Math.max(0, (elapsed - delay) / (p.introDuration * 0.55)),
          );
          if (p.intro === "fade") {
            introAlpha = prog;
          } else if (p.intro === "slide") {
            introAlpha = prog;
            introOffsetY = (1 - prog) * 24;
          } else if (p.intro === "type") {
            introAlpha = prog > 0.15 ? 1 : 0;
          }
        }

        const drawX = slot.baseX + body.x;
        const drawY = slot.baseY + body.y + introOffsetY;

        ctx.save();
        ctx.translate(drawX, drawY);
        ctx.rotate(body.rot);
        ctx.scale(body.scale, body.scale);

        // 1. Base solid architectural letter body (yields smoothly to molten liquid chrome on hover)
        const baseSolidAlpha =
          introAlpha *
          Math.max(0.15, 1 - body.metallic * 0.88 - body.reveal * 0.25);
        ctx.globalAlpha = baseSolidAlpha;
        ctx.fillStyle = baseFill;
        ctx.fillText(slot.char, 0, 0);

        // 2. Liquid Chrome MetallicPaint surface masked inside this exact moving glyph on hover/sweep
        if (p.metallicOnHover && body.metallic > 0.02 && glyphCtx) {
          glyphCtx.save();
          glyphCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
          glyphCtx.clearRect(0, 0, width, height);
          glyphCtx.translate(drawX, drawY);
          glyphCtx.rotate(body.rot);
          glyphCtx.scale(body.scale, body.scale);
          glyphCtx.font = buildFontString(effectiveFontSize);
          glyphCtx.textAlign = "center";
          glyphCtx.textBaseline = "middle";
          glyphCtx.fillStyle = "#ffffff";
          glyphCtx.fillText(slot.char, 0, 0);

          glyphCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
          glyphCtx.globalCompositeOperation = "source-in";
          if (metallicSurface) {
            glyphCtx.drawImage(metallicSurface.canvas, 0, 0, width, height);
          } else {
            const fallbackGrad = glyphCtx.createLinearGradient(
              0,
              0,
              width,
              height,
            );
            fallbackGrad.addColorStop(0, "#0c1b30");
            fallbackGrad.addColorStop(0.28, "#e8f4ff");
            fallbackGrad.addColorStop(0.5, "#36cfff");
            fallbackGrad.addColorStop(0.72, "#ffffff");
            fallbackGrad.addColorStop(1, "#10243d");
            glyphCtx.fillStyle = fallbackGrad;
            glyphCtx.fillRect(0, 0, width, height);
          }
          glyphCtx.restore();

          // Composite masked liquid-chrome glyph onto main canvas
          ctx.save();
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.globalAlpha = Math.min(1, body.metallic) * introAlpha;
          ctx.drawImage(glyphScratch, 0, 0);
          ctx.restore();
        }

        // 3. Technical CAD dashed wireframe outline (crisp rim over the molten liquid chrome)
        const strokeAlpha = introAlpha * (0.28 + body.reveal * 0.72);
        ctx.globalAlpha = strokeAlpha;
        ctx.strokeStyle = accent;
        ctx.lineWidth = p.strokeWidth;
        ctx.lineJoin = "round";
        ctx.setLineDash(dashPattern);
        ctx.lineDashOffset = -elapsed * 16 * p.speed + i * 3;
        ctx.strokeText(slot.char, 0, 0);

        ctx.restore();

        // 4. Per-letter CAD selection brackets & micro-coordinate labels
        if (p.selection && (body.reveal > 0.32 || isDragged)) {
          const boxPadX = Math.max(5, effectiveFontSize * 0.06);
          const boxPadY = Math.max(5, effectiveFontSize * 0.065);
          const bx = drawX - (slot.width * body.scale) / 2 - boxPadX;
          const by = drawY - (slot.height * body.scale) / 2 - boxPadY;
          const bw = slot.width * body.scale + boxPadX * 2;
          const bh = slot.height * body.scale + boxPadY * 2;
          const selAlpha =
            Math.min(0.92, (body.reveal - 0.22) * 1.18) * introAlpha;

          drawCornerBrackets(bx, by, bw, bh, accent, selAlpha);

          if (
            p.labels &&
            (body.reveal > 0.48 || isDragged || i === mostActiveIdx)
          ) {
            ctx.save();
            ctx.font = '500 9.5px "JetBrains Mono", ui-monospace, monospace';
            ctx.fillStyle = accent;
            ctx.globalAlpha = Math.min(0.88, selAlpha);
            ctx.textAlign = "left";
            ctx.textBaseline = "bottom";
            const idxLabel = `0${i + 1}:${slot.char}`;
            ctx.fillText(idxLabel, bx, by - 4);

            ctx.textAlign = "right";
            ctx.textBaseline = "top";
            const dxLabel = `${Math.round(body.x)},${Math.round(body.y)}`;
            ctx.fillText(dxLabel, bx + bw, by + bh + 4);
            ctx.restore();
          }
        }
      }

      // Subtle vertical scanning laser hairline synced with sweep
      if (p.sweep && slots.length > 0 && !prefersReducedMotion) {
        const cycle = 3.8 / Math.max(0.2, p.speed);
        const progress = (elapsed % cycle) / cycle;
        const headIdx = progress * (slots.length + 2.4) - 0.8;
        if (headIdx >= -0.4 && headIdx <= slots.length - 0.4) {
          const frac = Math.max(
            0,
            Math.min(1, headIdx / Math.max(1, slots.length - 1)),
          );
          const scanX = spanLeft + frac * spanWidth;
          const grad = ctx.createLinearGradient(
            scanX,
            height * 0.08,
            scanX,
            height * 0.92,
          );
          grad.addColorStop(0, "rgba(54, 207, 255, 0)");
          grad.addColorStop(0.5, "rgba(54, 207, 255, 0.38)");
          grad.addColorStop(1, "rgba(54, 207, 255, 0)");
          ctx.save();
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.2;
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(scanX, height * 0.08);
          ctx.lineTo(scanX, height * 0.92);
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.restore();
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (!prefersReducedMotion) {
        elapsed += dt;
      }
      renderFrame(dt);
      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      metallicSurface?.dispose();
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      data-testid="tech-text-canvas"
      className={`relative h-full w-full select-none ${className}`}
    >
      <span className="sr-only">{text}</span>
      <canvas
        ref={canvasRef}
        aria-label={text}
        role="img"
        className="block h-full w-full touch-none"
      />
    </div>
  );
}
