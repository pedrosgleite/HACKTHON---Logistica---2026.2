import * as THREE from 'three';
import { DOCK_COORDINATES, DOCK_IDS, DOCK_METADATA } from '../utils/ticketsLogic.ts';
import type { DockId } from '../types/logistics.ts';
import {
  createAsphaltYardTexture,
  createBuildingFasciaSignTexture,
  createCladdingTextures,
  createColdVaporTexture,
  createConcreteTexture,
  createContactShadowTexture,
  createDockSignTexture,
  createSolarPanelTexture,
} from './textures.ts';

export interface ColdMistPlume {
  mesh: THREE.Mesh;
  baseX: number;
  baseZ: number;
  phase: number;
}

export interface ArchitecturalSceneHandles {
  root: THREE.Group;
  cutawayRoofs: THREE.Object3D[];
  chillerFans: THREE.Object3D[];
  coldMistPlumes: ColdMistPlume[];
  dockBeacons: Record<DockId, THREE.MeshStandardMaterial>;
  dockTrucks: Record<DockId, THREE.Group>;
  gateBarrierPivot: THREE.Group;
  gateBeaconMat: THREE.MeshStandardMaterial;
  routeGroup: THREE.Group;
  routePackets: {
    mesh: THREE.InstancedMesh;
    curves: THREE.CatmullRomCurve3[];
    countPerCurve: number;
  };
  interactables: THREE.Object3D[];
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
}

