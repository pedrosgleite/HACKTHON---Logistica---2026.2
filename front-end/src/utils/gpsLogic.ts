import type {
  CargoCategory,
  DockId,
  GpsPoint,
  GpsRouteCorridor,
  GpsVehicleState,
  TicketPriority,
  TicketStatus,
  TripTicket,
} from '../types/logistics.ts';

/** Nossa Filial ARGOS — Região Serrana (RJ) · RJ-130 / Sumidouro - Teresópolis - Nova Friburgo */
export const HUB_ARGOS_COORDS: GpsPoint = [
  -22.262175695202565,
  -42.787230540069636,
];

export const HUB_ARGOS_LABEL = 'Filial ARGOS · Serrana (RJ)';

export const FLEET_500_TARGET = 500;

export const GPS_ROUTE_CORRIDORS: GpsRouteCorridor[] = [
  {
    id: 'ceasa-rj',
    label: 'CEASA Rio de Janeiro — Irajá (RJ)',
    highway: 'RJ-130 → BR-116 (Rio-Teresópolis)',
    keywords: ['ceasa', 'rio de janeiro', 'iraja', 'irajá', 'carioca', 'capital rj'],
    waypoints: [
      HUB_ARGOS_COORDS,
      [-22.3412, -42.8615], // Bonsucesso / RJ-130
      [-22.4123, -42.9657], // Teresópolis
      [-22.5194, -43.0052], // Guapimirim (BR-116)
      [-22.6528, -43.0402], // Magé
      [-22.7421, -43.2104], // Duque de Caxias
      [-22.8331, -43.3212], // CEASA Irajá (RJ)
    ],
  },
  {
    id: 'nova-friburgo',
    label: 'Nova Friburgo / Polo Agrícola (RJ)',
    highway: 'RJ-130 (Terê-Fri) → RJ-116',
    keywords: ['friburgo', 'nova friburgo', 'lumiar', 'consolação', 'serra'],
    waypoints: [
      HUB_ARGOS_COORDS,
      [-22.2951, -42.6812], // Conquista / Campo do Coelho
      [-22.3018, -42.6015], // São Lourenço
      [-22.2819, -42.5311], // Nova Friburgo Centro
    ],
  },
  {
    id: 'teresopolis',
    label: 'Teresópolis / Horti-Serra (RJ)',
    highway: 'Rod. Dr. Rogério Moura Estevão (RJ-130)',
    keywords: ['teresopolis', 'teresópolis', 'albuquerque', 'bonsucesso', 'vargem grande'],
    waypoints: [
      HUB_ARGOS_COORDS,
      [-22.3065, -42.8284],
      [-22.3578, -42.8856],
      [-22.4123, -42.9657], // Teresópolis
    ],
  },
  {
    id: 'petropolis',
    label: 'Petrópolis / Itaipava (RJ)',
    highway: 'BR-495 → BR-040 (Washington Luís)',
    keywords: ['petropolis', 'petrópolis', 'itaipava', 'correias', 'posse'],
    waypoints: [
      HUB_ARGOS_COORDS,
      [-22.3412, -42.8615],
      [-22.4123, -42.9657], // Teresópolis
      [-22.3921, -43.1338], // Itaipava
      [-22.505, -43.1786], // Petrópolis
    ],
  },
  {
    id: 'niteroi-sg',
    label: 'Niterói & São Gonçalo (RJ)',
    highway: 'RJ-116 → BR-493 → BR-101',
    keywords: ['niteroi', 'niterói', 'são gonçalo', 'sao goncalo', 'itaborai', 'itaboraí'],
    waypoints: [
      HUB_ARGOS_COORDS,
      [-22.2819, -42.5311], // Nova Friburgo
      [-22.4648, -42.6531], // Cachoeiras de Macacu (RJ-116)
      [-22.7405, -42.8592], // Itaboraí
      [-22.8268, -43.0539], // São Gonçalo
      [-22.8832, -43.1034], // Niterói
    ],
  },
  {
    id: 'juiz-de-fora',
    label: 'CEASA Juiz de Fora (MG)',
    highway: 'BR-116 → BR-393 → BR-040',
    keywords: ['juiz de fora', 'zona da mata', 'alem paraiba', 'além paraíba', 'três rios'],
    waypoints: [
      HUB_ARGOS_COORDS,
      [-22.0542, -42.8421], // Carmo / Além Paraíba
      [-22.1154, -43.2089], // Três Rios
      [-21.9612, -43.3105], // Matias Barbosa
      [-21.7642, -43.3503], // Juiz de Fora (MG)
    ],
  },
  {
    id: 'campos-goytacazes',
    label: 'Campos dos Goytacazes / Norte Fluminense (RJ)',
    highway: 'RJ-116 → BR-356 → BR-101 Norte',
    keywords: ['campos', 'goytacazes', 'norte fluminense', 'itaperuna', 'pádua'],
    waypoints: [
      HUB_ARGOS_COORDS,
      [-22.1924, -42.4231], // Bom Jardim / Cordeiro
      [-21.9765, -42.2014], // Itaocara / Aperibé
      [-21.6412, -41.7458], // São Fidélis
      [-21.7622, -41.3181], // Campos dos Goytacazes
    ],
  },
  {
    id: 'macae-rio-ostras',
    label: 'Macaé & Rio das Ostras (RJ)',
    highway: 'RJ-116 → RJ-142 → BR-101',
    keywords: ['macae', 'macaé', 'rio das ostras', 'casimiro', 'costa do sol'],
    waypoints: [
      HUB_ARGOS_COORDS,
      [-22.2819, -42.5311], // Nova Friburgo
      [-22.4812, -42.2041], // Casimiro de Abreu
      [-22.5269, -41.945], // Rio das Ostras
      [-22.3768, -41.7848], // Macaé
    ],
  },
  {
    id: 'cabo-frio-lagos',
    label: 'Cabo Frio & Região dos Lagos (RJ)',
    highway: 'RJ-116 → RJ-124 (Via Lagos)',
    keywords: ['cabo frio', 'região dos lagos', 'buzios', 'búzios', 'araruama', 'saquarema'],
    waypoints: [
      HUB_ARGOS_COORDS,
      [-22.4648, -42.6531], // Cachoeiras de Macacu
      [-22.7192, -42.6184], // Rio Bonito
      [-22.8728, -42.3422], // Araruama
      [-22.8794, -42.0187], // Cabo Frio
    ],
  },
  {
    id: 'duque-caxias-baixada',
    label: 'Duque de Caxias & Baixada Fluminense (RJ)',
    highway: 'BR-116 → Rod. Washington Luís (BR-040)',
    keywords: ['caxias', 'duque de caxias', 'nova iguaçu', 'baixada', 'belford roxo'],
    waypoints: [
      HUB_ARGOS_COORDS,
      [-22.4123, -42.9657], // Teresópolis
      [-22.5812, -43.0211], // Piabetá / Magé
      [-22.7858, -43.3116], // Duque de Caxias
    ],
  },
  {
    id: 'ceasa-bh',
    label: 'CEASA Minas — Belo Horizonte (MG)',
    highway: 'BR-040 (Rod. Juscelino Kubitschek)',
    keywords: ['belo horizonte', 'minas', 'mg', 'contagem', 'barbacena', 'lafaiete'],
    waypoints: [
      HUB_ARGOS_COORDS,
      [-22.1154, -43.2089], // Três Rios
      [-21.7642, -43.3503], // Juiz de Fora
      [-21.2258, -43.7736], // Barbacena
      [-20.6601, -43.7862], // Conselheiro Lafaiete
      [-19.8975, -44.0419], // CEASA Contagem / BH
    ],
  },
  {
    id: 'ceagesp-sp',
    label: 'CEAGESP São Paulo (SP)',
    highway: 'BR-116 (Rod. Presidente Dutra)',
    keywords: ['ceagesp', 'são paulo', 'sao paulo', 'dutra', 'resende', 'sjc', 'campinas'],
    waypoints: [
      HUB_ARGOS_COORDS,
      [-22.4123, -42.9657], // Teresópolis
      [-22.7521, -43.4512], // Nova Iguaçu / Arco Metropolitano
      [-22.5202, -44.1041], // Volta Redonda / Barra Mansa
      [-22.4689, -44.4467], // Resende
      [-22.8268, -45.1912], // Guaratinguetá
      [-23.1896, -45.8841], // São José dos Campos
      [-23.5356, -46.7364], // CEAGESP São Paulo
    ],
  },
];

