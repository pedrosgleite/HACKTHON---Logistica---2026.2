import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  ARGOS_ACID_SQUARES_COLORS,
  encodeHoverEffect,
  encodeLightingMode,
  encodePulseOrigin,
  encodeShapeMode,
  parseHexColor,
  resolveDetailDprCap,
  type AcidSquaresProps,
} from "../utils/acidSquaresConfig.ts";

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

const VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision highp float;

  varying vec2 vUv;

  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uIntro;
  uniform vec3 uBaseColor;
  uniform vec3 uAccentColor;
  uniform vec3 uSecondaryColor;
  uniform float uTileSize;
  uniform float uGap;
  uniform float uRoundness;
  uniform float uRotation;
  uniform float uWaves;
  uniform float uPulse;
  uniform float uLighting;
  uniform float uTilt;
  uniform float uGrain;
  uniform float uSoftness;
  uniform float uBulge;
  uniform float uGloss;
  uniform float uWaveScale;
  uniform float uSpeed;
  uniform float uShape;
  uniform float uPulseSpeed;
  uniform float uPulseSpacing;
  uniform float uPulseWidth;
  uniform float uPulseOrigin;
  uniform float uBrightness;
  uniform float uZoom;
  uniform float uDepth;
  uniform float uFade;
  uniform float uOpacity;
  uniform float uHoverEffect;
  uniform float uMouseEnabled;
  uniform vec2 uMouse;
  uniform float uMouseActive;
  uniform float uMouseStrength;
  uniform float uMouseRadius;
  uniform vec2 uClickPos;
  uniform float uClickTime;
  uniform float uClickEnabled;
  uniform float uLightMode;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  mat2 rot2d(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  float sdRoundedBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }

  float tileSdf(vec2 p, float halfExtent, float roundness, float shapeMode) {
    if (shapeMode > 1.5) {
      // Diamond
      vec2 q = rot2d(0.78539816) * p;
      return sdRoundedBox(q, vec2(halfExtent * 0.72), roundness * halfExtent * 0.6);
    }
    if (shapeMode > 0.5) {
      // Circle
      return length(p) - halfExtent;
    }
    // Rounded Square
    float r = clamp(roundness, 0.0, 0.95) * halfExtent;
    return sdRoundedBox(p, vec2(halfExtent), r);
  }

  // Transform screen-space normalized point into tilted, rotated, bulged grid plane
  vec2 toGridSpace(vec2 screenP) {
    vec2 p = screenP;

    // Subtle spherical bulge distortion
    float r2 = dot(p, p);
    p *= 1.0 + uBulge * 0.24 * r2;

    // Perspective plane tilt (tilts top away in depth, bottom closer)
    float persp = 1.0 + p.y * uTilt * 0.42;
    persp = max(0.32, persp);
    vec2 tilted = vec2(p.x / persp, (p.y / persp) * (1.0 + uTilt * 0.35));

    // Rotate & apply zoom / tile density
    tilted = rot2d(uRotation) * tilted;
    float density = (7.2 / max(0.25, uTileSize)) / max(0.25, uZoom);
    return tilted * density;
  }

  float evaluateTileHeight(vec2 cellId, vec2 mouseCell, vec2 clickCell, float t) {
    float h = 0.0;

    // 1. Multi-directional organic traveling waves
    if (uWaves > 0.001) {
      float ws = max(0.2, uWaveScale);
      float w1 = sin(cellId.x * 0.42 * ws + t * 1.15 + cos(cellId.y * 0.28 * ws - t * 0.65));
      float w2 = cos((cellId.x * 0.26 - cellId.y * 0.36) * ws - t * 0.85);
      h += (w1 * 0.58 + w2 * 0.42) * 0.46 * uWaves;
    }

    // 2. Traveling radial pulse rings
    if (uPulse > 0.001) {
      float dist;
      if (uPulseOrigin < 0.5) {
        dist = length(cellId);
      } else if (uPulseOrigin < 1.5) {
        dist = min(length(cellId - vec2(4.0, 3.0)), length(cellId + vec2(4.0, 3.0)));
      } else if (uPulseOrigin < 2.5) {
        dist = length(cellId - vec2(0.0, 4.5));
      } else {
        dist = length(cellId) + hash21(cellId) * 2.0;
      }
      float spacing = max(0.35, uPulseSpacing) * 5.2;
      float phase = fract((dist - t * uPulseSpeed * 3.8) / spacing);
      float width = clamp(0.18 * uPulseWidth, 0.05, 0.45);
      float ring = exp(-pow((phase - 0.5) / width, 2.0));
      h += ring * 0.85 * uPulse;
    }

    // 3. Interactive click pulse wave
    if (uClickEnabled > 0.5 && uClickTime >= 0.0 && uClickTime < 4.5) {
      float cd = length(cellId - clickCell);
      float front = uClickTime * 8.5;
      float clickRing = exp(-pow((cd - front) / 1.35, 2.0)) * exp(-uClickTime * 0.85);
      h += clickRing * 1.15;
    }

    // 4. Interactive pointer press / lift / glow depression
    if (uMouseEnabled > 0.5 && uMouseActive > 0.001 && uHoverEffect < 2.5) {
      float md = length(cellId - mouseCell);
      float rad = max(0.8, uMouseRadius * 9.5);
      float influence = smoothstep(rad, 0.0, md) * uMouseActive * uMouseStrength;
      if (uHoverEffect < 0.5) {
        // Press down smoothly
        h -= influence * 0.85;
      } else if (uHoverEffect < 1.5) {
        // Lift upward
        h += influence * 0.85;
      }
    }

    // 5. Intro cascade
    if (uIntro < 0.999) {
      float delay = clamp(length(cellId) * 0.065, 0.0, 0.55);
      float reveal = smoothstep(delay, delay + 0.45, uIntro);
      h = mix(-1.2, h, reveal);
    }

    return h;
  }

  void main() {
    vec2 aspect = vec2(uResolution.x / max(1.0, uResolution.y), 1.0);
    vec2 screenP = (vUv - 0.5) * 2.0 * aspect;

    // Compute grid coordinates for current fragment, cursor, and last click
    vec2 gridP = toGridSpace(screenP);
    vec2 mouseScreen = (uMouse - 0.5) * 2.0 * aspect;
    vec2 mouseCell = toGridSpace(mouseScreen);
    vec2 clickScreen = (uClickPos - 0.5) * 2.0 * aspect;
    vec2 clickCell = toGridSpace(clickScreen);

    // Subtle parallax offset driven by tile depth
    vec2 cellId = floor(gridP);
    vec2 local = fract(gridP) - 0.5;

    float t = uTime * max(0.05, uSpeed);
    float tileH = evaluateTileHeight(cellId, mouseCell, clickCell, t);

    // Depth-based subtle parallax shift of each tile face
    float depthScale = clamp(uDepth / 10.0, 0.1, 2.5);
    vec2 parallaxLocal = local - normalize(screenP + vec2(0.0001)) * tileH * 0.032 * depthScale;

    float halfExtent = clamp(0.5 - uGap * 0.5, 0.14, 0.49);
    float d = tileSdf(parallaxLocal, halfExtent, uRoundness, uShape);

    // Anti-aliased tile mask & soft bevel profile
    float aa = max(0.008, 0.015 + uSoftness * 0.014);
    float tileMask = 1.0 - smoothstep(-aa, aa, d);

    // Bevel normal from SDF gradient
    float eps = 0.014 + uSoftness * 0.012;
    float dx = tileSdf(parallaxLocal + vec2(eps, 0.0), halfExtent, uRoundness, uShape)
             - tileSdf(parallaxLocal - vec2(eps, 0.0), halfExtent, uRoundness, uShape);
    float dy = tileSdf(parallaxLocal + vec2(0.0, eps), halfExtent, uRoundness, uShape)
             - tileSdf(parallaxLocal - vec2(0.0, eps), halfExtent, uRoundness, uShape);

    float edgeBevel = smoothstep(-0.18 - uSoftness * 0.12, 0.0, d);
    vec2 bevelGrad = vec2(dx, dy) * (2.6 + depthScale * 1.4) * edgeBevel;

    // Neighbor height tilt adds organic wave normal to the top face of each square
    float hRight = evaluateTileHeight(cellId + vec2(1.0, 0.0), mouseCell, clickCell, t);
    float hUp = evaluateTileHeight(cellId + vec2(0.0, 1.0), mouseCell, clickCell, t);
    vec2 waveSlope = vec2(tileH - hRight, tileH - hUp) * (0.42 * depthScale);

    vec3 normal = normalize(vec3(bevelGrad + waveSlope, 1.0));
    vec3 viewDir = normalize(vec3(-screenP * 0.28, 1.0));

    // Split dual-tone directional lighting (Accent Cyan top-left + Secondary Azure bottom-right)
    vec3 lightDir1 = normalize(vec3(-0.62, 0.68, 0.72));
    vec3 lightDir2 = normalize(vec3(0.68, -0.52, 0.64));

    float diff1 = max(dot(normal, lightDir1), 0.0);
    float diff2 = max(dot(normal, lightDir2), 0.0);

    vec3 half1 = normalize(lightDir1 + viewDir);
    vec3 half2 = normalize(lightDir2 + viewDir);
    float specPow = mix(14.0, 52.0, clamp(uGloss, 0.0, 1.0));
    float spec1 = pow(max(dot(normal, half1), 0.0), specPow) * (0.28 + uGloss * 0.75);
    float spec2 = pow(max(dot(normal, half2), 0.0), specPow) * (0.22 + uGloss * 0.55);

    // Height & pulse energy factor drives luminous edge accents
    float energy = clamp((tileH + 0.45) * 0.68, 0.0, 1.35);
    float rim = pow(clamp(edgeBevel, 0.0, 1.0), 1.65);

    // Split lighting blend across the plane
    float splitAxis = smoothstep(-1.1, 1.1, screenP.x * 0.65 - screenP.y * 0.45);
    vec3 accentMix = mix(uAccentColor, uSecondaryColor, splitAxis);
    if (uLighting > 0.5 && uLighting < 1.5) {
      // Top lighting
      accentMix = mix(uAccentColor, uSecondaryColor, smoothstep(0.6, -0.7, screenP.y));
    } else if (uLighting >= 1.5 && uLighting < 2.5) {
      // Center radial lighting
      accentMix = mix(uAccentColor, uSecondaryColor, smoothstep(0.0, 1.4, length(screenP)));
    }

    // Tile face shading
    vec3 surfaceBase = mix(uBaseColor * 0.92, uBaseColor * 1.48 + uSecondaryColor * 0.09, 0.45 + 0.55 * diff1);
    vec3 splitDiffuse = uAccentColor * diff1 * (0.14 + 0.24 * energy) * (1.0 - splitAxis * 0.45)
                      + uSecondaryColor * diff2 * (0.14 + 0.22 * energy) * (0.45 + splitAxis * 0.55);
    vec3 rimGlow = accentMix * rim * (0.18 + 0.52 * energy);
    vec3 specular = (uAccentColor * spec1 * (1.0 - splitAxis * 0.35) + uSecondaryColor * spec2 * (0.5 + splitAxis * 0.5))
                  * (0.45 + 0.55 * energy);

    // Subtle hover highlight when cursor interacts
    float mouseGlow = 0.0;
    if (uMouseEnabled > 0.5 && uMouseActive > 0.001) {
      float md = length(cellId - mouseCell);
      float rad = max(0.8, uMouseRadius * 9.5);
      mouseGlow = smoothstep(rad, 0.0, md) * uMouseActive * uMouseStrength;
    }

    vec3 tileCol = surfaceBase + splitDiffuse + rimGlow + specular + uAccentColor * mouseGlow * 0.22;

    // Deep recessed mortar/grout channel between tiles with faint cyan under-glow on pulse crests
    vec3 groutCol = uBaseColor * 0.42 + accentMix * (0.04 + 0.16 * max(0.0, tileH));

    // Combine tile face and mortar gap
    vec3 col = mix(groutCol, tileCol, tileMask);

    // Atmospheric focal falloff mirroring the reference control-room composition:
    // luminous cluster around left/center-left, deeper quiet slate toward the far right card zone
    float leftFocal = exp(-pow(length((vUv - vec2(0.32, 0.50)) * vec2(1.15, 1.35)), 2.0) * 1.35);
    float rightCalm = smoothstep(0.35, 1.02, vUv.x);
    col *= mix(0.66, 1.18, leftFocal);
    col = mix(col, uBaseColor * 0.62, rightCalm * 0.48);

    // Optional edge fade prop
    if (uFade > 0.001) {
      float edgeDist = length((vUv - 0.5) * 2.0);
      float fadeMask = smoothstep(1.25 - uFade * 0.55, 1.45, edgeDist);
      col = mix(col, uBaseColor * 0.5, fadeMask * uFade);
    }

    // Light mode inversion support if ever enabled
    if (uLightMode > 0.5) {
      col = mix(vec3(0.95, 0.97, 0.99), col, 0.65);
    }

    // Brightness adjustment
    col *= uBrightness;

    // Subtle tactile film grain
    if (uGrain > 0.001) {
      float n = (hash21(gl_FragCoord.xy + fract(uTime * 17.3)) - 0.5) * uGrain * 0.24;
      col += n;
    }

    // Soft cinema vignette to ground corners cleanly
    float vig = smoothstep(0.55, 1.35, length((vUv - 0.5) * 2.0));
    col *= 1.0 - vig * 0.32;

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), clamp(uOpacity, 0.0, 1.0));
  }
