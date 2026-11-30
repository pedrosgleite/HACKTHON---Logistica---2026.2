import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import {
  ARCHITECTURAL_SECTORS,
  DOCK_COORDINATES,
  DOCK_METADATA,
  TICKET_STATUS_META,
} from "../utils/ticketsLogic.ts";
import { computeDockAvailability } from "../utils/gatehouseLogic.ts";
import { useLanguage } from "../i18n.tsx";
import type {
  CameraPresetId,
  DockId,
  GateEntry,
  TripTicket,
} from "../types/logistics.ts";
import { buildArgosArchitecturalComplex } from "./architecturalModels.ts";
import {
  cubicBezier,
  evaluatePacketEnvelope,
  sampleCinematicTour,
  stepSpring,
  type SpringState,
} from "./cinematicMotion.ts";

interface ArgosHubSceneProps {
  tickets: TripTicket[];
  gateEntries: GateEntry[];
  activePreset: CameraPresetId;
  focusedDockId: DockId | null;
  showRoutes: boolean;
  roofCutaway: boolean;
  cinematicTour: boolean;
  onStopCinematicTour: () => void;
  onSelectSector: (sectorId: CameraPresetId, dockId?: DockId) => void;
}

// Subtle Apple/Awwwards architectural vignette + gentle peripheral depth softening (hardware GPU only)
const CinematicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1440, 900) },
    uVignetteStrength: { value: 0.24 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uVignetteStrength;
    varying vec2 vUv;

    void main() {
      vec2 centered = vUv - 0.5;
      float radial = length(centered);

      // Subtle peripheral depth-of-field edge blur (preserves razor-sharp center subject)
      float edgeBlur = smoothstep(0.36, 0.78, radial) * 1.15;
      vec2 texel = edgeBlur / uResolution;

      vec4 base = texture2D(tDiffuse, vUv);
      vec4 blurred = (
        base * 0.4 +
        texture2D(tDiffuse, vUv + vec2(texel.x, texel.y)) * 0.15 +
        texture2D(tDiffuse, vUv + vec2(-texel.x, texel.y)) * 0.15 +
        texture2D(tDiffuse, vUv + vec2(texel.x, -texel.y)) * 0.15 +
        texture2D(tDiffuse, vUv + vec2(-texel.x, -texel.y)) * 0.15
      );
      vec3 col = mix(base.rgb, blurred.rgb, clamp(edgeBlur * 0.45, 0.0, 0.55));

      // Refined cool-navy cinematic vignette
      float vig = smoothstep(0.42, 0.92, radial) * uVignetteStrength;
      col *= (1.0 - vig);

      gl_FragColor = vec4(col, base.a);
    }
  `,
};

// Module-scope pre-allocated scratch helpers (zero GC inside render loop)
const _posVec = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _packetPos = new THREE.Vector3();
const _packetMat4 = new THREE.Matrix4();
const _packetQuat = new THREE.Quaternion();
const _packetScale = new THREE.Vector3(1, 1, 1);
const _tourPos = { x: 0, y: 0, z: 0 };
const _tourTarget = { x: 0, y: 0, z: 0 };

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

export function ArgosHubScene({
  tickets,
  gateEntries,
  activePreset,
  focusedDockId,
  showRoutes,
  roofCutaway,
  cinematicTour,
  onStopCinematicTour,
  onSelectSector,
}: ArgosHubSceneProps) {
  const { t } = useLanguage();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Store reactive React props in refs so WebGLRenderer mounts ONCE and never resets
  const stateRef = useRef({
    tickets,
    gateEntries,
    showRoutes,
    roofCutaway,
    cinematicTour,
    onStopCinematicTour,
    onSelectSector,
  });
  stateRef.current = {
    tickets,
    gateEntries,
    showRoutes,
    roofCutaway,
    cinematicTour,
    onStopCinematicTour,
    onSelectSector,
  };

  // Timed cubic-bezier camera transition state
  const cameraTransitionRef = useRef({
    active: false,
    startPos: new THREE.Vector3(-26, 30, 62),
    endPos: new THREE.Vector3(-26, 30, 62),
    startTarget: new THREE.Vector3(-4.5, 3.0, 1.0),
    endTarget: new THREE.Vector3(-4.5, 3.0, 1.0),
    elapsed: 0,
    duration: 1.45,
    needsCaptureStart: false,
  });

  // Update smooth cubic-bezier camera goal whenever preset or focused dock changes
  useEffect(() => {
    const tr = cameraTransitionRef.current;
    if (focusedDockId) {
      const [dx, , dz] = DOCK_COORDINATES[focusedDockId];
      tr.endPos.set(dx + 7.5, 11.5, dz + 15.5);
      tr.endTarget.set(dx, 3.4, dz - 3.5);
      tr.elapsed = 0;
      tr.duration = 1.35;
      tr.needsCaptureStart = true;
      tr.active = true;
      return;
    }
    const sector = ARCHITECTURAL_SECTORS.find(
      (s) => s.presetId === activePreset,
    );
    if (sector) {
      tr.endPos.set(...sector.cameraPos);
      tr.endTarget.set(...sector.cameraTarget);
      tr.elapsed = 0;
      tr.duration = 1.45;
      tr.needsCaptureStart = true;
      tr.active = true;
    }
  }, [activePreset, focusedDockId]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglError(
        t("Não foi possível inicializar o contexto WebGL 3D neste navegador."),
      );
      return;
    }

    const initW = container.clientWidth || window.innerWidth;
    const initH = container.clientHeight || window.innerHeight;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.78;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(initW, initH);

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x071426);
    scene.fog = new THREE.FogExp2(0x071426, 0.0082);

    // Subtle Studio PBR IBL (low intensity keeps dark twilight contrast without washing out concrete/roofs)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.24;
    pmremGenerator.dispose();

    // Perspective camera framed on all 10 Refrigerated Docks (7 Coleta + 3 Entrega), Factory & Gatehouse
    const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.5, 380);
    camera.position.set(-26, 30, 62);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.055;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.minDistance = 12;
    controls.maxDistance = 128;
    controls.target.set(-4.5, 3.0, 1.0);
    controls.update();

    // Cancel scripted camera fly-to or tour whenever the user manually orbits
    const onControlStart = () => {
      cameraTransitionRef.current.active = false;
      if (stateRef.current.cinematicTour) {
        stateRef.current.onStopCinematicTour();
      }
    };
    controls.addEventListener("start", onControlStart);

    // --- Balanced Architectural Twilight Studio Lighting Rig ---
    // 1. Soft Atmospheric Sky/Ground Hemisphere Fill
    const hemiLight = new THREE.HemisphereLight(0x5c8ab5, 0x050e1c, 0.34);
    hemiLight.position.set(0, 65, 0);
    scene.add(hemiLight);

    // 2. Controlled Warm Key Sun with Crisp Soft Shadows (2048px on hardware GPU)
    const keyLight = new THREE.DirectionalLight(0xe8dfd0, 1.05);
    keyLight.position.set(44, 60, 38);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.radius = 3.5;
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = 175;
    const d = 58;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.022;
    scene.add(keyLight);

    // 3. Subtle Cool Cyan Rim Backlight sculpting architectural rooflines
    const rimLight = new THREE.DirectionalLight(0x36cfff, 0.38);
    rimLight.position.set(-54, 30, -40);
    scene.add(rimLight);

    // 4. Gentle Architectural Wing Accent Lights (Coleta Cyan-Blue + Entrega Cryo-Mint)
    const coletaWingLight = new THREE.PointLight(0x5ec6f5, 2.6, 34, 1.8);
    coletaWingLight.position.set(-18.5, 11.5, 2);
    scene.add(coletaWingLight);

    const entregaWingLight = new THREE.PointLight(0x5cdba8, 2.4, 28, 1.8);
    entregaWingLight.position.set(14.5, 11.5, 2);
    scene.add(entregaWingLight);

    // Build Procedural 9-Dock Refrigerated Logistics Complex
    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const hub = buildArgosArchitecturalComplex(maxAnisotropy, isSoftwareGl, t);
    scene.add(hub.root);

    // Subtle Cinematic Post-Processing Pipeline (Hardware GPU only; bypassed cleanly on software WebGL)
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let gradePass: ShaderPass | null = null;

    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));

      // Ultra-discreet bloom: threshold 1.15 ensures walls/concrete/roofs NEVER glow
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.floor(initW / 2), Math.floor(initH / 2)),
        0.14,
        0.32,
        1.15,
      );
      composer.addPass(bloomPass);

      gradePass = new ShaderPass(CinematicGradeShader);
      gradePass.uniforms.uResolution.value.set(initW, initH);
      composer.addPass(gradePass);

      composer.addPass(new OutputPass());
      renderer.compile(scene, camera);
    }

    // Raycasting on dedicated sector/dock hitboxes only
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hub.interactables, false);
      if (hits.length > 0) {
        const { sectorId, dockId } = hits[0].object.userData as {
          sectorId?: CameraPresetId;
          dockId?: DockId;
        };
        if (sectorId) {
          stateRef.current.onSelectSector(sectorId, dockId);
        }
      }
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(t("Contexto WebGL suspenso temporariamente."));
    };
    const onContextRestored = () => {
      setWebglError(null);
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);
    renderer.domElement.addEventListener(
      "webglcontextrestored",
      onContextRestored,
    );

    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) {
        composer.setSize(w, h);
      }
      if (bloomPass) {
        bloomPass.resolution.set(Math.floor(w / 2), Math.floor(h / 2));
      }
      if (gradePass) {
        gradePass.uniforms.uResolution.value.set(w, h);
      }
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Pre-allocated spring physics states (zero GC in loop)
    const cutawaySpring: SpringState = { value: 0, velocity: 0 };
    const barrierSpring: SpringState = { value: 0, velocity: 0 };
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let tourClock = 0;

    // Software WebGL GPU-fence pacing (per Three.js skill)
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

    const syncDockState = () => {
      const currentTickets = stateRef.current.tickets;
      const currentGates = stateRef.current.gateEntries;
      const dockOccupancy = computeDockAvailability(
        currentTickets,
        currentGates,
      );

      for (let i = 0; i < dockOccupancy.length; i++) {
        const info = dockOccupancy[i];
        const dockId = info.dockId;
        const occupied = !info.available;

        // Strictly show a truck parked in the dock ONLY when occupied; free docks remain empty
        const truckGroup = hub.dockTrucks[dockId];
        if (truckGroup) {
          truckGroup.visible = occupied;
        }

        const mat = hub.dockBeacons[dockId];
        if (!mat) continue;

        const defaultIdleHex =
          DOCK_METADATA[dockId].operation === "coleta" ? "#193a59" : "#14443c";

        if (!occupied) {
          mat.color.set(defaultIdleHex);
          mat.emissive.set(defaultIdleHex);
          mat.emissiveIntensity = 0.3;
          continue;
        }

        const activeTicket = currentTickets.find(
          (t) =>
            t.dockId === dockId &&
            (t.status === "carregando" || t.status === "agendado"),
        );
        const activeGate = currentGates.find(
          (g) =>
            g.assignedDockId === dockId &&
            (g.status === "chamado_doca" || g.status === "encostado"),
        );

        if (activeTicket) {
          const hex = TICKET_STATUS_META[activeTicket.status].hex;
          mat.color.set(hex);
          mat.emissive.set(hex);
          mat.emissiveIntensity = 0.95;
        } else if (activeGate) {
          const hex =
            activeGate.status === "chamado_doca" ? "#60A5FA" : "#22C55E";
          mat.color.set(hex);
          mat.emissive.set(hex);
          mat.emissiveIntensity = 0.95;
        }
      }
    };

    // Sync initial docked truck presence immediately before first render frame
    syncDockState();

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      const {
        showRoutes: routesOn,
        roofCutaway: cutawayOn,
        cinematicTour: tourOn,
      } = stateRef.current;

      // 1. Cinematic Camera Choreography (Tour mode OR Timed Cubic-Bezier Preset Fly-To)
      const tr = cameraTransitionRef.current;
      if (tourOn) {
        tr.active = false;
        tourClock += dt;
        sampleCinematicTour(tourClock, _tourPos, _tourTarget);
        const alpha = 1 - Math.exp(-3.6 * dt);
        camera.position.lerp(
          _posVec.set(_tourPos.x, _tourPos.y, _tourPos.z),
          alpha,
        );
        controls.target.lerp(
          _lookTarget.set(_tourTarget.x, _tourTarget.y, _tourTarget.z),
          alpha,
        );
      } else if (tr.active) {
        if (tr.needsCaptureStart) {
          tr.startPos.copy(camera.position);
          tr.startTarget.copy(controls.target);
          tr.needsCaptureStart = false;
        }
        tr.elapsed += dt;
        const rawT = Math.min(1, tr.elapsed / tr.duration);
        // Apple-keynote cubic-bezier easing (0.22, 1, 0.36, 1) with subtle parabolic dolly arc
        const e = cubicBezier(rawT, 0.22, 1.0, 0.36, 1.0);
        const arcLift = Math.sin(rawT * Math.PI) * 1.6;

        camera.position.lerpVectors(tr.startPos, tr.endPos, e);
        camera.position.y += arcLift;
        controls.target.lerpVectors(tr.startTarget, tr.endTarget, e);

        if (rawT >= 1) {
          camera.position.copy(tr.endPos);
          controls.target.copy(tr.endTarget);
          tr.active = false;
        }
      }

      controls.update();

      // 2. Organic Second-Order Spring Roof Cutaway Lift
      const cutawayVal = stepSpring(
        cutawaySpring,
        cutawayOn ? 1 : 0,
        68,
        15.5,
        dt,
      );
      const clampedCutaway = Math.max(0, cutawayVal);
      hub.cutawayRoofs.forEach((roof) => {
        roof.position.y = clampedCutaway * 7.6;
        roof.visible = clampedCutaway < 0.96;
      });

      // 3. Smoothly Rotating Rooftop Chiller Condenser Fans (10 Refrigerated Units)
      for (let i = 0; i < hub.chillerFans.length; i++) {
        hub.chillerFans[i].rotation.y =
          elapsed * (2.6 + (i % 3) * 0.32) + i * 0.7;
      }

      // 5. Subtle Grounded Cold-Air Mist Breathing at Refrigerated Dock Seals
      for (let i = 0; i < hub.coldMistPlumes.length; i++) {
        const p = hub.coldMistPlumes[i];
        const wave = Math.sin(elapsed * 0.75 + p.phase);
        const drift = Math.cos(elapsed * 0.52 + p.phase);
        p.mesh.position.x = p.baseX + wave * 0.28;
        p.mesh.position.z = p.baseZ + drift * 0.34;
        const s = 0.92 + 0.14 * wave;
        p.mesh.scale.set(s, s, 1);
      }

      // 6. Organic Eased Telemetry Flow Pulses (Anticipation Scale-In & Graceful Fade-Out)
      hub.routeGroup.visible = routesOn;
      if (routesOn) {
        let idx = 0;
        const { curves, countPerCurve, mesh } = hub.routePackets;
        for (let c = 0; c < curves.length; c++) {
          const curve = curves[c];
          for (let p = 0; p < countPerCurve; p++) {
            const rawPhase = (elapsed * 0.2 + p / countPerCurve + c * 0.19) % 1;
            const { easedT, scale } = evaluatePacketEnvelope(rawPhase);
            curve.getPointAt(easedT, _packetPos);
            _packetScale.set(scale, scale, scale);
            _packetMat4.compose(_packetPos, _packetQuat, _packetScale);
            mesh.setMatrixAt(idx++, _packetMat4);
          }
        }
        mesh.instanceMatrix.needsUpdate = true;
      }

      syncDockState();

      // 8. Second-Order Spring Portaria Barrier Arm & Live Beacon
      const gates = stateRef.current.gateEntries;
      const hasCalledToDock = gates.some((g) => g.status === "chamado_doca");
      const hasWaitingWhatsApp = gates.some(
        (g) => g.status === "aguardando_whatsapp",
      );
      const targetBarrierAngle = hasCalledToDock ? -Math.PI * 0.44 : 0;
      const barrierAngle = stepSpring(
        barrierSpring,
        targetBarrierAngle,
        58,
        13.5,
        dt,
      );
      hub.gateBarrierPivot.rotation.z = barrierAngle;

      const gateHex = hasCalledToDock
        ? "#22C55E"
        : hasWaitingWhatsApp
          ? "#F59E0B"
          : "#36CFFF";
      hub.gateBeaconMat.color.set(gateHex);
      hub.gateBeaconMat.emissive.set(gateHex);

      // Render via Composer (Hardware GPU with discreet bloom + vignette) or direct renderer (Software WebGL)
      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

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
      controls.removeEventListener("start", onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener(
        "webglcontextlost",
        onContextLost,
      );
      renderer.domElement.removeEventListener(
        "webglcontextrestored",
        onContextRestored,
      );

      composer?.dispose();
      hub.disposables.geometries.forEach((g) => g.dispose());
      hub.disposables.materials.forEach((m) => m.dispose());
      hub.disposables.textures.forEach((t) => t.dispose());
      envTarget.dispose();
      renderer.dispose();
    };
  }, [t]);

  if (webglError) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#071426] p-8 text-center">
        <div className="max-w-md rounded-2xl border border-[#36CFFF]/20 bg-[#102A43] p-6">
          <h2 className="font-display text-lg font-semibold text-[#F4F7FB]">
            {t("Visualizador 3D Indisponível")}
          </h2>
          <p className="mt-2 text-sm text-[#B7CCE0]">{webglError}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      data-testid="argos-3d-canvas"
      className="h-full w-full cursor-grab active:cursor-grabbing"
      aria-label={t("Modelo arquitetônico 3D interativo com 10 docas refrigeradas (7 de coleta e 3 de entrega)")}
    />
  );
}