export function buildArgosArchitecturalComplex(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  translate: (source: string) => string,
): ArchitecturalSceneHandles {
  const root = new THREE.Group();
  const cutawayRoofs: THREE.Object3D[] = [];
  const chillerFans: THREE.Object3D[] = [];
  const coldMistPlumes: ColdMistPlume[] = [];
  const interactables: THREE.Object3D[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  // --- Procedural PBR Textures ---
  const asphalt = createAsphaltYardTexture(maxAnisotropy);
  trackTex(asphalt.map);
  trackTex(asphalt.bumpMap);

  const cladding = createCladdingTextures(maxAnisotropy);
  trackTex(cladding.map);
  trackTex(cladding.bumpMap);

  const concreteTex = trackTex(createConcreteTexture(maxAnisotropy));
  const solarTex = trackTex(createSolarPanelTexture(maxAnisotropy));
  const contactShadowTex = trackTex(createContactShadowTexture());
  const coldVaporTex = trackTex(createColdVaporTexture());

  // --- Calibrated PBR Architectural Materials (distinct roughness & metalness contrast) ---
  const matGround = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x050e1c,
      roughness: 0.96,
      metalness: 0.02,
      envMapIntensity: 0.16,
    }),
  );
  const matAsphalt = trackMat(
    new THREE.MeshStandardMaterial({
      map: asphalt.map,
      bumpMap: asphalt.bumpMap,
      bumpScale: 0.08,
      roughness: 0.88,
      metalness: 0.05,
      envMapIntensity: 0.42,
    }),
  );
  const matConcrete = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6f8296,
      map: concreteTex,
      roughness: 0.88,
      metalness: 0.04,
      envMapIntensity: 0.25,
    }),
  );
  const matCladding = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xaabbd0,
      map: cladding.map,
      bumpMap: cladding.bumpMap,
      bumpScale: 0.06,
      roughness: 0.48,
      metalness: 0.22,
      clearcoat: 0.14,
      clearcoatRoughness: 0.42,
      envMapIntensity: 0.35,
    }),
  );
  const matNavySteel = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0e243b,
      roughness: 0.36,
      metalness: 0.72,
      envMapIntensity: 0.72,
    }),
  );
  const matDarkSteel = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x071422,
      roughness: 0.52,
      metalness: 0.62,
      envMapIntensity: 0.5,
    }),
  );
  const matThermalShelter = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0a1320,
      roughness: 0.92,
      metalness: 0.05,
    }),
  );
  const matBrushedAlum = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9ab0c7,
      roughness: 0.28,
      metalness: 0.82,
      envMapIntensity: 0.72,
    }),
  );
  const matRoofMembrane = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7c8fa6,
      roughness: 0.86,
      metalness: 0.06,
      envMapIntensity: 0.22,
    }),
  );
  const matGlass = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x5fb8de,
      roughness: 0.1,
      metalness: 0.12,
      transmission: isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: isSoftwareGl ? 0.34 : 0.88,
      ior: 1.52,
      clearcoat: 0.8,
      clearcoatRoughness: 0.12,
      depthWrite: false,
    }),
  );
  const matCyanGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2fb9e6,
      emissive: 0x25a9d6,
      emissiveIntensity: 0.95,
      roughness: 0.24,
      metalness: 0.25,
    }),
  );
  const matEmeraldGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2bbf8a,
      emissive: 0x1ea876,
      emissiveIntensity: 0.92,
      roughness: 0.24,
      metalness: 0.25,
    }),
  );
  const matCryoDownlight = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb8dcf0,
      emissive: 0x90cbe8,
      emissiveIntensity: 0.82,
      roughness: 0.22,
    }),
  );
  const matAzureAccent = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1677ff,
      emissive: 0x0e4bb8,
      emissiveIntensity: 0.42,
      roughness: 0.28,
      metalness: 0.55,
    }),
  );
  const matSolar = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: solarTex,
      roughness: 0.14,
      metalness: 0.68,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    }),
  );
  const matProduceGreen = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2c8a5a,
      roughness: 0.84,
      metalness: 0.02,
    }),
  );
  const matCrateAmber = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4872c,
      roughness: 0.78,
      metalness: 0.04,
    }),
  );
  const matContactShadow = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  );
  const matColdMist = trackMat(
    new THREE.MeshBasicMaterial({
      map: coldVaporTex,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const matBayLine = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x36cfff,
      transparent: true,
      opacity: 0.42,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const matBayLineEntrega = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.46,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  // Helper to register clickable architectural sector hitbox
  const addSectorHitbox = (
    sectorId: string,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
  ) => {
    const box = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w, h, d)),
      trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    box.position.set(x, y, z);
    box.userData = { sectorId };
    root.add(box);
    interactables.push(box);
  };

  // Helper to construct a composite rooftop industrial chiller unit with 2 rotating fan rotors
  const chillerBaseGeo = trackGeo(new THREE.BoxGeometry(3.0, 1.35, 2.2));
  const chillerShroudGeo = trackGeo(new THREE.CylinderGeometry(0.68, 0.72, 0.28, 18));
  const chillerBladeGeo = trackGeo(new THREE.BoxGeometry(1.12, 0.05, 0.18));
  const chillerHubGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.14, 10));
  const chillerPipeGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 2.4, 10));

  const createChillerUnit = (accentMat: THREE.Material): THREE.Group => {
    const chiller = new THREE.Group();
    const body = new THREE.Mesh(chillerBaseGeo, matBrushedAlum);
    body.position.y = 0.68;
    body.castShadow = true;
    body.receiveShadow = true;
    chiller.add(body);

    for (const fx of [-0.72, 0.72]) {
      const shroud = new THREE.Mesh(chillerShroudGeo, matDarkSteel);
      shroud.position.set(fx, 1.46, 0);
      chiller.add(shroud);

      const rotor = new THREE.Group();
      rotor.position.set(fx, 1.56, 0);

      const hub = new THREE.Mesh(chillerHubGeo, matBrushedAlum);
      rotor.add(hub);

      const bladeA = new THREE.Mesh(chillerBladeGeo, matBrushedAlum);
      rotor.add(bladeA);

      const bladeB = new THREE.Mesh(chillerBladeGeo, matBrushedAlum);
      bladeB.rotation.y = Math.PI / 2;
      rotor.add(bladeB);

      chiller.add(rotor);
      chillerFans.push(rotor);
    }

    const pipe = new THREE.Mesh(chillerPipeGeo, accentMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, 0.52, 1.2);
    chiller.add(pipe);

    return chiller;
  };

  // Shared refrigerated dock bay geometries
  const dockBeacons = {} as Record<DockId, THREE.MeshStandardMaterial>;
  const doorGeo = trackGeo(new THREE.BoxGeometry(3.05, 4.05, 0.2));
  const shelterTopGeo = trackGeo(new THREE.BoxGeometry(3.65, 0.42, 0.55));
  const shelterSideGeo = trackGeo(new THREE.BoxGeometry(0.32, 4.35, 0.55));
  const bumperGeo = trackGeo(new THREE.BoxGeometry(0.3, 1.08, 0.36));
  const pierGeo = trackGeo(new THREE.BoxGeometry(1.15, 4.85, 0.58));
  const signGeo = trackGeo(new THREE.PlaneGeometry(2.75, 1.1));
  const beaconGeo = trackGeo(new THREE.BoxGeometry(2.85, 0.16, 0.24));
  const downlightGeo = trackGeo(new THREE.BoxGeometry(2.2, 0.08, 0.26));
  const mistGeo = trackGeo(new THREE.PlaneGeometry(3.4, 2.2));
  const bayStripeGeo = trackGeo(new THREE.PlaneGeometry(0.14, 7.6));

  const buildRefrigeratedDockBay = (
    parent: THREE.Group,
    dockId: DockId,
    localX: number,
    frontZ: number,
    sectorId: 'cold_docks' | 'sorting',
  ) => {
    const meta = DOCK_METADATA[dockId];
    const isColeta = meta.operation === 'coleta';

    // Structural steel pier left of dock
    const pier = new THREE.Mesh(pierGeo, matNavySteel);
    pier.position.set(localX - 2.35, 3.52, frontZ + 0.05);
    pier.castShadow = true;
    parent.add(pier);

    // Insulated sectional aluminum cold-room door
    const door = new THREE.Mesh(doorGeo, matBrushedAlum);
    door.position.set(localX, 3.12, frontZ - 0.08);
    parent.add(door);

    // Inflatable refrigerated thermal dock shelter cushions (top + left + right)
    const shelterTop = new THREE.Mesh(shelterTopGeo, matThermalShelter);
    shelterTop.position.set(localX, 5.2, frontZ + 0.24);
    parent.add(shelterTop);

    const shelterLeft = new THREE.Mesh(shelterSideGeo, matThermalShelter);
    shelterLeft.position.set(localX - 1.66, 3.12, frontZ + 0.24);
    parent.add(shelterLeft);

    const shelterRight = new THREE.Mesh(shelterSideGeo, matThermalShelter);
    shelterRight.position.set(localX + 1.66, 3.12, frontZ + 0.24);
    parent.add(shelterRight);

    // Heavy-duty rubber dock bumpers
    const bLeft = new THREE.Mesh(bumperGeo, matDarkSteel);
    bLeft.position.set(localX - 1.48, 1.32, frontZ + 0.44);
    parent.add(bLeft);

    const bRight = new THREE.Mesh(bumperGeo, matDarkSteel);
    bRight.position.set(localX + 1.48, 1.32, frontZ + 0.44);
    parent.add(bRight);

    // Subtle overhead cryo-white dock bay downlight
    const downlight = new THREE.Mesh(downlightGeo, matCryoDownlight);
    downlight.position.set(localX, 5.74, frontZ + 1.15);
    parent.add(downlight);

    // High-contrast Dock Number + COLETA/ENTREGA · FRIA sign plate
    const signTex = trackTex(
      createDockSignTexture(dockId, meta.operation, maxAnisotropy, translate),
    );
    const signMat = trackMat(new THREE.MeshBasicMaterial({ map: signTex }));
    const sign = new THREE.Mesh(signGeo, signMat);
    sign.position.set(localX, 7.05, frontZ + 0.34);
    parent.add(sign);

    // Dynamic status beacon bar per dock
    const defaultColor = isColeta ? 0x36cfff : 0x34d399;
    const beaconMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: defaultColor,
        emissive: defaultColor,
        emissiveIntensity: 1.35,
        roughness: 0.22,
        metalness: 0.3,
      }),
    );
    dockBeacons[dockId] = beaconMat;
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.set(localX, 5.56, frontZ + 0.36);
    parent.add(beacon);

    // Grounded subtle refrigerated cold-air mist near threshold
    const worldDock = DOCK_COORDINATES[dockId];
    const mist = new THREE.Mesh(mistGeo, matColdMist);
    mist.rotation.x = -Math.PI / 2;
    mist.position.set(worldDock[0], 0.24, -4.1);
    root.add(mist);
    coldMistPlumes.push({
      mesh: mist,
      baseX: worldDock[0],
      baseZ: -4.1,
      phase: DOCK_IDS.indexOf(dockId) * 0.85,
    });

    // Crisp floor parking guide stripe on concrete apron
    const stripeMat = isColeta ? matBayLine : matBayLineEntrega;
    const guideL = new THREE.Mesh(bayStripeGeo, stripeMat);
    guideL.rotation.x = -Math.PI / 2;
    guideL.position.set(worldDock[0] - 2.15, 0.21, -0.6);
    root.add(guideL);

    // Clickable dock hitbox
    const dockHitbox = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.3, 6.4, 4.6)),
      trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    dockHitbox.position.set(worldDock[0], 3.2, -4.5);
    dockHitbox.userData = { sectorId, dockId };
    root.add(dockHitbox);
    interactables.push(dockHitbox);
  };

  // =========================================================================
  // 1. ARCHITECTURAL BASE PLANE, EXPANDED YARD & CONTINUOUS 9-DOCK APRON
  // =========================================================================
  const outerGround = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(360, 64)), matGround);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = 0;
  outerGround.receiveShadow = true;
  root.add(outerGround);

  // Subtle architectural contour rings
  const ringMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x1677ff,
      transparent: true,
      opacity: 0.1,
      side: THREE.DoubleSide,
    }),
  );
  for (const radius of [64, 84, 108]) {
    const ring = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(radius, radius + 0.2, 72)),
      ringMat,
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.015;
    root.add(ring);
  }

  // Expanded asphalt maneuver yard deck
  const yardSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(106, 0.14, 68)), matAsphalt);
  yardSlab.position.set(-4.5, 0.07, 5);
  yardSlab.receiveShadow = true;
  root.add(yardSlab);

  // Continuous concrete loading apron spanning all 10 refrigerated docks (7 Coleta + 3 Entrega)
  const dockApron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(65, 0.18, 9.6)), matConcrete);
  dockApron.position.set(-6.0, 0.09, -0.5);
  dockApron.receiveShadow = true;
  root.add(dockApron);

  // =========================================================================
  // 2. SETOR A — GALPÃO FRIGORÍFICO (7 DOCAS DE COLETA REFRIGERADAS: DOCA-01..07)
  // =========================================================================
  const coldHallGroup = new THREE.Group();
  coldHallGroup.position.set(-18.5, 0.14, -13);

  const coldPlinth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(36.6, 1.1, 16.5)),
    matConcrete,
  );
  coldPlinth.position.set(0, 0.55, 0);
  coldPlinth.castShadow = true;
  coldPlinth.receiveShadow = true;
  coldHallGroup.add(coldPlinth);

  // Insulated walls (open top so Roof Cutaway reveals interior cold racks)
  const backWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(36.2, 8.2, 0.5)),
    matCladding,
  );
  backWall.position.set(0, 5.2, -7.8);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  coldHallGroup.add(backWall);

  const leftWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.5, 8.2, 16)),
    matCladding,
  );
  leftWall.position.set(-17.85, 5.2, 0);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  coldHallGroup.add(leftWall);

  const rightWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.5, 8.2, 16)),
    matCladding,
  );
  rightWall.position.set(17.85, 5.2, 0);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  coldHallGroup.add(rightWall);

  // Front transom above the 7 Coleta docks
  const frontTransom = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(36.2, 3.6, 0.55)),
    matCladding,
  );
  frontTransom.position.set(0, 7.65, 7.8);
  frontTransom.castShadow = true;
  coldHallGroup.add(frontTransom);

  // Right-end structural pier closing DOCA-07 bay
  const endPierColeta = new THREE.Mesh(pierGeo, matNavySteel);
  endPierColeta.position.set(16.75, 3.52, 7.85);
  endPierColeta.castShadow = true;
  coldHallGroup.add(endPierColeta);

  // Architectural fascia sign on Galpão Coleta (cleanly framed between dock signs y=7.60 and roof deck y=9.37)
  const coletaFasciaBack = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(13.6, 1.44, 0.14)),
    matNavySteel,
  );
  coletaFasciaBack.position.set(0, 8.48, 8.11);
  coldHallGroup.add(coletaFasciaBack);

  const coletaFasciaTex = trackTex(
    createBuildingFasciaSignTexture(
      translate('GALPÃO FRIGORÍFICO'),
      translate('7 DOCAS DE COLETA · REFRIGERADAS (1°C a 8°C)'),
      '#36CFFF',
      maxAnisotropy,
    ),
  );
  const coletaFascia = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(13.3, 1.32)),
    trackMat(new THREE.MeshBasicMaterial({ map: coletaFasciaTex })),
  );
  coletaFascia.position.set(0, 8.48, 8.19);
  coldHallGroup.add(coletaFascia);

  // Cantilevered weather canopy above 7 Coleta docks
  const dockCanopy = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(36.8, 0.34, 3.3)),
    matNavySteel,
  );
  dockCanopy.position.set(0, 5.98, 9.25);
  dockCanopy.castShadow = true;
  coldHallGroup.add(dockCanopy);

  const canopyTrim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(36.8, 0.14, 0.16)),
    matCyanGlow,
  );
  canopyTrim.position.set(0, 5.98, 10.92);
  coldHallGroup.add(canopyTrim);

  // Interior cold-storage shelving racks & produce pallets
  const interiorFloor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(34.8, 0.1, 14.8)),
    matConcrete,
  );
  interiorFloor.position.set(0, 1.15, 0);
  coldHallGroup.add(interiorFloor);

  const rackFrameGeo = trackGeo(new THREE.BoxGeometry(0.18, 4.6, 0.18));
  const palletGeo = trackGeo(new THREE.BoxGeometry(1.9, 0.9, 1.35));
  for (let aisle = -1; aisle <= 1; aisle++) {
    const zRow = aisle * 4.2 - 1.2;
    for (let col = -13.8; col <= 13.8; col += 4.6) {
      const post = new THREE.Mesh(rackFrameGeo, matAzureAccent);
      post.position.set(col, 3.45, zRow);
      coldHallGroup.add(post);

      const palletLower = new THREE.Mesh(
        palletGeo,
        Math.abs(Math.round(col) + aisle) % 2 === 0 ? matProduceGreen : matCrateAmber,
      );
      palletLower.position.set(col + 1.0, 1.75, zRow);
      coldHallGroup.add(palletLower);

      const palletUpper = new THREE.Mesh(
        palletGeo,
        Math.abs(Math.round(col)) % 2 === 0 ? matCrateAmber : matProduceGreen,
      );
      palletUpper.position.set(col + 1.0, 3.35, zRow);
      coldHallGroup.add(palletUpper);
    }
  }

  // Removable Cold-Storage Roof Assembly + 7 Active Industrial Chillers (1 per Coleta dock)
  const coldRoofGroup = new THREE.Group();
  const roofDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(37.4, 0.55, 17.2)),
    matRoofMembrane,
  );
  roofDeck.position.set(0, 9.65, 0);
  roofDeck.castShadow = true;
  roofDeck.receiveShadow = true;
  coldRoofGroup.add(roofDeck);

  const roofParapet = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(37.6, 0.8, 0.38)),
    matNavySteel,
  );
  roofParapet.position.set(0, 10.0, 8.5);
  coldRoofGroup.add(roofParapet);

  for (let i = 0; i < 7; i++) {
    const cx = -14.4 + i * 4.8;
    const chiller = createChillerUnit(matCyanGlow);
    chiller.position.set(cx, 9.92, -2.5);
    coldRoofGroup.add(chiller);
  }

  coldHallGroup.add(coldRoofGroup);
  cutawayRoofs.push(coldRoofGroup);

  // Build 7 Refrigerated Coleta Dock Bays (DOCA-01 .. DOCA-07)
  (
    ['DOCA-01', 'DOCA-02', 'DOCA-03', 'DOCA-04', 'DOCA-05', 'DOCA-06', 'DOCA-07'] as DockId[]
  ).forEach((dockId, idx) => {
    const localX = -14.4 + idx * 4.8;
    buildRefrigeratedDockBay(coldHallGroup, dockId, localX, 7.8, 'cold_docks');
  });

  root.add(coldHallGroup);
  addSectorHitbox('cold_docks', 36.8, 10.5, 17, -18.5, 5.2, -13);

  // =========================================================================
  // 3. SETOR B — FÁBRICA REFRIGERADA (3 DOCAS DE ENTREGA: DOCA-08..10 + TRIAGEM)
  // =========================================================================
  const sortingGroup = new THREE.Group();
  sortingGroup.position.set(14.5, 0.14, -13);

  const sortPlinth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(19.6, 1.1, 16.5)),
    matConcrete,
  );
  sortPlinth.position.y = 0.55;
  sortPlinth.receiveShadow = true;
  sortPlinth.castShadow = true;
  sortingGroup.add(sortPlinth);

  // Insulated Cold-Chain Transfer Bridge linking Galpão (Setor A) and Fábrica (Setor B)
  const bridge = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(9.6, 5.4, 7.6)),
    matNavySteel,
  );
  bridge.position.set(-12.25, 4.1, -1.2);
  bridge.castShadow = true;
  sortingGroup.add(bridge);

  const bridgeAccent = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(9.0, 0.16, 0.16)),
    matCyanGlow,
  );
  bridgeAccent.position.set(-12.25, 6.2, 2.65);
  sortingGroup.add(bridgeAccent);

  // Insulated Side & Back Walls of the Refrigerated Factory
  const sortBackWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(19.2, 8.6, 0.5)),
    matCladding,
  );
  sortBackWall.position.set(0, 5.4, -7.8);
  sortBackWall.castShadow = true;
  sortingGroup.add(sortBackWall);

  const sortLeftWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.5, 8.6, 16.0)),
    matCladding,
  );
  sortLeftWall.position.set(-9.35, 5.4, 0);
  sortLeftWall.castShadow = true;
  sortingGroup.add(sortLeftWall);

  // Right wall glazed curtain panel + steel columns
  const colGeo = trackGeo(new THREE.BoxGeometry(0.45, 8.6, 0.45));
  for (const sz of [-7.6, -2.5, 2.5, 7.6]) {
    const col = new THREE.Mesh(colGeo, matNavySteel);
    col.position.set(9.35, 5.4, sz);
    col.castShadow = true;
    sortingGroup.add(col);
  }

  const sortGlassRight = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.18, 7.4, 15.0)),
    matGlass,
  );
  sortGlassRight.position.set(9.35, 5.0, 0);
  sortGlassRight.renderOrder = 2;
  sortingGroup.add(sortGlassRight);

  // Front Upper Transom + Glazed Mezzanine Ribbon above the 3 Entrega Docks
  const sortFrontTransom = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(19.2, 2.2, 0.55)),
    matCladding,
  );
  sortFrontTransom.position.set(0, 6.9, 7.8);
  sortFrontTransom.castShadow = true;
  sortingGroup.add(sortFrontTransom);

  const sortFrontRibbonGlass = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(18.4, 1.9, 0.18)),
    matGlass,
  );
  sortFrontRibbonGlass.position.set(0, 8.95, 7.82);
  sortFrontRibbonGlass.renderOrder = 2;
  sortingGroup.add(sortFrontRibbonGlass);

  // End pier closing DOCA-09 right side
  const endPierEntrega = new THREE.Mesh(pierGeo, matNavySteel);
  endPierEntrega.position.set(7.15, 3.52, 7.85);
  endPierEntrega.castShadow = true;
  sortingGroup.add(endPierEntrega);

  // Cantilevered weather canopy above 3 Entrega Refrigerated Docks (Emerald Trim)
  const entregaCanopy = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(19.6, 0.34, 3.3)),
    matNavySteel,
  );
  entregaCanopy.position.set(0, 5.98, 9.25);
  entregaCanopy.castShadow = true;
  sortingGroup.add(entregaCanopy);

  const entregaCanopyTrim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(19.6, 0.14, 0.16)),
    matEmeraldGlow,
  );
  entregaCanopyTrim.position.set(0, 5.98, 10.92);
  sortingGroup.add(entregaCanopyTrim);

  // Architectural front cornice bar + integrated fascia sign on Fábrica Entrega
  const entregaCornice = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(19.6, 1.5, 0.36)),
    matNavySteel,
  );
  entregaCornice.position.set(0, 10.45, 7.82);
  entregaCornice.castShadow = true;
  sortingGroup.add(entregaCornice);

  const entregaFasciaTex = trackTex(
    createBuildingFasciaSignTexture(
      translate('FÁBRICA & EXPEDIÇÃO'),
      translate('3 DOCAS DE ENTREGA · REFRIGERADAS (1°C a 6°C)'),
      '#34D399',
      maxAnisotropy,
    ),
  );
  const entregaFascia = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(11.8, 1.32)),
    trackMat(new THREE.MeshBasicMaterial({ map: entregaFasciaTex })),
  );
  entregaFascia.position.set(0, 10.45, 8.03);
  sortingGroup.add(entregaFascia);

  // Interior Factory Sorting Conveyor Lines (visible through right curtain glass & Roof Cutaway)
  const beltGeo = trackGeo(new THREE.BoxGeometry(13.2, 0.35, 1.35));
  for (const bz of [-3.6, 0, 3.6]) {
    const belt = new THREE.Mesh(beltGeo, matDarkSteel);
    belt.position.set(0, 1.85, bz);
    sortingGroup.add(belt);

    const guide = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(13.0, 0.08, 0.14)),
      matEmeraldGlow,
    );
    guide.position.set(0, 2.08, bz);
    sortingGroup.add(guide);

    for (let cx = -5.0; cx <= 5.0; cx += 2.5) {
      const crate = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.92, 0.45, 0.78)),
        Math.round(cx) % 2 === 0 ? matProduceGreen : matCrateAmber,
      );
      crate.position.set(cx, 2.25, bz);
      sortingGroup.add(crate);
    }
  }

  // Sawtooth Architectural Solar Roof + 3 Active Industrial Chillers for Entrega Cold Bays
  const sortRoofGroup = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const rz = -4.8 + i * 4.8;
    const shedSlope = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(19.6, 0.32, 4.9)),
      matNavySteel,
    );
    shedSlope.position.set(0, 10.2, rz);
    shedSlope.rotation.x = 0.22;
    shedSlope.castShadow = true;
    sortRoofGroup.add(shedSlope);

    const solarPanel = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(16.6, 0.12, 3.5)),
      matSolar,
    );
    solarPanel.position.set(0, 10.42, rz);
    solarPanel.rotation.x = 0.22;
    sortRoofGroup.add(solarPanel);
  }

  // 3 Refrigerated Chiller Condensers mounted along rear factory roof deck (1 per Entrega dock)
  for (let i = 0; i < 3; i++) {
    const cx = -4.8 + i * 4.8;
    const chiller = createChillerUnit(matEmeraldGlow);
    chiller.position.set(cx, 10.2, -5.8);
    sortRoofGroup.add(chiller);
  }

  sortingGroup.add(sortRoofGroup);
  cutawayRoofs.push(sortRoofGroup);

  // Build 3 Refrigerated Entrega Dock Bays (DOCA-08 .. DOCA-10)
  (['DOCA-08', 'DOCA-09', 'DOCA-10'] as DockId[]).forEach((dockId, idx) => {
    const localX = -4.8 + idx * 4.8;
    buildRefrigeratedDockBay(sortingGroup, dockId, localX, 7.8, 'sorting');
  });

  root.add(sortingGroup);
  addSectorHitbox('sorting', 20, 11.5, 17, 14.5, 5.5, -13);

  // =========================================================================
  // 4. SETOR C — COMPLEXO AMPLIADO DE PORTARIA LPR & BALANÇA RODOVIÁRIA
  // =========================================================================
  const gateGroup = new THREE.Group();
  gateGroup.position.set(-5, 0.14, 29.5);

  // Expanded dual-lane reinforced weighbridge deck (Entrada + Saída)
  const scaleDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(24.4, 0.24, 8.2)),
    matDarkSteel,
  );
  scaleDeck.position.set(0, 0.12, 0);
  scaleDeck.receiveShadow = true;
  gateGroup.add(scaleDeck);

  // Concrete approach aprons & protective curbs
  const scaleApron = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(27.6, 0.14, 11.4)),
    matConcrete,
  );
  scaleApron.position.set(0, 0.07, 0);
  scaleApron.receiveShadow = true;
  gateGroup.add(scaleApron);

  // Luminous weighbridge lane guides (Entrada left, Saída right)
  const laneGuideGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.06, 9.6));
  for (const gx of [-11.4, -1.2, 1.2, 11.4]) {
    const guide = new THREE.Mesh(laneGuideGeo, matCyanGlow);
    guide.position.set(gx, 0.26, 0);
    gateGroup.add(guide);
  }

  // Monumental cantilevered architectural portal roof canopy
  const archSpan = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(28.8, 1.65, 6.8)),
    matNavySteel,
  );
  archSpan.position.set(0, 8.45, 0);
  archSpan.castShadow = true;
  archSpan.receiveShadow = true;
  gateGroup.add(archSpan);

  // Upper parapet lip on portico roof
  const archRoofCap = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(29.2, 0.28, 7.2)),
    matBrushedAlum,
  );
  archRoofCap.position.set(0, 9.38, 0);
  gateGroup.add(archRoofCap);

  // Front & rear cyan architectural light ribbons along portico fascia
  const archGlowGeo = trackGeo(new THREE.BoxGeometry(27.8, 0.18, 0.18));
  for (const gz of [3.44, -3.44]) {
    const archGlow = new THREE.Mesh(archGlowGeo, matCyanGlow);
    archGlow.position.set(0, 7.72, gz);
    gateGroup.add(archGlow);
  }

  // High-contrast illuminated fascia sign across the enlarged Portaria front
  const gateFasciaTex = trackTex(
    createBuildingFasciaSignTexture(
      translate('PORTARIA ARGOS · CONTROLE LPR'),
      translate('BALANÇA RODOVIÁRIA · ACESSO MONITORADO 24H'),
      '#36CFFF',
      maxAnisotropy,
    ),
  );
  const gateFascia = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(14.8, 1.42)),
    trackMat(new THREE.MeshBasicMaterial({ map: gateFasciaTex })),
  );
  gateFascia.position.set(0, 8.5, 3.45);
  gateGroup.add(gateFascia);

  // 3 monumental reinforced structural pillars (outer piers + central dual-lane divider island)
  const portalPillarGeo = trackGeo(new THREE.BoxGeometry(1.55, 8.2, 3.4));
  const portalPlinthGeo = trackGeo(new THREE.BoxGeometry(2.1, 1.15, 4.4));
  const portalTrimGeo = trackGeo(new THREE.BoxGeometry(0.18, 7.6, 3.55));
  for (const px of [-12.6, 0, 12.6]) {
    const plinth = new THREE.Mesh(portalPlinthGeo, matDarkSteel);
    plinth.position.set(px, 0.58, 0);
    plinth.castShadow = true;
    gateGroup.add(plinth);

    const pillar = new THREE.Mesh(portalPillarGeo, matConcrete);
    pillar.position.set(px, 4.2, 0);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    gateGroup.add(pillar);

    const trim = new THREE.Mesh(portalTrimGeo, matBrushedAlum);
    trim.position.set(px, 4.25, 0);
    gateGroup.add(trim);
  }

  // Expanded Two-Zone Guardhouse / Central de Operação da Portaria (right flank)
  const boothPlinth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(9.2, 0.45, 7.6)),
    matConcrete,
  );
  boothPlinth.position.set(17.8, 0.22, 0);
  boothPlinth.receiveShadow = true;
  gateGroup.add(boothPlinth);

  const booth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(8.2, 5.1, 6.6)),
    matNavySteel,
  );
  booth.position.set(17.8, 2.95, 0);
  booth.castShadow = true;
  booth.receiveShadow = true;
  gateGroup.add(booth);

  // Cantilevered guardhouse architectural roof slab + cyan rim
  const boothRoof = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(9.6, 0.48, 7.8)),
    matBrushedAlum,
  );
  boothRoof.position.set(17.8, 5.65, 0);
  boothRoof.castShadow = true;
  gateGroup.add(boothRoof);

  const boothRoofTrim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(9.65, 0.14, 7.85)),
    matCyanGlow,
  );
  boothRoofTrim.position.set(17.8, 5.42, 0);
  gateGroup.add(boothRoofTrim);

  // Panoramic wraparound observation glass windows + aluminum mullions
  const boothWindow = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(8.42, 2.35, 5.6)),
    matGlass,
  );
  boothWindow.position.set(17.8, 3.65, 0);
  boothWindow.renderOrder = 2;
  gateGroup.add(boothWindow);

  // Guardhouse interior operator desk silhouette (visible through glass)
  const boothDesk = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.6, 1.0, 2.2)),
    matDarkSteel,
  );
  boothDesk.position.set(17.6, 1.45, 0.8);
  gateGroup.add(boothDesk);

  // Dual Overhead ANPR / LPR Cameras over Entrada (left lane) & Saída (right lane)
  const camBodyGeo = trackGeo(new THREE.BoxGeometry(0.92, 0.58, 1.3));
  const camLensGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.22, 0.26, 12));
  const camScanGeo = trackGeo(new THREE.ConeGeometry(2.3, 6.2, 16, 1, true));
  const camScanMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x36cfff,
      transparent: true,
      opacity: 0.11,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );

  for (const cx of [-6.3, 6.3]) {
    const camRig = new THREE.Group();
    camRig.position.set(cx, 7.42, 3.35);
    camRig.rotation.x = 0.44;

    const housing = new THREE.Mesh(camBodyGeo, matBrushedAlum);
    camRig.add(housing);

    const lens = new THREE.Mesh(camLensGeo, matCyanGlow);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0, 0.68);
    camRig.add(lens);

    const scanBeam = new THREE.Mesh(camScanGeo, camScanMat);
    scanBeam.rotation.x = -Math.PI / 2;
    scanBeam.position.set(0, 0, 3.7);
    camRig.add(scanBeam);

    gateGroup.add(camRig);
  }

  // Prominent rooftop Portaria status beacon bar
  const gateBeaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x36cfff,
      emissive: 0x2fb9e6,
      emissiveIntensity: 0.95,
      roughness: 0.26,
      metalness: 0.3,
    }),
  );
  const gateBeacon = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(7.2, 0.32, 0.36)),
    gateBeaconMat,
  );
  gateBeacon.position.set(0, 9.72, 3.25);
  gateGroup.add(gateBeacon);

  // Spring-animated Entrance Barrier Gate Arm spanning the wide Entrada lane
  const barrierPost = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.78, 1.85, 0.78)),
    matAzureAccent,
  );
  barrierPost.position.set(-1.35, 0.92, 4.1);
  barrierPost.castShadow = true;
  gateGroup.add(barrierPost);

  const gateBarrierPivot = new THREE.Group();
  gateBarrierPivot.position.set(-1.55, 1.55, 4.1);
  const barrierArm = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(9.8, 0.18, 0.18)),
    matCyanGlow,
  );
  barrierArm.position.set(-4.9, 0, 0);
  gateBarrierPivot.add(barrierArm);
  gateGroup.add(gateBarrierPivot);

  root.add(gateGroup);
  addSectorHitbox('yard', 42, 11, 14, 1, 5, 29.5);

  // =========================================================================
  // 5. COMPOSITE REFRIGERATED SEMI-TRUCKS (Rotating Wheels + Suspension Body)
  // =========================================================================
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.52, 0.52, 0.36, 18));
  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.4, 12));
  const matTire = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x101721, roughness: 0.94, metalness: 0.04 }),
  );
  const matTruckWhite = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xbccad9,
      roughness: 0.34,
      metalness: 0.14,
      clearcoat: 0.28,
      clearcoatRoughness: 0.3,
      envMapIntensity: 0.4,
    }),
  );
  const matTruckCab = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x103a75,
      roughness: 0.28,
      metalness: 0.58,
      clearcoat: 0.5,
      clearcoatRoughness: 0.2,
      envMapIntensity: 0.6,
    }),
  );
  const matHeadlight = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfaeec8,
      emissive: 0xebd28a,
      emissiveIntensity: 1.15,
      roughness: 0.18,
    }),
  );

  const createReeferTruck = (
    accentColor: number,
  ): { group: THREE.Group; bodyGroup: THREE.Group; wheels: THREE.Object3D[] } => {
    const truck = new THREE.Group();
    const bodyGroup = new THREE.Group();
    const wheels: THREE.Object3D[] = [];

    // Grounded radial contact shadow
    const shadow = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(3.5, 10.4)),
      matContactShadow,
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0, 0.03, 0);
    truck.add(shadow);

    const chassis = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.75, 0.35, 8.6)),
      matDarkSteel,
    );
    chassis.position.set(0, 0.72, 0);
    bodyGroup.add(chassis);

    const trailer = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.25, 2.55, 6.2)),
      matTruckWhite,
    );
    trailer.position.set(0, 2.18, -1.25);
    trailer.castShadow = true;
    trailer.receiveShadow = true;
    bodyGroup.add(trailer);

    const stripeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: accentColor,
        emissive: accentColor,
        emissiveIntensity: 0.45,
        roughness: 0.26,
        metalness: 0.45,
      }),
    );
    const stripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.3, 0.26, 5.8)),
      stripeMat,
    );
    stripe.position.set(0, 2.35, -1.25);
    bodyGroup.add(stripe);

    const reeferUnit = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.5, 0.95, 0.48)),
      matBrushedAlum,
    );
    reeferUnit.position.set(0, 2.85, 2.05);
    bodyGroup.add(reeferUnit);

    const cab = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.15, 2.15, 2.1)),
      matTruckCab,
    );
    cab.position.set(0, 1.95, 3.25);
    cab.castShadow = true;
    bodyGroup.add(cab);

    const aero = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.95, 0.48, 1.45)),
      matTruckWhite,
    );
    aero.position.set(0, 3.22, 3.05);
    bodyGroup.add(aero);

    const windshield = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.04, 0.82, 0.16)),
      matDarkSteel,
    );
    windshield.position.set(0, 2.35, 4.28);
    bodyGroup.add(windshield);

    for (const hx of [-0.72, 0.72]) {
      const lamp = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.38, 0.22, 0.12)),
        matHeadlight,
      );
      lamp.position.set(hx, 1.18, 4.32);
      bodyGroup.add(lamp);
    }

    truck.add(bodyGroup);

    // 3 Axles (6 spinning wheel assemblies)
    for (const wz of [-3.4, -2.1, 3.3]) {
      const axle = new THREE.Group();
      axle.position.set(0, 0.52, wz);

      for (const wx of [-1.04, 1.04]) {
        const wheel = new THREE.Mesh(wheelGeo, matTire);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0, 0);
        axle.add(wheel);

        const hub = new THREE.Mesh(hubGeo, matBrushedAlum);
        hub.rotation.z = Math.PI / 2;
        hub.position.set(wx, 0, 0);
        axle.add(hub);
      }
      truck.add(axle);
      wheels.push(axle);
    }

    return { group: truck, bodyGroup, wheels };
  };

  // Pre-build one stationary refrigerated semi-truck per dock (visibility strictly driven by live dock occupancy)
  const dockTrucks = {} as Record<DockId, THREE.Group>;
  DOCK_IDS.forEach((dockId) => {
    const [dx, , dz] = DOCK_COORDINATES[dockId];
    const isColeta = DOCK_METADATA[dockId].operation === 'coleta';
    const accent = isColeta ? 0x36cfff : 0x34d399;
    const { group } = createReeferTruck(accent);
    group.position.set(dx, 0.14, dz + 2.5);
    group.visible = false;
    root.add(group);
    dockTrucks[dockId] = group;
  });

  // =========================================================================
  // 6. ARGOS INTELLIGENCE ROUTES, CONNECTION ARCS & ORGANIC FLOW PULSES
  // =========================================================================
  const routeGroup = new THREE.Group();
  const telemetryCurves: THREE.CatmullRomCurve3[] = [
    // Galpão Coleta <-> Fábrica Entrega (Transferência frigorífica interna)
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-16, 11.4, -13),
      new THREE.Vector3(-1.5, 16.5, -13),
      new THREE.Vector3(12.5, 11.8, -13),
    ]),
    // Portaria LPR -> 7 Docas de Coleta Refrigeradas
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-5, 9.6, 29.5),
      new THREE.Vector3(-12, 14.8, 12),
      new THREE.Vector3(-16, 10.6, -4.5),
    ]),
    // Portaria LPR -> 3 Docas de Entrega Refrigeradas (Fábrica)
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-5, 9.6, 29.5),
      new THREE.Vector3(6, 14.8, 10),
      new THREE.Vector3(12.5, 10.8, -4.5),
    ]),
    // Corredor de Expedição Refrigerada (Docas -> Rodovia)
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(12.5, 2.4, -3),
      new THREE.Vector3(4, 5.2, 14),
      new THREE.Vector3(-5, 5.4, 29.5),
      new THREE.Vector3(-5, 1.5, 48),
    ]),
  ];

  const routeTubeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x36cfff,
      transparent: true,
      opacity: 0.28,
    }),
  );
  telemetryCurves.forEach((curve) => {
    const tubeGeo = trackGeo(new THREE.TubeGeometry(curve, 44, 0.075, 6, false));
    const tube = new THREE.Mesh(tubeGeo, routeTubeMat);
    routeGroup.add(tube);
  });

  const countPerCurve = 4;
  const totalPackets = telemetryCurves.length * countPerCurve;
  const packetGeo = trackGeo(new THREE.SphereGeometry(0.26, 12, 12));
  const packetMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x9ceeff }),
  );
  const packetInstanced = new THREE.InstancedMesh(packetGeo, packetMat, totalPackets);
  packetInstanced.frustumCulled = false;
  routeGroup.add(packetInstanced);
  root.add(routeGroup);

  // =========================================================================
  // 7. PERIMETER LANDSCAPING (Multi-part Instanced Trees + Yard LED Poles)
  // =========================================================================
  const treePositions: [number, number][] = [];
  for (let x = -54; x <= 48; x += 9.0) {
    treePositions.push([x, -31]);
  }
  for (let z = -26; z <= 36; z += 9.5) {
    treePositions.push([-56, z]);
    treePositions.push([50, z]);
  }

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.38, 2.2, 8));
  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3a2c22, roughness: 0.94, metalness: 0.02 }),
  );
  const canopyLowerGeo = trackGeo(new THREE.ConeGeometry(2.1, 4.2, 8));
  const canopyUpperGeo = trackGeo(new THREE.ConeGeometry(1.45, 3.2, 8));
  const foliageMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.02,
      envMapIntensity: 0.22,
    }),
  );

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const canopyLInst = new THREE.InstancedMesh(canopyLowerGeo, foliageMat, treePositions.length);
  const canopyUInst = new THREE.InstancedMesh(canopyUpperGeo, foliageMat, treePositions.length);

  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();
  treePositions.forEach(([tx, tz], idx) => {
    const scale = 0.85 + ((idx * 37) % 30) / 100;
    dummy.position.set(tx, 1.1 * scale, tz);
    dummy.scale.set(scale, scale, scale);
    dummy.rotation.y = (idx * 1.1) % (Math.PI * 2);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, 3.6 * scale, tz);
    dummy.updateMatrix();
    canopyLInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, 5.5 * scale, tz);
    dummy.updateMatrix();
    canopyUInst.setMatrixAt(idx, dummy.matrix);

    colorTmp.setHSL(0.43 + (idx % 5) * 0.012, 0.45, 0.13 + (idx % 3) * 0.022);
    canopyLInst.setColorAt(idx, colorTmp);
    canopyUInst.setColorAt(idx, colorTmp.clone().offsetHSL(0, 0.04, 0.035));
  });
  trunkInst.computeBoundingSphere();
  canopyLInst.computeBoundingSphere();
  canopyUInst.computeBoundingSphere();
  root.add(trunkInst, canopyLInst, canopyUInst);

  // Yard LED Light Poles (clear of the enlarged Portaria LPR footprint)
  const poleCoords: [number, number][] = [
    [-42, -22],
    [-42, 24],
    [34, -22],
    [34, 24],
    [-28, 28],
    [27, 28],
  ];
  const poleShaftGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.22, 9.2, 8));
  const poleHeadGeo = trackGeo(new THREE.BoxGeometry(1.1, 0.22, 0.55));
  poleCoords.forEach(([lx, lz]) => {
    const pole = new THREE.Group();
    pole.position.set(lx, 0.14, lz);
    const shaft = new THREE.Mesh(poleShaftGeo, matBrushedAlum);
    shaft.position.y = 4.6;
    pole.add(shaft);

    const head = new THREE.Mesh(poleHeadGeo, matHeadlight);
    head.position.set(0, 9.2, 0);
    pole.add(head);
    root.add(pole);
  });

  return {
    root,
    cutawayRoofs,
    chillerFans,
    coldMistPlumes,
    dockBeacons,
    dockTrucks,
    gateBarrierPivot,
    gateBeaconMat,
    routeGroup,
    routePackets: {
      mesh: packetInstanced,
      curves: telemetryCurves,
      countPerCurve,
    },
    interactables,
    disposables: {
      geometries,
      materials,
      textures,
    },
  };
}