const EARTH_RADIUS_KM = 6371;

export function haversineKm(a: GpsPoint, b: GpsPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function computePolylineKm(points: GpsPoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += haversineKm(points[i - 1], points[i]);
  }
  return total;
}

export function computeBearingDeg(from: GpsPoint, to: GpsPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const lat1 = toRad(from[0]);
  const lat2 = toRad(to[0]);
  const dLng = toRad(to[1] - from[1]);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function interpolateAlongRoute(
  waypoints: GpsPoint[],
  rawProgress: number,
): { lat: number; lng: number; headingDeg: number; segmentIndex: number } {
  if (waypoints.length === 0) {
    return {
      lat: HUB_ARGOS_COORDS[0],
      lng: HUB_ARGOS_COORDS[1],
      headingDeg: 0,
      segmentIndex: 0,
    };
  }
  if (waypoints.length === 1) {
    return {
      lat: waypoints[0][0],
      lng: waypoints[0][1],
      headingDeg: 0,
      segmentIndex: 0,
    };
  }

  const t = Math.max(0, Math.min(1, rawProgress));
  const segLengths: number[] = [];
  let totalLen = 0;
  for (let i = 1; i < waypoints.length; i++) {
    const len = haversineKm(waypoints[i - 1], waypoints[i]);
    segLengths.push(len);
    totalLen += len;
  }

  if (totalLen <= 0.0001) {
    return {
      lat: waypoints[0][0],
      lng: waypoints[0][1],
      headingDeg: 0,
      segmentIndex: 0,
    };
  }

  const targetDist = t * totalLen;
  let acc = 0;
  for (let i = 0; i < segLengths.length; i++) {
    const segLen = segLengths[i];
    if (acc + segLen >= targetDist || i === segLengths.length - 1) {
      const localT = segLen > 0 ? Math.max(0, Math.min(1, (targetDist - acc) / segLen)) : 0;
      const a = waypoints[i];
      const b = waypoints[i + 1];
      return {
        lat: a[0] + (b[0] - a[0]) * localT,
        lng: a[1] + (b[1] - a[1]) * localT,
        headingDeg: computeBearingDeg(a, b),
        segmentIndex: i,
      };
    }
    acc += segLen;
  }

  const last = waypoints[waypoints.length - 1];
  const prev = waypoints[waypoints.length - 2];
  return {
    lat: last[0],
    lng: last[1],
    headingDeg: computeBearingDeg(prev, last),
    segmentIndex: waypoints.length - 2,
  };
}

export function splitRouteAtProgress(
  waypoints: GpsPoint[],
  progress: number,
): { completed: GpsPoint[]; remaining: GpsPoint[] } {
  if (waypoints.length < 2) {
    return { completed: [...waypoints], remaining: [...waypoints] };
  }
  const interp = interpolateAlongRoute(waypoints, progress);
  const current: GpsPoint = [interp.lat, interp.lng];
  const completed: GpsPoint[] = [
    ...waypoints.slice(0, interp.segmentIndex + 1),
    current,
  ];
  const remaining: GpsPoint[] = [
    current,
    ...waypoints.slice(interp.segmentIndex + 1),
  ];
  return { completed, remaining };
}

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function resolveRouteForTicket(ticket: TripTicket): GpsRouteCorridor {
  const dest = (ticket.destination ?? '').toLowerCase();
  for (const corridor of GPS_ROUTE_CORRIDORS) {
    if (corridor.keywords.some((kw) => dest.includes(kw))) {
      return corridor;
    }
  }
  const origin = (ticket.origin ?? '').toLowerCase();
  for (const corridor of GPS_ROUTE_CORRIDORS) {
    if (corridor.keywords.some((kw) => origin.includes(kw))) {
      return corridor;
    }
  }
  const fallbackIdx = stableHash(ticket.code || ticket.id) % GPS_ROUTE_CORRIDORS.length;
  return GPS_ROUTE_CORRIDORS[fallbackIdx];
}

const DRIVER_FIRST_NAMES = [
  'Marcos', 'Aline', 'Diego', 'Tatiane', 'Renato', 'Camila', 'Eduardo', 'Fernanda',
  'Bruno', 'Juliana', 'Rafael', 'Patrícia', 'Thiago', 'Larissa', 'Gustavo', 'Vanessa',
  'Fábio', 'Beatriz', 'Leandro', 'Carla', 'Rodrigo', 'Daniela', 'André', 'Luciana',
];

const DRIVER_LAST_NAMES = [
  'Prado', 'Santos', 'Nogueira', 'Moura', 'Costa', 'Oliveira', 'Ribeiro', 'Almeida',
  'Ferreira', 'Silva', 'Carvalho', 'Pereira', 'Martins', 'Rocha', 'Teixeira', 'Dias',
];

const CARGO_CATALOG: { name: string; category: CargoCategory; targetTempC: number }[] = [
  { name: 'Alface Crespa & Americana Serrana', category: 'folhosas', targetTempC: 2.5 },
  { name: 'Tomate Italiano Classe A', category: 'legumes', targetTempC: 7.0 },
  { name: 'Morango Orgânico da Serra', category: 'organicos', targetTempC: 2.0 },
  { name: 'Brócolis & Couve-Flor Friburgo', category: 'folhosas', targetTempC: 3.0 },
  { name: 'Pimentão Colorido & Abobrinha', category: 'legumes', targetTempC: 8.0 },
  { name: 'Rúcula, Agrião & Ervas Finas', category: 'flores_ervas', targetTempC: 3.5 },
  { name: 'Manga Palmer & Mamão Formosa', category: 'frutas', targetTempC: 9.0 },
  { name: 'Cenoura & Beterraba Lavadas', category: 'legumes', targetTempC: 5.0 },
  { name: 'Couve Manteiga & Espinafre', category: 'folhosas', targetTempC: 2.5 },
  { name: 'Uva Vitória & Maçã Gala', category: 'frutas', targetTempC: 4.0 },
];

const PLATE_PREFIXES = ['ARG', 'RJX', 'SRR', 'FRB', 'TRS', 'HGR', 'LGT', 'FRT', 'VRD', 'FLR'];
const MERCOSUL_LETTERS = 'ABCDEFGHJKLMNPQRSTVWXYZ';
const ALL_DOCKS: DockId[] = [
  'DOCA-01', 'DOCA-02', 'DOCA-03', 'DOCA-04', 'DOCA-05',
  'DOCA-06', 'DOCA-07', 'DOCA-08', 'DOCA-09', 'DOCA-10',
];

let cachedFleet500: TripTicket[] | null = null;

/**
 * Generates a deterministic fleet of N (default 500) refrigerated horticultural vehicles
 * distributed along the 12 highway corridors radiating from Nossa Filial (-22.2622, -42.7872).
 */
export function generateFleet500Tickets(count = FLEET_500_TARGET): TripTicket[] {
  if (count === FLEET_500_TARGET && cachedFleet500) {
    return cachedFleet500;
  }

  const list: TripTicket[] = [];
  for (let i = 0; i < count; i++) {
    const corridor = GPS_ROUTE_CORRIDORS[i % GPS_ROUTE_CORRIDORS.length];
    const cargo = CARGO_CATALOG[i % CARGO_CATALOG.length];
    const first = DRIVER_FIRST_NAMES[i % DRIVER_FIRST_NAMES.length];
    const last = DRIVER_LAST_NAMES[Math.floor(i / DRIVER_FIRST_NAMES.length) % DRIVER_LAST_NAMES.length];

    const prefix = PLATE_PREFIXES[i % PLATE_PREFIXES.length];
    const d1 = (i * 3 + 1) % 10;
    const l1 = MERCOSUL_LETTERS[(i * 7 + 2) % MERCOSUL_LETTERS.length];
    const d23 = String((i * 17 + 11) % 100).padStart(2, '0');
    const plate = `${prefix}-${d1}${l1}${d23}`;

    // Realistic operational distribution: ~84% em_rota, ~6% alerta, ~10% na filial (carregando/agendado)
    const mod100 = i % 100;
    let status: TicketStatus = 'em_rota';
    if (mod100 < 6) {
      status = 'alerta';
    } else if (mod100 < 16) {
      status = i % 2 === 0 ? 'carregando' : 'agendado';
    }

    const priority: TicketPriority =
      status === 'alerta' ? 'urgente' : i % 5 === 0 ? 'alta' : 'normal';

    // Spread vehicles evenly along each corridor without stacking on top of each other
    const corridorSlot = Math.floor(i / GPS_ROUTE_CORRIDORS.length);
    const corridorTotal = Math.ceil(count / GPS_ROUTE_CORRIDORS.length);
    const routeProgress =
      status === 'carregando' || status === 'agendado'
        ? 0
        : Number((0.04 + ((corridorSlot + 0.5) / corridorTotal) * 0.91).toFixed(3));

    const tempDelta = status === 'alerta' ? 1.9 + (i % 3) * 0.4 : ((i % 5) - 2) * 0.1;
    const currentTempC = Number((cargo.targetTempC + tempDelta).toFixed(1));

    const depHour = String(4 + (i % 12)).padStart(2, '0');
    const depMin = String((i * 7) % 60).padStart(2, '0');
    const etaHour = String((Number(depHour) + 2 + (i % 5)) % 24).padStart(2, '0');

    list.push({
      id: `gps-v-${String(i + 1).padStart(3, '0')}`,
      code: `GPS-ARG-${String(101 + i).padStart(3, '0')}`,
      productName: cargo.name,
      cargoCategory: cargo.category,
      origin: HUB_ARGOS_LABEL,
      destination: corridor.label,
      driverName: `${first} ${last}`,
      vehiclePlate: plate,
      dockId: ALL_DOCKS[i % ALL_DOCKS.length],
      weightKg: 4200 + (i % 18) * 650,
      targetTempC: cargo.targetTempC,
      currentTempC,
      status,
      priority,
      departureTime: `${depHour}:${depMin}`,
      estimatedArrival: `${etaHour}:${depMin}`,
      routeProgress,
      notes: `Transponder satelital #${i + 1} · ${corridor.highway}`,
      createdById: 'gps-telemetry',
      createdByName: 'Telemetria Argos 500',
      createdAt: '2026-11-28T05:00:00Z',
      updatedAt: '2026-11-28T07:30:00Z',
    });
  }

  if (count === FLEET_500_TARGET) {
    cachedFleet500 = list;
  }
  return list;
}

export function buildGpsFleetSnapshot(
  tickets: TripTicket[],
  elapsedSeconds = 0,
  nowIso = new Date().toISOString(),
  includeBaselineFleet = false,
  targetFleetCount = FLEET_500_TARGET,
  roadGeometries?: Record<string, GpsPoint[]>,
): GpsVehicleState[] {
  const mergedTickets: TripTicket[] = [...tickets];
  if (includeBaselineFleet) {
    const existingPlates = new Set(
      tickets.map((t) => t.vehiclePlate.replace(/[^A-Z0-9]/gi, '').toUpperCase()),
    );
    const fleetPool = generateFleet500Tickets(targetFleetCount);
    for (const base of fleetPool) {
      if (mergedTickets.length >= targetFleetCount) break;
      const norm = base.vehiclePlate.replace(/[^A-Z0-9]/gi, '').toUpperCase();
      if (!existingPlates.has(norm)) {
        existingPlates.add(norm);
        mergedTickets.push(base);
      }
    }
  }

  return mergedTickets.map((ticket, index) => {
    const corridor = resolveRouteForTicket(ticket);
    const waypoints =
      roadGeometries && roadGeometries[corridor.id]?.length >= 2
        ? roadGeometries[corridor.id]
        : corridor.waypoints;
    const totalDistanceKm = Math.round(computePolylineKm(waypoints));

    let baseProgress = ticket.routeProgress;
    let speedKmh = 0;

    if (ticket.status === 'em_rota') {
      const cruiseSpeed = 64 + (stableHash(ticket.vehiclePlate) % 24); // 64–87 km/h
      speedKmh = cruiseSpeed;
      const deltaKm = cruiseSpeed * (elapsedSeconds / 3600) * 18;
      const rawProg =
        (Math.max(0.03, baseProgress) + deltaKm / Math.max(35, totalDistanceKm)) % 0.97;
      baseProgress = Math.max(0.03, rawProg);
    } else if (ticket.status === 'alerta') {
      const alertSpeed = 42 + (stableHash(ticket.vehiclePlate) % 18);
      speedKmh = alertSpeed;
      const deltaKm = alertSpeed * (elapsedSeconds / 3600) * 14;
      const rawProg =
        (Math.max(0.06, baseProgress) + deltaKm / Math.max(35, totalDistanceKm)) % 0.94;
      baseProgress = Math.max(0.06, rawProg);
    } else if (ticket.status === 'entregue') {
      baseProgress = 1;
      speedKmh = 0;
    } else {
      baseProgress = 0;
      speedKmh = 0;
    }

    const pos = interpolateAlongRoute(waypoints, baseProgress);
    // Tiny radial ring offset for vehicles staged at Filial yard so markers don't overlap identically
    const yardAngle = (index * 137.5 * Math.PI) / 180;
    const yardRadius = baseProgress === 0 ? 0.002 + (index % 6) * 0.0009 : 0;
    const stagedJitterLat = Math.sin(yardAngle) * yardRadius;
    const stagedJitterLng = Math.cos(yardAngle) * yardRadius;

    const remainingDistanceKm = Math.max(
      0,
      Math.round(totalDistanceKm * (1 - baseProgress)),
    );

    return {
      ticketId: ticket.id,
      code: ticket.code,
      vehiclePlate: ticket.vehiclePlate,
      driverName: ticket.driverName,
      productName: ticket.productName,
      dockId: ticket.dockId,
      status: ticket.status,
      priority: ticket.priority,
      origin: ticket.origin,
      destination: ticket.destination,
      highway: corridor.highway,
      currentLat: Number((pos.lat + stagedJitterLat).toFixed(5)),
      currentLng: Number((pos.lng + stagedJitterLng).toFixed(5)),
      headingDeg: Math.round(pos.headingDeg),
      speedKmh,
      progress: Number(baseProgress.toFixed(3)),
      totalDistanceKm,
      remainingDistanceKm,
      departureTime: ticket.departureTime,
      estimatedArrival: ticket.estimatedArrival,
      currentTempC: ticket.currentTempC,
      targetTempC: ticket.targetTempC,
      weightKg: ticket.weightKg,
      waypoints,
      lastPingIso: nowIso,
    };
  });
}