`;

export default function AcidSquares({
  color = ARGOS_ACID_SQUARES_COLORS.color,
  accentColor = ARGOS_ACID_SQUARES_COLORS.accentColor,
  secondaryColor = ARGOS_ACID_SQUARES_COLORS.secondaryColor,
  tileSize = 1,
  gap = 0.12,
  roundness = 0.25,
  rotation = 35,
  waves = 1,
  pulse = 1,
  lighting = "split",
  tilt = 0.7,
  grain = 0.12,
  intro = true,
  mouseInteraction = true,
  softness = 0.5,
  bulge = 0.3,
  gloss = 0.6,
  waveScale = 1,
  speed = 0.6,
  shape = "square",
  pulseSpeed = 0.45,
  pulseSpacing = 1,
  pulseWidth = 1,
  pulseOrigin = "center",
  brightness = 1,
  zoom = 1,
  depth = 10,
  fade = 0,
  opacity = 1,
  hoverEffect = "press",
  mouseStrength = 1,
  mouseRadius = 0.35,
  pulseOnClick = true,
  detail = "medium",
  lightMode = false,
  className = "",
}: AcidSquaresProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  const propsRef = useRef({
    color,
    accentColor,
    secondaryColor,
    tileSize,
    gap,
    roundness,
    rotation,
    waves,
    pulse,
    lighting,
    tilt,
    grain,
    intro,
    mouseInteraction,
    softness,
    bulge,
    gloss,
    waveScale,
    speed,
    shape,
    pulseSpeed,
    pulseSpacing,
    pulseWidth,
    pulseOrigin,
    brightness,
    zoom,
    depth,
    fade,
    opacity,
    hoverEffect,
    mouseStrength,
    mouseRadius,
    pulseOnClick,
    detail,
    lightMode,
  });

  propsRef.current = {
    color,
    accentColor,
    secondaryColor,
    tileSize,
    gap,
    roundness,
    rotation,
    waves,
    pulse,
    lighting,
    tilt,
    grain,
    intro,
    mouseInteraction,
    softness,
    bulge,
    gloss,
    waveScale,
    speed,
    shape,
    pulseSpeed,
    pulseSpacing,
    pulseWidth,
    pulseOrigin,
    brightness,
    zoom,
    depth,
    fade,
    opacity,
    hoverEffect,
    mouseStrength,
    mouseRadius,
    pulseOnClick,
    detail,
    lightMode,
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: true,
        powerPreference: "high-performance",
        depth: false,
        stencil: false,
      });
    } catch {
      setFallback(true);
      return;
    }

    const p0 = propsRef.current;
    const dprCap = resolveDetailDprCap(p0.detail, isSoftwareGl);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const initW = container.clientWidth || window.innerWidth;
    const initH = container.clientHeight || window.innerHeight;
    renderer.setSize(initW, initH, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const baseRgb = parseHexColor(p0.color, [0.027, 0.078, 0.149]);
    const accentRgb = parseHexColor(p0.accentColor, [0.212, 0.812, 1.0]);
    const secondaryRgb = parseHexColor(p0.secondaryColor, [0.086, 0.467, 1.0]);

    const uniforms = {
      uResolution: { value: new THREE.Vector2(initW, initH) },
      uTime: { value: 2.2 },
      uIntro: { value: p0.intro && !prefersReducedMotion ? 0.0 : 1.0 },
      uBaseColor: { value: new THREE.Vector3(...baseRgb) },
      uAccentColor: { value: new THREE.Vector3(...accentRgb) },
      uSecondaryColor: { value: new THREE.Vector3(...secondaryRgb) },
      uTileSize: { value: p0.tileSize },
      uGap: { value: p0.gap },
      uRoundness: { value: p0.roundness },
      uRotation: { value: (p0.rotation * Math.PI) / 180 },
      uWaves: { value: p0.waves },
      uPulse: { value: p0.pulse },
      uLighting: { value: encodeLightingMode(p0.lighting) },
      uTilt: { value: p0.tilt },
      uGrain: { value: p0.grain },
      uSoftness: { value: p0.softness },
      uBulge: { value: p0.bulge },
      uGloss: { value: p0.gloss },
      uWaveScale: { value: p0.waveScale },
      uSpeed: { value: p0.speed },
      uShape: { value: encodeShapeMode(p0.shape) },
      uPulseSpeed: { value: p0.pulseSpeed },
      uPulseSpacing: { value: p0.pulseSpacing },
      uPulseWidth: { value: p0.pulseWidth },
      uPulseOrigin: { value: encodePulseOrigin(p0.pulseOrigin) },
      uBrightness: { value: p0.brightness },
      uZoom: { value: p0.zoom },
      uDepth: { value: p0.depth },
      uFade: { value: p0.fade },
      uOpacity: { value: p0.opacity },
      uHoverEffect: { value: encodeHoverEffect(p0.hoverEffect) },
      uMouseEnabled: { value: p0.mouseInteraction ? 1.0 : 0.0 },
      uMouse: { value: new THREE.Vector2(0.35, 0.5) },
      uMouseActive: { value: 0.0 },
      uMouseStrength: { value: p0.mouseStrength },
      uMouseRadius: { value: p0.mouseRadius },
      uClickPos: { value: new THREE.Vector2(0.35, 0.5) },
      uClickTime: { value: 99.0 },
      uClickEnabled: { value: p0.pulseOnClick ? 1.0 : 0.0 },
      uLightMode: { value: p0.lightMode ? 1.0 : 0.0 },
    };

    const geometry = new THREE.PlaneGeometry(2, 2);
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });

    const quad = new THREE.Mesh(geometry, material);
    scene.add(quad);

    // Smooth pointer state
    const targetMouse = { x: 0.35, y: 0.5, active: 0 };
    const currentMouse = { x: 0.35, y: 0.5, active: 0 };

    const onPointerMove = (e: PointerEvent) => {
      if (!propsRef.current.mouseInteraction) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      targetMouse.x = (e.clientX - rect.left) / rect.width;
      targetMouse.y = 1.0 - (e.clientY - rect.top) / rect.height;
      targetMouse.active = 1.0;
    };

    const onPointerLeave = () => {
      targetMouse.active = 0.0;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!propsRef.current.pulseOnClick) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = 1.0 - (e.clientY - rect.top) / rect.height;
      uniforms.uClickPos.value.set(nx, ny);
      uniforms.uClickTime.value = 0.0;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("mouseleave", onPointerLeave, { passive: true });

    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const cap = resolveDetailDprCap(propsRef.current.detail, isSoftwareGl);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
      renderer.setSize(w, h, false);
      uniforms.uResolution.value.set(w, h);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 2.2;
    let introProgress = p0.intro && !prefersReducedMotion ? 0.0 : 1.0;

    // GPU-fence pacing for software WebGL so headless verification never stalls
    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === "function") {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 100);
      }
    };

    const syncUniformsFromProps = () => {
      const p = propsRef.current;
      const bRgb = parseHexColor(p.color, [0.027, 0.078, 0.149]);
      const aRgb = parseHexColor(p.accentColor, [0.212, 0.812, 1.0]);
      const sRgb = parseHexColor(p.secondaryColor, [0.086, 0.467, 1.0]);
      uniforms.uBaseColor.value.set(bRgb[0], bRgb[1], bRgb[2]);
      uniforms.uAccentColor.value.set(aRgb[0], aRgb[1], aRgb[2]);
      uniforms.uSecondaryColor.value.set(sRgb[0], sRgb[1], sRgb[2]);
      uniforms.uTileSize.value = p.tileSize;
      uniforms.uGap.value = p.gap;
      uniforms.uRoundness.value = p.roundness;
      uniforms.uRotation.value = (p.rotation * Math.PI) / 180;
      uniforms.uWaves.value = p.waves;
      uniforms.uPulse.value = p.pulse;
      uniforms.uLighting.value = encodeLightingMode(p.lighting);
      uniforms.uTilt.value = p.tilt;
      uniforms.uGrain.value = p.grain;
      uniforms.uSoftness.value = p.softness;
      uniforms.uBulge.value = p.bulge;
      uniforms.uGloss.value = p.gloss;
      uniforms.uWaveScale.value = p.waveScale;
      uniforms.uSpeed.value = p.speed;
      uniforms.uShape.value = encodeShapeMode(p.shape);
      uniforms.uPulseSpeed.value = p.pulseSpeed;
      uniforms.uPulseSpacing.value = p.pulseSpacing;
      uniforms.uPulseWidth.value = p.pulseWidth;
      uniforms.uPulseOrigin.value = encodePulseOrigin(p.pulseOrigin);
      uniforms.uBrightness.value = p.brightness;
      uniforms.uZoom.value = p.zoom;
      uniforms.uDepth.value = p.depth;
      uniforms.uFade.value = p.fade;
      uniforms.uOpacity.value = p.opacity;
      uniforms.uHoverEffect.value = encodeHoverEffect(p.hoverEffect);
      uniforms.uMouseEnabled.value = p.mouseInteraction ? 1.0 : 0.0;
      uniforms.uMouseStrength.value = p.mouseStrength;
      uniforms.uMouseRadius.value = p.mouseRadius;
      uniforms.uClickEnabled.value = p.pulseOnClick ? 1.0 : 0.0;
      uniforms.uLightMode.value = p.lightMode ? 1.0 : 0.0;
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;

      if (!prefersReducedMotion) {
        elapsed += dt;
        if (introProgress < 1.0) {
          introProgress = Math.min(1.0, introProgress + dt * 0.95);
        }
        if (uniforms.uClickTime.value < 5.0) {
          uniforms.uClickTime.value += dt;
        }
      } else {
        introProgress = 1.0;
      }

      const damp = 1 - Math.exp(-8.5 * dt);
      currentMouse.x += (targetMouse.x - currentMouse.x) * damp;
      currentMouse.y += (targetMouse.y - currentMouse.y) * damp;
      currentMouse.active += (targetMouse.active - currentMouse.active) * damp;

      syncUniformsFromProps();
      uniforms.uTime.value = elapsed;
      uniforms.uIntro.value = introProgress;
      uniforms.uMouse.value.set(currentMouse.x, currentMouse.y);
      uniforms.uMouseActive.value = currentMouse.active;

      renderer.render(scene, camera);

      if (prefersReducedMotion) return;
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("mouseleave", onPointerLeave);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (fallback) {
    return (
      <div
        aria-hidden="true"
        className={`h-full w-full bg-[radial-gradient(circle_at_30%_45%,rgba(54,207,255,0.22),rgba(22,119,255,0.1)_38%,#071426_76%)] ${className}`}
      />
    );
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      data-testid="acid-squares-canvas"
      className={`h-full w-full ${className}`}
    />
  );
}
