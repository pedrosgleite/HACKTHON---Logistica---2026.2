import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  ARCHITECTURAL_SECTORS,
  canTransitionStatus,
  DOCK_IDS,
  formatPlateDisplay,
} from './src/utils/ticketsLogic.ts';
import {
  buildWhatsAppDockCallMessage,
  buildWhatsAppInviteMessage,
  computeDockAvailability,
  formatPhoneDisplay,
  getAvailableDocks,
  lookupFleetByPlate,
  lookupPortariaLprContact,
  validateGateArrivalPayload,
  validateWhatsAppRegistration,
} from './src/utils/gatehouseLogic.ts';
import {
  buildGpsFleetSnapshot,
  computePolylineKm,
  FLEET_500_TARGET,
  GPS_ROUTE_CORRIDORS,
  HUB_ARGOS_COORDS,
  HUB_ARGOS_LABEL,
} from './src/utils/gpsLogic.ts';
import {
  formatCepDisplay,
  isValidBrazilianCep,
  isValidCoordinatePair,
  normalizeBrazilianCep,
  ROUTE_COLOR_PALETTE,
  validateCreateRoutePayload,
  validateMapClientPayload,
} from './src/utils/routesAndClientsLogic.ts';
import {
  buildPostGrSmsWhatsappMessage,
  computeRiskScore,
  createAutoApprovedOwnFleetAssessment,
  createDefaultRiskChecklist,
  createPendingRiskAssessment,
  validateRiskDecisionPayload,
  validateRiskOccurrencePayload,
} from './src/utils/riskManagementLogic.ts';
import {
  CORPORATE_DEPARTMENTS,
  type AdmRiskNotification,
  type AuthUser,
  type CalculatedRouteResponse,
  type CalculateRoutePayload,
  type CepLookupResult,
  type CorporateDepartment,
  type CreateMapClientPayload,
  type CreateRiskOccurrencePayload,
  type CreateSavedRoutePayload,
  type DockId,
  type FleetType,
  type GateArrivalPayload,
  type GateEntry,
  type GpsPoint,
  type MapClient,
  type RiskDecisionPayload,
  type RouteRiskOccurrence,
  type SavedRoute,
  type TicketPriority,
  type TicketStatus,
  type TransportPanelNote,
  type TransportNoteTicketLink,
  type TripTicket,
  type UpdateTicketPayload,
  type UserRole,
  type VehicleCombinationType,
  type WhatsAppCompletePayload,
} from './src/types/logistics.ts';
import {
  enrichTicketWithTransportNotes,
  formatTransportNoteReferences,
  getActiveTransportNotes,
  planTransportNoteAllocations,
} from './src/utils/transportNoteAllocation.ts';

dotenv.config();

interface StoredUser {
  id: string;
  name: string;
  email: string;
  department: string;
  role: UserRole;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

interface DatabaseState {
  adminClaimed: boolean;
  users: StoredUser[];
  tickets: TripTicket[];
  nextTicketSeq: number;
  gateEntries: GateEntry[];
  nextGateSeq: number;
  riskNotifications: AdmRiskNotification[];
  riskOccurrences: RouteRiskOccurrence[];
  nextGrReleaseSeq: number;
  mapClients: MapClient[];
  savedRoutes: SavedRoute[];
  transportNoteLinks: TransportNoteTicketLink[];
}

interface SessionPayload {
  sub: string;
  email: string;
  role: UserRole;
  jti: string;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  user?: AuthUser;
  sessionJti?: string;
}

const PORT = Number(process.env.PORT || 3000);
const MOTOR_TRIAGEM_API_URL =
  process.env.MOTOR_TRIAGEM_API_URL?.trim() ||
  'http://localhost:3001/painel-transporte/notas';
const MOTOR_TRIAGEM_API_TOKEN =
  process.env.MOTOR_TRIAGEM_API_TOKEN?.trim() || '';
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'argos-db.json');
const revokedTokens = new Set<string>();

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

function safeCompareString(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, 'utf8');
  const bBuf = Buffer.from(b, 'utf8');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function signSessionToken(user: AuthUser): string {
  const payload: SessionPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    jti: crypto.randomBytes(12).toString('hex'),
    exp: Date.now() + 8 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  if (!safeCompareString(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as SessionPayload;
    if (!parsed || typeof parsed.sub !== 'string' || typeof parsed.exp !== 'number') {
      return null;
    }
    if (parsed.exp < Date.now()) return null;
    if (revokedTokens.has(parsed.jti)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function createInitialSeedTickets(): TripTicket[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'tkt-seed-01',
      code: 'ARG-2026-401',
      productName: 'Tomate Italiano Extra',
      cargoCategory: 'legumes',
      origin: 'Hub Argos Holambra (SP)',
      destination: 'CEAGESP Vila Leopoldina (SP)',
      driverName: 'Carlos Henrique Silva',
      vehiclePlate: 'ARG-4E28',
      dockId: 'DOCA-01',
      weightKg: 14800,
      targetTempC: 8.0,
      currentTempC: 8.2,
      status: 'em_rota',
      priority: 'alta',
      departureTime: '05:40',
      estimatedArrival: '08:30',
      routeProgress: 0.68,
      notes: 'Caixas higienizadas com rastreio de lote A-19.',
      createdById: 'system-api',
      createdByName: 'API Integrada Argos',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tkt-seed-02',
      code: 'ARG-2026-402',
      productName: 'Alface Hidropônica Crespa',
      cargoCategory: 'folhosas',
      origin: 'Estufa Setor D — Holambra',
      destination: 'CD Rede Hortifruti Campinas (SP)',
      driverName: 'Mariana Oliveira',
      vehiclePlate: 'HGR-8B14',
      dockId: 'DOCA-02',
      weightKg: 5400,
      targetTempC: 2.5,
      currentTempC: 2.6,
      status: 'carregando',
      priority: 'alta',
      departureTime: '08:15',
      estimatedArrival: '09:45',
      routeProgress: 0.08,
      notes: 'Pré-resfriamento a vácuo concluído na câmara fria 2.',
      createdById: 'system-api',
      createdByName: 'API Integrada Argos',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tkt-seed-03',
      code: 'ARG-2026-403',
      productName: 'Morango Orgânico Premium',
      cargoCategory: 'organicos',
      origin: 'Hub Argos Holambra (SP)',
      destination: 'Supermercados Zona Sul (RJ)',
      driverName: 'Roberto Nascimento',
      vehiclePlate: 'FRT-3C91',
      dockId: 'DOCA-03',
      weightKg: 6200,
      targetTempC: 2.0,
      currentTempC: 4.1,
      status: 'alerta',
      priority: 'urgente',
      departureTime: '06:00',
      estimatedArrival: '12:50',
      routeProgress: 0.42,
      notes: 'Sensor de baú indicou abertura breve na barreira fiscal; monitorando estabilização térmica.',
      createdById: 'system-api',
      createdByName: 'API Integrada Argos',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tkt-seed-04',
      code: 'ARG-2026-404',
      productName: 'Maçã Gala Selecionada',
      cargoCategory: 'frutas',
      origin: 'Câmara Fria Setor A',
      destination: 'CEASA Contagem (MG)',
      driverName: 'Eduardo Santana',
      vehiclePlate: 'LGT-7D05',
      dockId: 'DOCA-04',
      weightKg: 18200,
      targetTempC: 3.5,
      currentTempC: 3.4,
      status: 'em_rota',
      priority: 'normal',
      departureTime: '04:30',
      estimatedArrival: '11:40',
      routeProgress: 0.81,
      notes: 'Carreta bi-trem frigorífica com lacre digital Argos.',
      createdById: 'system-api',
      createdByName: 'API Integrada Argos',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tkt-seed-05',
      code: 'ARG-2026-405',
      productName: 'Brócolis Ninja & Couve-Flor',
      cargoCategory: 'legumes',
      origin: 'Triagem Setor B',
      destination: 'CD Varejo Sorocaba (SP)',
      driverName: 'Patrícia Almeida',
      vehiclePlate: 'VRD-2A63',
      dockId: 'DOCA-05',
      weightKg: 9100,
      targetTempC: 4.0,
      currentTempC: 4.1,
      status: 'agendado',
      priority: 'normal',
      departureTime: '11:30',
      estimatedArrival: '14:10',
      routeProgress: 0,
      notes: 'Aguardando liberação de paletes na esteira 03.',
      createdById: 'system-api',
      createdByName: 'API Integrada Argos',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tkt-seed-06',
      code: 'ARG-2026-406',
      productName: 'Manjericão & Ervas Frescas',
      cargoCategory: 'flores_ervas',
      origin: 'Estufa Setor D — Holambra',
      destination: 'Empório Jardins São Paulo (SP)',
      driverName: 'Lucas Ferraz',
      vehiclePlate: 'ERV-5F10',
      dockId: 'DOCA-06',
      weightKg: 3200,
      targetTempC: 4.5,
      currentTempC: 4.5,
      status: 'entregue',
      priority: 'normal',
      departureTime: '03:50',
      estimatedArrival: '06:20',
      routeProgress: 1,
      notes: 'Recebimento confirmado com assinatura eletrônica.',
      createdById: 'system-api',
      createdByName: 'API Integrada Argos',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function createInitialSeedGateEntries(): GateEntry[] {
  const now = Date.now();
  const iso = (minsAgo: number) => new Date(now - minsAgo * 60_000).toISOString();
  return [
    {
      id: 'gate-seed-03',
      protocol: 'PRT-2026-103',
      vehiclePlate: 'LGT-8E19',
      fleetType: 'terceirizada',
      vehicleCombination: 'cavalo_carreta',
      trailerPlate: 'MGS-2F91',
      cameraId: 'CAM-LPR-01',
      cameraConfidence: 99.1,
      driverName: 'Renato Silveira Costa',
      driverPhone: '(31) 99420-6118',
      carrierName: 'Cadeia Fria Minas-SP',
      driverDocument: 'CNH 03948172655',
      productName: '',
      cargoCategory: 'legumes',
      origin: 'Sul de Minas (MG)',
      destination: 'Hub Argos Holambra (SP)',
      estimatedWeightKg: 0,
      targetTempC: 5.0,
      priority: 'alta',
      status: 'em_analise_gr',
      assignedDockId: null,
      linkedTicketId: null,
      arrivedAt: iso(6),
      registeredAt: null,
      calledAt: null,
      dockedAt: null,
      riskAssessment: createPendingRiskAssessment(true),
      whatsappLogs: [
        {
          id: 'wa-seed-gr-1',
          direction: 'enviada',
          text: 'Portaria ARGOS: Conjunto Cavalo LGT-8E19 + Carreta MGS-2F91 encaminhado à Raia 5 (Gerenciamento de Risco). SMS e WhatsApp serão disparados após liberação GR.',
          timestamp: iso(6),
        },
      ],
    },
    {
      id: 'gate-seed-01',
      protocol: 'PRT-2026-101',
      vehiclePlate: 'FRT-6B83',
      fleetType: 'terceirizada',
      vehicleCombination: 'cavalo_carreta',
      trailerPlate: 'RBG-7D44',
      cameraId: 'CAM-LPR-01',
      cameraConfidence: 99.4,
      driverName: 'Diego Rocha Nogueira',
      driverPhone: '(19) 99105-7732',
      carrierName: 'AgroRota Refrigerada',
      driverDocument: 'CNH 05129384712',
      productName: 'Manga Palmer Exportação',
      cargoCategory: 'frutas',
      origin: 'Vale do São Francisco (PE)',
      destination: 'Hub Argos Holambra (SP)',
      estimatedWeightKg: 15600,
      targetTempC: 9.5,
      priority: 'alta',
      status: 'fila_espera',
      assignedDockId: null,
      linkedTicketId: null,
      arrivedAt: iso(18),
      registeredAt: iso(14),
      calledAt: null,
      dockedAt: null,
      riskAssessment: {
        status: 'aprovado',
        releaseCode: 'GR-LIB-2026-501',
        score: 100,
        checklist: createDefaultRiskChecklist(true),
        reason: 'Cavalo, Carreta RBG-7D44 e Condutor validados sem restrições.',
        analystName: 'Central GR Argos',
        decidedAt: iso(17),
        smsDispatchedAt: iso(17),
      },
      whatsappLogs: [
        {
          id: 'wa-seed-1',
          direction: 'enviada',
          text: buildWhatsAppInviteMessage({
            driverName: 'Diego Rocha Nogueira',
            vehiclePlate: 'FRT-6B83',
            protocol: 'PRT-2026-101',
          }),
          timestamp: iso(18),
        },
        {
          id: 'wa-seed-2',
          direction: 'recebida',
          text: 'Cadastro confirmado via WhatsApp: Manga Palmer Exportação · 15.600 kg · Baú a 9.5°C · CNH 05129384712. Aguardando liberação de doca.',
          timestamp: iso(14),
        },
      ],
    },
    {
      id: 'gate-seed-02',
      protocol: 'PRT-2026-102',
      vehiclePlate: 'HGR-5A20',
      fleetType: 'terceirizada',
      vehicleCombination: 'cavalo_carreta',
      trailerPlate: 'CRT-4J18',
      cameraId: 'CAM-LPR-01',
      cameraConfidence: 98.9,
      driverName: 'Aline Ferreira Santos',
      driverPhone: '(11) 98744-2901',
      carrierName: 'VerdeExpresso Logística',
      driverDocument: 'CNH 07294815504',
      productName: '',
      cargoCategory: 'folhosas',
      origin: '',
      destination: 'Hub Argos Holambra (SP)',
      estimatedWeightKg: 0,
      targetTempC: 2.5,
      priority: 'normal',
      status: 'aguardando_whatsapp',
      assignedDockId: null,
      linkedTicketId: null,
      arrivedAt: iso(4),
      registeredAt: null,
      calledAt: null,
      dockedAt: null,
      riskAssessment: {
        status: 'aprovado',
        releaseCode: 'GR-LIB-2026-502',
        score: 100,
        checklist: createDefaultRiskChecklist(true),
        reason: 'Liberação de risco emitida — link enviado via SMS e WhatsApp.',
        analystName: 'Central GR Argos',
        decidedAt: iso(5),
        smsDispatchedAt: iso(4),
      },
      whatsappLogs: [
        {
          id: 'wa-seed-3',
          direction: 'enviada',
          text: buildPostGrSmsWhatsappMessage({
            driverName: 'Aline Ferreira Santos',
            vehiclePlate: 'HGR-5A20',
            trailerPlate: 'CRT-4J18',
            protocol: 'PRT-2026-102',
            releaseCode: 'GR-LIB-2026-502',
          }),
          timestamp: iso(4),
        },
      ],
    },
  ];
}

function createInitialSeedRiskOccurrences(): RouteRiskOccurrence[] {
  const iso = (minsAgo: number) => new Date(Date.now() - minsAgo * 60_000).toISOString();
  return [
    {
      id: 'occ-seed-01',
      ticketId: 'gps-v-001',
      ticketCode: 'GPS-ARG-101',
      vehiclePlate: 'ARG-1C11',
      driverName: 'Marcos Prado',
      level: 'moderado',
      category: 'alerta_termico',
      summary: 'Elevação de +1,7°C no baú refrigerado na descida da Serra (BR-116).',
      actionTaken: 'Central GR acionou condutor para checagem do termostato e vedação de porta.',
      createdBy: 'Central GR Argos',
      createdAt: iso(12),
      resolved: false,
    },
  ];
}

function createInitialSeedMapClients(): MapClient[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'cli-seed-01',
      name: 'CEASA Rio de Janeiro — Pavilhão 04',
      category: 'ceasa_atacado',
      locationMode: 'cep',
      cep: '21230-000',
      address: 'Av. Brasil, 19001 — Irajá',
      cityState: 'Rio de Janeiro - RJ',
      lat: -22.8331,
      lng: -43.3212,
      phone: '(21) 3372-4100',
      notes: 'Recebimento diário de folhosas e legumes da Serra (02h às 08h).',
      createdBy: 'Sistema ARGOS',
      createdAt: now,
    },
    {
      id: 'cli-seed-02',
      name: 'Hortifruti Serra Teresópolis',
      category: 'hortifruti',
      locationMode: 'cep',
      cep: '25953-000',
      address: 'Av. Lúcio Meira — Várzea',
      cityState: 'Teresópolis - RJ',
      lat: -22.4123,
      lng: -42.9657,
      phone: '(21) 2642-8810',
      notes: 'Doca lateral refrigerada para descarga rápida.',
      createdBy: 'Sistema ARGOS',
      createdAt: now,
    },
    {
      id: 'cli-seed-03',
      name: 'Atacadão Polo Nova Friburgo',
      category: 'supermercado',
      locationMode: 'cep',
      cep: '28610-001',
      address: 'Av. Alberto Braune — Centro',
      cityState: 'Nova Friburgo - RJ',
      lat: -22.2819,
      lng: -42.5311,
      phone: '(22) 2522-4490',
      notes: 'Rota RJ-130 com coleta de orgânicos no retorno.',
      createdBy: 'Sistema ARGOS',
      createdAt: now,
    },
    {
      id: 'cli-seed-04',
      name: 'Distribuidor Serra Petrópolis (Itaipava)',
      category: 'distribuidor',
      locationMode: 'latlng',
      cep: '25740-000',
      address: 'Estrada União e Indústria — Itaipava',
      cityState: 'Petrópolis - RJ',
      lat: -22.3921,
      lng: -43.1338,
      phone: '(24) 2222-3190',
      notes: 'Ponto estratégico para redistribuição na BR-040.',
      createdBy: 'Sistema ARGOS',
      createdAt: now,
    },
  ];
}

function hydrateGateEntry(raw: Partial<GateEntry>, index: number): GateEntry {
  const matched = lookupFleetByPlate(raw.vehiclePlate ?? '');
  const fleetType: FleetType =
    raw.fleetType === 'propria' || raw.fleetType === 'terceirizada'
      ? raw.fleetType
      : matched?.fleetType ?? 'terceirizada';
  const vehicleCombination: VehicleCombinationType =
    raw.vehicleCombination === 'cavalo_carreta' || raw.vehicleCombination === 'simples'
      ? raw.vehicleCombination
      : matched?.vehicleCombination ?? 'simples';
  const trailerPlate =
    raw.trailerPlate !== undefined
      ? raw.trailerPlate
      : vehicleCombination === 'cavalo_carreta'
        ? matched?.trailerPlate ?? null
        : null;
  const hasTrailer = vehicleCombination === 'cavalo_carreta';
  const status = raw.status ?? 'aguardando_whatsapp';

  const defaultRisk =
    raw.riskAssessment ??
    (status === 'em_analise_gr'
      ? createPendingRiskAssessment(hasTrailer)
      : status === 'bloqueado_gr'
        ? {
            status: 'reprovado' as const,
            releaseCode: null,
            score: 40,
            checklist: createDefaultRiskChecklist(hasTrailer),
            reason: 'Bloqueio preventivo na análise de risco.',
            analystName: 'Central GR Argos',
            decidedAt: raw.arrivedAt ?? new Date().toISOString(),
            smsDispatchedAt: null,
          }
        : {
            status: 'aprovado' as const,
            releaseCode: `GR-LIB-2026-${500 + index}`,
            score: 100,
            checklist: createDefaultRiskChecklist(hasTrailer),
            reason: 'Liberação validada pela Central de Gerenciamento de Risco.',
            analystName: 'Central GR Argos',
            decidedAt: raw.arrivedAt ?? new Date().toISOString(),
            smsDispatchedAt: raw.arrivedAt ?? new Date().toISOString(),
          });

  return {
    id: raw.id ?? `gate-hyd-${index}`,
    protocol: raw.protocol ?? `PRT-2026-${100 + index}`,
    vehiclePlate: raw.vehiclePlate ?? 'ARG-0A00',
    fleetType,
    vehicleCombination,
    trailerPlate,
    cameraId: raw.cameraId ?? 'CAM-LPR-01',
    cameraConfidence: raw.cameraConfidence ?? 98.8,
    driverName: raw.driverName ?? 'Condutor',
    driverPhone: raw.driverPhone ?? '(19) 99000-0000',
    carrierName: raw.carrierName ?? 'Frota Parceira',
    driverDocument: raw.driverDocument ?? '',
    productName: raw.productName ?? '',
    cargoCategory: raw.cargoCategory ?? 'folhosas',
    origin: raw.origin ?? '',
    destination: raw.destination ?? 'Hub Argos Holambra (SP)',
    estimatedWeightKg: raw.estimatedWeightKg ?? 0,
    targetTempC: raw.targetTempC ?? 3.0,
    priority: raw.priority ?? 'normal',
    status,
    assignedDockId: raw.assignedDockId ?? null,
    linkedTicketId: raw.linkedTicketId ?? null,
    triageNoteIds: Array.isArray(raw.triageNoteIds)
      ? [...new Set(raw.triageNoteIds.filter((noteId) => typeof noteId === 'string'))]
      : [],
    arrivedAt: raw.arrivedAt ?? new Date().toISOString(),
    registeredAt: raw.registeredAt ?? null,
    calledAt: raw.calledAt ?? null,
    dockedAt: raw.dockedAt ?? null,
    riskAssessment: defaultRisk,
    whatsappLogs: Array.isArray(raw.whatsappLogs) ? raw.whatsappLogs : [],
  };
}

function loadDatabase(): DatabaseState {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DatabaseState>;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.tickets)) {
        const hydratedEntries = Array.isArray(parsed.gateEntries)
          ? parsed.gateEntries.map((entry, idx) => hydrateGateEntry(entry, idx + 1))
          : createInitialSeedGateEntries();

        const isFirstRiskHydration = !Array.isArray(parsed.riskOccurrences);
        const isFirstGeoHydration =
          !Array.isArray(parsed.mapClients) || !Array.isArray(parsed.savedRoutes);
        if (
          isFirstRiskHydration &&
          !hydratedEntries.some((g) => g.status === 'em_analise_gr')
        ) {
          hydratedEntries.unshift(createInitialSeedGateEntries()[0]);
        }

        const hydrated: DatabaseState = {
          adminClaimed: Boolean(parsed.adminClaimed),
          users: parsed.users,
          tickets: parsed.tickets,
          nextTicketSeq: typeof parsed.nextTicketSeq === 'number' ? parsed.nextTicketSeq : 407,
          gateEntries: hydratedEntries,
          nextGateSeq: typeof parsed.nextGateSeq === 'number' ? Math.max(parsed.nextGateSeq, 104) : 104,
          riskNotifications: Array.isArray(parsed.riskNotifications)
            ? parsed.riskNotifications
            : [],
          riskOccurrences: Array.isArray(parsed.riskOccurrences)
            ? parsed.riskOccurrences
            : createInitialSeedRiskOccurrences(),
          nextGrReleaseSeq:
            typeof parsed.nextGrReleaseSeq === 'number' ? parsed.nextGrReleaseSeq : 503,
          mapClients: Array.isArray(parsed.mapClients)
            ? parsed.mapClients
            : createInitialSeedMapClients(),
          savedRoutes: Array.isArray(parsed.savedRoutes) ? parsed.savedRoutes : [],
          transportNoteLinks: Array.isArray(parsed.transportNoteLinks)
            ? parsed.transportNoteLinks
            : [],
        };
        if (isFirstRiskHydration || isFirstGeoHydration) {
          saveDatabase(hydrated);
        }
        return hydrated;
      }
    } catch {
      // Fall through to clean initialization if corrupted
    }
  }
  const initial: DatabaseState = {
    adminClaimed: false,
    users: [],
    tickets: createInitialSeedTickets(),
    nextTicketSeq: 407,
    gateEntries: createInitialSeedGateEntries(),
    nextGateSeq: 104,
    riskNotifications: [],
    riskOccurrences: createInitialSeedRiskOccurrences(),
    nextGrReleaseSeq: 503,
    mapClients: createInitialSeedMapClients(),
    savedRoutes: [],
    transportNoteLinks: [],
  };
  saveDatabase(initial);
  return initial;
}

function saveDatabase(state: DatabaseState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = path.resolve(DATA_DIR, 'argos-db.json.tmp');
  fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

let db: DatabaseState = loadDatabase();

function getNoteBackedTickets(): TripTicket[] {
  const linkedTicketIds = new Set(db.transportNoteLinks.map((link) => link.ticketId));
  return db.tickets.filter((ticket) => linkedTicketIds.has(ticket.id));
}

function createNoteDerivedTicket(entry: GateEntry): TripTicket {
  if (!entry.assignedDockId) {
    throw new Error('O veículo encostado não possui uma doca atribuída.');
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const etaHours = String((now.getHours() + 3) % 24).padStart(2, '0');
  const seq = db.nextTicketSeq++;

  return {
    id: `tkt-${crypto.randomBytes(6).toString('hex')}`,
    code: `ARG-${now.getFullYear()}-${seq}`,
    productName: 'Produtos das notas fiscais',
    cargoCategory: entry.cargoCategory,
    origin: entry.origin || 'Entrada Portaria Argos',
    destination: entry.destination || 'Hub Argos Holambra (SP)',
    driverName: entry.driverName,
    vehiclePlate: entry.vehiclePlate,
    dockId: entry.assignedDockId,
    weightKg: entry.estimatedWeightKg,
    targetTempC: entry.targetTempC,
    currentTempC: Math.round((entry.targetTempC + 0.1) * 10) / 10,
    status: 'carregando',
    priority: entry.priority,
    departureTime: `${hh}:${mm}`,
    estimatedArrival: `${etaHours}:${mm}`,
    routeProgress: 0.08,
    notes: `Composto automaticamente pelas NF-e após encoste na Portaria (${entry.protocol}).`,
    transportNoteNumbers: [],
    createdById: 'motor-triagem',
    createdByName: 'Motor de Triagem',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

function toPublicUser(user: StoredUser): AuthUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    department: user.department,
    role: user.role,
  };
}

function isEnvAdminPasscodeConfigured(): boolean {
  return Boolean(process.env.ARGOS_ADMIN_PASSCODE && process.env.ARGOS_ADMIN_PASSCODE.trim().length >= 6);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 120;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autenticação necessária. Faça login para continuar.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sessão expirada ou inválida. Entre novamente.' });
    return;
  }

  if (payload.sub === 'env-admin') {
    req.user = {
      id: 'env-admin',
      name: 'Administrador Argos',
      email: payload.email,
      department: 'Torre de Controle Logístico',
      role: 'admin',
    };
    req.sessionJti = payload.jti;
    next();
    return;
  }

  const found = db.users.find((u) => u.id === payload.sub);
  if (!found) {
    res.status(401).json({ error: 'Colaborador não encontrado.' });
    return;
  }

  req.user = toPublicUser(found);
  req.sessionJti = payload.jti;
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '128kb' }));

  async function synchronizeTransportNotes(linkedBy: string) {
    const payload = await fetchTransportNotes();
    const allocations = planTransportNoteAllocations(
      payload,
      db.gateEntries,
      db.tickets,
      db.transportNoteLinks,
    );
    const allocationsSummary: {
      ticketId: string;
      ticketCode: string;
      vehiclePlate: string;
      noteNumbers: number[];
    }[] = [];
    let notesLinked = 0;
    let ticketsUpdated = 0;
    let ticketsCreated = 0;
    let databaseChanged = false;
    const now = new Date().toISOString();

    for (const allocation of allocations) {
      const gateEntry = db.gateEntries.find((item) => item.id === allocation.gateEntryId);
      if (!gateEntry) continue;

      const existingTicket = allocation.ticketId
        ? db.tickets.find((item) => item.id === allocation.ticketId)
        : undefined;
      const ticket = existingTicket ?? createNoteDerivedTicket(gateEntry);
      if (!existingTicket) {
        db.tickets.unshift(ticket);
        ticketsCreated++;
        databaseChanged = true;
      }

      if (gateEntry.linkedTicketId !== ticket.id) {
        gateEntry.linkedTicketId = ticket.id;
        databaseChanged = true;
      }

      const ticketIndex = db.tickets.findIndex((item) => item.id === ticket.id);
      const updatedTicket = enrichTicketWithTransportNotes(
        ticket,
        allocation.notes,
        now,
      );

      if (
        updatedTicket.productName !== ticket.productName ||
        updatedTicket.destination !== ticket.destination ||
        updatedTicket.weightKg !== ticket.weightKg ||
        JSON.stringify(updatedTicket.transportNoteNumbers) !==
          JSON.stringify(ticket.transportNoteNumbers)
      ) {
        db.tickets[ticketIndex] = updatedTicket;
        ticketsUpdated++;
        databaseChanged = true;
      }

      for (const note of allocation.notes) {
        const existingLink = db.transportNoteLinks.find(
          (link) => link.chaveAcesso === note.chaveAcesso,
        );
        if (existingLink?.ticketId === ticket.id) continue;

        if (existingLink) {
          existingLink.ticketId = ticket.id;
          existingLink.linkedBy = linkedBy;
          existingLink.linkedAt = now;
        } else {
          db.transportNoteLinks.unshift({
            chaveAcesso: note.chaveAcesso,
            ticketId: ticket.id,
            linkedBy,
            linkedAt: now,
          });
        }
        notesLinked++;
        databaseChanged = true;
      }

      allocationsSummary.push({
        ticketId: ticket.id,
        ticketCode: ticket.code,
        vehiclePlate: ticket.vehiclePlate,
        noteNumbers: allocation.notes.map((note) => note.numeroNota),
      });
    }

    if (databaseChanged) saveDatabase(db);

    return { notesLinked, ticketsUpdated, ticketsCreated, allocations: allocationsSummary };
  }

  async function fetchTransportNotes(): Promise<TransportPanelNote[]> {
    const upstream = await fetch(MOTOR_TRIAGEM_API_URL, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!upstream.ok) {
      throw new Error(`O Motor de Triagem respondeu com HTTP ${upstream.status}.`);
    }

    const payload: unknown = await upstream.json();
    if (
      !Array.isArray(payload) ||
      payload.some(
        (note) =>
          typeof note?.chaveAcesso !== 'string' ||
          typeof note?.statusNota !== 'string' ||
          !Array.isArray(note?.itens),
      )
    ) {
      throw new Error('O Motor de Triagem retornou notas em formato inválido.');
    }

    return payload as TransportPanelNote[];
  }

  // --- Auth Status ---
  app.get('/api/auth/status', (_req: Request, res: Response) => {
    res.json({
      adminClaimed: db.adminClaimed,
      envPasscodeConfigured: isEnvAdminPasscodeConfigured(),
      hasUsers: db.users.length > 0,
    });
  });

  // --- First-Run Admin Setup / Claim ---
  app.post('/api/auth/bootstrap-admin', (req: Request, res: Response) => {
    if (isEnvAdminPasscodeConfigured()) {
      res.status(403).json({
        error: 'O acesso administrativo já está configurado via variável de ambiente.',
      });
      return;
    }
    if (db.adminClaimed) {
      res.status(403).json({
        error: 'O administrador inicial já foi configurado. Use Login ou Cadastro de Colaborador.',
      });
      return;
    }

    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const rawDepartment = String(req.body?.department ?? 'Logistico').trim();
    const password = String(req.body?.password ?? '');

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Informe um nome válido (mínimo 2 caracteres).' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Informe um e-mail corporativo válido.' });
      return;
    }
    if (!CORPORATE_DEPARTMENTS.includes(rawDepartment as CorporateDepartment)) {
      res.status(400).json({
        error: 'Selecione um setor/unidade válido (Logistico, Comercial, Faturamento ou T.I).',
      });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'A senha deve ter entre 8 e 128 caracteres.' });
      return;
    }

    if (db.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'Este e-mail já está cadastrado.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const adminUser: StoredUser = {
      id: `usr-${crypto.randomBytes(6).toString('hex')}`,
      name,
      email,
      department: rawDepartment,
      role: 'admin',
      salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    };

    db.users.push(adminUser);
    db.adminClaimed = true;
    saveDatabase(db);

    const publicUser = toPublicUser(adminUser);
    const token = signSessionToken(publicUser);
    res.status(201).json({ user: publicUser, token });
  });

  // --- Collaborator Registration ---
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const rawDepartment = String(req.body?.department ?? 'Logistico').trim();
    const password = String(req.body?.password ?? '');

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Informe o nome completo do colaborador.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Informe um e-mail válido.' });
      return;
    }
    if (!CORPORATE_DEPARTMENTS.includes(rawDepartment as CorporateDepartment)) {
      res.status(400).json({
        error: 'Selecione um setor/unidade válido (Logistico, Comercial, Faturamento ou T.I).',
      });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'A senha deve conter no mínimo 8 caracteres.' });
      return;
    }
    if (db.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'Já existe uma conta cadastrada com este e-mail.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const newUser: StoredUser = {
      id: `usr-${crypto.randomBytes(6).toString('hex')}`,
      name,
      email,
      department: rawDepartment,
      role: 'colaborador',
      salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    };

    db.users.push(newUser);
    saveDatabase(db);

    const publicUser = toPublicUser(newUser);
    const token = signSessionToken(publicUser);
    res.status(201).json({ user: publicUser, token });
  });

  // --- Login ---
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    if (!isValidEmail(email) || password.length === 0) {
      res.status(400).json({ error: 'Informe e-mail e senha para entrar.' });
      return;
    }

    // Environment-configured admin passcode always takes precedence for admin@argos.log.br
    if (isEnvAdminPasscodeConfigured()) {
      const envPass = process.env.ARGOS_ADMIN_PASSCODE!.trim();
      if (email === 'admin@argos.log.br' && safeCompareString(password, envPass)) {
        const envAdmin: AuthUser = {
          id: 'env-admin',
          name: 'Administrador Argos',
          email: 'admin@argos.log.br',
          department: 'Torre de Controle Logístico',
          role: 'admin',
        };
        const token = signSessionToken(envAdmin);
        res.json({ user: envAdmin, token });
        return;
      }
    }

    const user = db.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.salt, user.passwordHash)) {
      res.status(401).json({ error: 'E-mail ou senha incorretos.' });
      return;
    }

    const publicUser = toPublicUser(user);
    const token = signSessionToken(publicUser);
    res.json({ user: publicUser, token });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.user });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (req.sessionJti) {
      revokedTokens.add(req.sessionJti);
    }
    res.json({ ok: true });
  });

  // --- Architectural Sectors Metadata ---
  app.get('/api/architecture/sectors', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    res.json({ sectors: ARCHITECTURAL_SECTORS });
  });

  // --- Trip Tickets REST API ---
  app.post(
    '/api/tickets/reconcile-notes',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const result = await synchronizeTransportNotes(
          req.user?.name ?? 'Automação de notas',
        );
        res.json(result);
      } catch (error) {
        console.error('Falha ao alocar notas da Triagem aos tickets:', error);
        const detail = error instanceof Error ? error.message : 'erro desconhecido';
        res.status(502).json({
          error: `Não foi possível sincronizar as notas com os tickets: ${detail}`,
        });
      }
    },
  );

  app.get(
    '/api/tickets/transport-notes',
    requireAuth,
    async (_req: AuthenticatedRequest, res: Response) => {
      try {
        const linkedKeys = new Set(
          db.transportNoteLinks.map((link) => link.chaveAcesso),
        );
        const notes = await fetchTransportNotes();
        res.json({
          notes: notes.filter(
            (note) =>
              !linkedKeys.has(note.chaveAcesso) &&
              note.statusNota !== 'CANCELADA' &&
              note.statusNota !== 'CONCLUIDA',
          ),
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        res.status(502).json({ error: `Falha ao carregar notas da Triagem: ${message}` });
      }
    },
  );

  app.patch(
    '/api/tickets/transport-notes/:id/plate',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const noteId = String(req.params.id ?? '');
        const notes = await fetchTransportNotes();
        const note = notes.find((item) => item.id === noteId);
        if (!note) {
          res.status(404).json({ error: 'Nota de transporte não encontrada na Triagem.' });
          return;
        }
        if (
          db.transportNoteLinks.some(
            (link) => link.chaveAcesso === note.chaveAcesso,
          )
        ) {
          res.status(409).json({
            error: 'Esta nota já está vinculada a um ticket e não pode ter a placa alterada.',
          });
          return;
        }
        if (note.statusNota === 'CANCELADA' || note.statusNota === 'CONCLUIDA') {
          res.status(409).json({ error: 'A nota está cancelada ou concluída.' });
          return;
        }

        const plate = formatPlateDisplay(String(req.body?.vehiclePlate ?? ''));
        const fleetContact = lookupPortariaLprContact(plate);
        if (!fleetContact) {
          res.status(400).json({
            error: 'Selecione uma placa cadastrada na frota da Portaria.',
          });
          return;
        }
        if (!MOTOR_TRIAGEM_API_TOKEN) {
          res.status(503).json({
            error: 'Configure MOTOR_TRIAGEM_API_TOKEN nos serviços do front-end e do Motor.',
          });
          return;
        }

        const url = new URL(
          `${encodeURIComponent(noteId)}/placa`,
          `${MOTOR_TRIAGEM_API_URL.replace(/\/+$/, '')}/`,
        );
        const upstream = await fetch(url, {
          method: 'PATCH',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'x-argos-internal-token': MOTOR_TRIAGEM_API_TOKEN,
          },
          body: JSON.stringify({ placaVeiculo: fleetContact.plate }),
          signal: AbortSignal.timeout(8000),
        });
        if (!upstream.ok) {
          res.status(upstream.status === 404 ? 404 : 502).json({
            error: `O Motor de Triagem recusou a associação da placa (HTTP ${upstream.status}).`,
          });
          return;
        }

        const upstreamNote = await upstream.json();
        res.json({ note: upstreamNote as TransportPanelNote });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        res.status(502).json({
          error: `Falha ao associar placa à nota: ${message}`,
        });
      }
    },
  );

  app.get('/api/tickets', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const statusQuery = typeof req.query.status === 'string' ? req.query.status : 'todos';
    const dockQuery = typeof req.query.dock === 'string' ? req.query.dock : 'todas';
    const searchQuery = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

    const sourceTickets = getNoteBackedTickets();
    const filtered = sourceTickets.filter((ticket) => {
      if (statusQuery !== 'todos' && ticket.status !== statusQuery) return false;
      if (dockQuery !== 'todas' && ticket.dockId !== dockQuery) return false;
      if (searchQuery) {
        const hay = `${ticket.code} ${ticket.productName} ${ticket.origin} ${ticket.destination} ${ticket.driverName} ${ticket.vehiclePlate} ${ticket.dockId}`.toLowerCase();
        if (!hay.includes(searchQuery)) return false;
      }
      return true;
    });

    res.json({ tickets: filtered, total: sourceTickets.length });
  });

  app.post('/api/tickets', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    res.status(409).json({
      error: 'Os tickets são gerados automaticamente pelas notas da Triagem e pelo encoste confirmado na Portaria.',
    });
  });

  app.patch('/api/tickets/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id ?? '');
    const index = db.tickets.findIndex((t) => t.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'Ticket de viagem não encontrado.' });
      return;
    }
    if (!db.transportNoteLinks.some((link) => link.ticketId === id)) {
      res.status(404).json({ error: 'Ticket sem vínculo com uma nota da Triagem.' });
      return;
    }

    const existing = db.tickets[index];
    const patch = req.body as UpdateTicketPayload;

    if (patch.status !== undefined) {
      const validStatuses: TicketStatus[] = [
        'agendado',
        'carregando',
        'em_rota',
        'entregue',
        'alerta',
      ];
      if (!validStatuses.includes(patch.status)) {
        res.status(400).json({ error: 'Status de viagem inválido.' });
        return;
      }
      if (!canTransitionStatus(existing.status, patch.status)) {
        res.status(400).json({
          error: `Transição de status inválida (${existing.status} -> ${patch.status}).`,
        });
        return;
      }
      existing.status = patch.status;
      if (patch.status === 'carregando' && existing.routeProgress < 0.08) {
        existing.routeProgress = 0.08;
      } else if (patch.status === 'em_rota' && existing.routeProgress < 0.35) {
        existing.routeProgress = 0.45;
      } else if (patch.status === 'entregue') {
        existing.routeProgress = 1;
      }
    }

    if (patch.dockId !== undefined) {
      if (!DOCK_IDS.includes(patch.dockId)) {
        res.status(400).json({ error: 'Doca inválida.' });
        return;
      }
      existing.dockId = patch.dockId;
    }

    if (patch.priority !== undefined) {
      const validPriorities: TicketPriority[] = ['normal', 'alta', 'urgente'];
      if (!validPriorities.includes(patch.priority)) {
        res.status(400).json({ error: 'Prioridade inválida.' });
        return;
      }
      existing.priority = patch.priority;
    }

    if (patch.currentTempC !== undefined) {
      const temp = Number(patch.currentTempC);
      if (!Number.isFinite(temp) || temp < -30 || temp > 40) {
        res.status(400).json({ error: 'Temperatura atual fora dos limites permitidos.' });
        return;
      }
      existing.currentTempC = Math.round(temp * 10) / 10;
    }

    if (patch.notes !== undefined) {
      existing.notes = String(patch.notes).trim().slice(0, 280);
    }

    existing.updatedAt = new Date().toISOString();
    db.tickets[index] = existing;
    saveDatabase(db);

    res.json({ ticket: existing });
  });

  app.delete('/api/tickets/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id ?? '');
    const index = db.tickets.findIndex((t) => t.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'Ticket não encontrado.' });
      return;
    }

    const target = db.tickets[index];
    if (db.transportNoteLinks.some((link) => link.ticketId === id)) {
      res.status(409).json({
        error: 'Este ticket é composto pelas notas da Triagem. Cancele ou corrija a nota na origem.',
      });
      return;
    }
    if (req.user!.role !== 'admin' && target.createdById !== req.user!.id) {
      res.status(403).json({
        error: 'Apenas administradores ou o autor do ticket podem excluí-lo.',
      });
      return;
    }

    db.tickets.splice(index, 1);
    db.transportNoteLinks = db.transportNoteLinks.filter((link) => link.ticketId !== id);
    saveDatabase(db);
    res.json({ ok: true, id });
  });

  // --- Portaria (Gatehouse LPR, WhatsApp Self-Registration & Dock Queue) ---
  app.get('/api/gatehouse', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    const dockMap = computeDockAvailability(getNoteBackedTickets(), db.gateEntries);
    const availableDocks = dockMap.filter((d) => d.available).map((d) => d.dockId);
    res.json({
      entries: db.gateEntries,
      availableDocks,
      dockMap,
    });
  });

  app.get(
    '/api/gatehouse/:id/transport-notes',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      const entry = db.gateEntries.find((gateEntry) => gateEntry.id === id);
      if (!entry) {
        res.status(404).json({ error: 'Registro de portaria não encontrado.' });
        return;
      }
      if (entry.status !== 'aguardando_whatsapp') {
        res.status(409).json({
          error: 'As notas só podem ser associadas durante o cadastro do condutor.',
        });
        return;
      }

      try {
        const notes = getActiveTransportNotes(await fetchTransportNotes());
        res.json({ notes });
      } catch (error) {
        console.error('Falha ao carregar notas para associação ao condutor:', error);
        const detail = error instanceof Error ? error.message : 'erro desconhecido';
        res.status(502).json({
          error: `Não foi possível carregar as notas da Triagem: ${detail}`,
        });
      }
    },
  );

  app.post('/api/gatehouse/arrive', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as Partial<GateArrivalPayload>;
    const validation = validateGateArrivalPayload(body);
    if (!validation.valid) {
      res.status(400).json({
        error: 'Verifique os dados da captura da câmera LPR.',
        fields: validation.errors,
      });
      return;
    }

    const formattedPlate = formatPlateDisplay(body.vehiclePlate!);
    const matched = lookupFleetByPlate(formattedPlate);
    const fleetType: FleetType =
      body.fleetType === 'propria' || body.fleetType === 'terceirizada'
        ? body.fleetType
        : matched?.fleetType ?? 'terceirizada';
    const vehicleCombination: VehicleCombinationType =
      body.vehicleCombination === 'cavalo_carreta' || body.vehicleCombination === 'simples'
        ? body.vehicleCombination
        : matched?.vehicleCombination ?? 'simples';
    const trailerPlate =
      vehicleCombination === 'cavalo_carreta' && (body.trailerPlate || matched?.trailerPlate)
        ? formatPlateDisplay(body.trailerPlate || matched?.trailerPlate || '')
        : null;

    const driverName = (body.driverName?.trim() || matched?.driverName || '').slice(0, 70);
    const driverPhone = formatPhoneDisplay(body.driverPhone?.trim() || matched?.driverPhone || '');
    const carrierName = (
      body.carrierName?.trim() ||
      matched?.carrierName ||
      (fleetType === 'propria' ? 'Frota Própria Argos Horti' : 'Frota Terceirizada Parceira')
    ).slice(0, 80);

    const now = new Date().toISOString();
    const seq = db.nextGateSeq++;
    const protocol = `PRT-2026-${seq}`;
    const cameraId =
      body.cameraId === 'CAM-LPR-02' ? 'CAM-LPR-02' : 'CAM-LPR-01';

    const isOwnFleet = fleetType === 'propria';
    const trailerLabel = trailerPlate ? ` + Carreta ${trailerPlate}` : '';

    const entry: GateEntry = {
      id: `gate-${crypto.randomBytes(6).toString('hex')}`,
      protocol,
      vehiclePlate: formattedPlate,
      fleetType,
      vehicleCombination,
      trailerPlate,
      cameraId,
      cameraConfidence: Number((98.2 + (seq % 15) * 0.1).toFixed(1)),
      driverName,
      driverPhone,
      carrierName,
      driverDocument: matched?.driverDocument ?? '',
      productName: isOwnFleet ? 'Operação Frota Própria Argos' : '',
      cargoCategory: 'folhosas',
      origin: isOwnFleet ? 'Cerca Eletrônica Hub Argos' : '',
      destination: 'Hub Argos Holambra (SP)',
      estimatedWeightKg: isOwnFleet ? 7500 : 0,
      targetTempC: 3.0,
      priority: 'normal',
      status: isOwnFleet ? 'fila_espera' : 'em_analise_gr',
      assignedDockId: null,
      linkedTicketId: null,
      triageNoteIds: [],
      arrivedAt: now,
      registeredAt: isOwnFleet ? now : null,
      calledAt: null,
      dockedAt: null,
      riskAssessment: isOwnFleet
        ? createAutoApprovedOwnFleetAssessment(now)
        : createPendingRiskAssessment(vehicleCombination === 'cavalo_carreta'),
      whatsappLogs: [
        {
          id: `wa-${crypto.randomBytes(4).toString('hex')}`,
          direction: 'enviada',
          text: isOwnFleet
            ? `Cerca Eletrônica ARGOS: Frota Própria ${formattedPlate}${trailerLabel} (${protocol}) com entrada automática confirmada direto para alocação de doca.`
            : `Portaria ARGOS: Veículo Terceiro ${formattedPlate}${trailerLabel} (${protocol}) enviado para Análise de Risco (Raia 5 - GR). SMS e WhatsApp serão disparados após liberação.`,
          timestamp: now,
        },
      ],
    };

    db.gateEntries.unshift(entry);
    saveDatabase(db);
    res.status(201).json({ entry });
  });

  app.post(
    '/api/gatehouse/:id/whatsapp-complete',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      const idx = db.gateEntries.findIndex((g) => g.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'Registro de portaria não encontrado.' });
        return;
      }

      const entry = db.gateEntries[idx];
      if (entry.status !== 'aguardando_whatsapp') {
        res.status(400).json({ error: 'Este veículo já concluiu o cadastro via WhatsApp.' });
        return;
      }

      const body = req.body as Partial<WhatsAppCompletePayload>;
      const validation = validateWhatsAppRegistration(body);
      if (!validation.valid) {
        res.status(400).json({
          error: 'Complete todos os campos do cadastro via WhatsApp.',
          fields: validation.errors,
        });
        return;
      }

      let noteReferences: string;
      try {
        const activeNotes = getActiveTransportNotes(await fetchTransportNotes());
        const selectedNote = activeNotes.find(
          (note) => note.id === body.triageNoteId,
        );
        if (!selectedNote) {
          res.status(409).json({
            error: 'A nota selecionada não está ativa ou não foi encontrada na Triagem.',
          });
          return;
        }
        noteReferences = formatTransportNoteReferences([selectedNote]);
        entry.triageNoteIds = [
          ...new Set([...(entry.triageNoteIds ?? []), selectedNote.id]),
        ];
      } catch (error) {
        console.error(
          'Falha ao consultar notas da Triagem para concluir cadastro via WhatsApp:',
          error,
        );
        const detail = error instanceof Error ? error.message : 'erro desconhecido';
        res.status(502).json({
          error: `Não foi possível verificar as notas da Triagem: ${detail}`,
        });
        return;
      }

      const now = new Date().toISOString();
      entry.driverName = body.driverName!.trim().slice(0, 70);
      entry.driverDocument = body.driverDocument!.trim().slice(0, 40);
      entry.productName = body.productName!.trim().slice(0, 80);
      entry.cargoCategory = body.cargoCategory!;
      entry.origin = body.origin!.trim().slice(0, 90);
      entry.destination = body.destination!.trim().slice(0, 90);
      entry.estimatedWeightKg = Math.round(Number(body.estimatedWeightKg));
      entry.targetTempC = Number(body.targetTempC);
      entry.priority = body.priority!;
      entry.status = 'fila_espera';
      entry.registeredAt = now;
      entry.whatsappLogs.push(
        {
          id: `wa-${crypto.randomBytes(4).toString('hex')}`,
          direction: 'recebida',
          text: `Cadastro concluído: ${entry.productName} · ${entry.estimatedWeightKg.toLocaleString('pt-BR')} kg · Baú ${entry.targetTempC.toFixed(1)}°C · Doc ${entry.driverDocument}.`,
          timestamp: now,
        },
        {
          id: `wa-${crypto.randomBytes(4).toString('hex')}`,
          direction: 'enviada',
          text: `ARGOS Portaria: Cadastro confirmado (${entry.protocol}). Nota(s) fiscal(is) da Triagem: ${noteReferences}. Você entrou na fila do pátio — assim que uma doca vagar, enviaremos o número da doca por aqui.`,
          timestamp: now,
        },
      );

      db.gateEntries[idx] = entry;
      saveDatabase(db);
      res.json({ entry });
    },
  );

  app.post(
    '/api/gatehouse/:id/assign-dock',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      const idx = db.gateEntries.findIndex((g) => g.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'Registro de portaria não encontrado.' });
        return;
      }

      const entry = db.gateEntries[idx];
      if (entry.status !== 'fila_espera') {
        res.status(400).json({
          error: 'Somente veículos cadastrados na fila de espera podem ser chamados para uma doca.',
        });
        return;
      }

      const requestedDock = String(req.body?.dockId ?? '') as DockId;
      if (!DOCK_IDS.includes(requestedDock)) {
        res.status(400).json({ error: 'Selecione uma doca válida (DOCA-01 a DOCA-10).' });
        return;
      }

      const available = getAvailableDocks(getNoteBackedTickets(), db.gateEntries);
      if (!available.includes(requestedDock)) {
        res.status(409).json({
          error: `${requestedDock} está ocupada no momento. Aguarde liberar ou escolha outra doca livre.`,
        });
        return;
      }

      const now = new Date().toISOString();
      entry.assignedDockId = requestedDock;
      entry.status = 'chamado_doca';
      entry.calledAt = now;
      entry.whatsappLogs.push({
        id: `wa-${crypto.randomBytes(4).toString('hex')}`,
        direction: 'enviada',
        text: buildWhatsAppDockCallMessage(entry, requestedDock),
        timestamp: now,
      });

      db.gateEntries[idx] = entry;
      saveDatabase(db);
      res.json({ entry });
    },
  );

  app.post(
    '/api/gatehouse/:id/confirm-dock',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      const idx = db.gateEntries.findIndex((g) => g.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'Registro de portaria não encontrado.' });
        return;
      }

      const entry = db.gateEntries[idx];
      if (entry.status !== 'chamado_doca' || !entry.assignedDockId) {
        res.status(400).json({
          error: 'O veículo precisa estar chamado para uma doca antes de confirmar o encoste.',
        });
        return;
      }

      const nowIso = new Date().toISOString();
      entry.status = 'encostado';
      entry.dockedAt = nowIso;
      entry.linkedTicketId = null;
      entry.whatsappLogs.push({
        id: `wa-${crypto.randomBytes(4).toString('hex')}`,
        direction: 'enviada',
        text: `ARGOS Portaria: Encoste confirmado na ${entry.assignedDockId}. A viagem será aberta quando houver nota da Triagem com placa e itens correspondentes.`,
        timestamp: nowIso,
      });

      db.gateEntries[idx] = entry;
      saveDatabase(db);

      let allocationWarning: string | null = null;
      try {
        await synchronizeTransportNotes(
          req.user?.name ?? 'Automação de notas',
        );
      } catch (error) {
        console.error('Encoste confirmado; sincronização das notas será repetida:', error);
        allocationWarning =
          'O encoste foi confirmado, mas não foi possível consultar a Triagem agora. A sincronização será repetida automaticamente.';
      }

      const currentEntry = db.gateEntries[idx];
      const currentTicket = currentEntry.linkedTicketId
        ? db.tickets.find((ticket) => ticket.id === currentEntry.linkedTicketId) ?? null
        : null;
      res.json({
        entry: currentEntry,
        ticket: currentTicket,
        allocationWarning,
      });
    },
  );

  app.post(
    '/api/gatehouse/:id/release',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      const idx = db.gateEntries.findIndex((g) => g.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'Registro de portaria não encontrado.' });
        return;
      }

      const entry = db.gateEntries[idx];
      entry.status = 'liberado';
      db.gateEntries[idx] = entry;
      saveDatabase(db);
      res.json({ entry });
    },
  );

  // --- OSRM Road-Following Routing & Brazilian CEP Geocoding Helpers (SSRF-safe fixed hosts) ---
  function downsamplePolyline(points: GpsPoint[], maxPoints: number): GpsPoint[] {
    if (points.length <= maxPoints) return points;
    const result: GpsPoint[] = [points[0]];
    const step = (points.length - 1) / (maxPoints - 1);
    for (let i = 1; i < maxPoints - 1; i++) {
      const idx = Math.round(i * step);
      result.push(points[idx]);
    }
    result.push(points[points.length - 1]);
    return result;
  }

  async function fetchOsrmDrivingRoute(
    start: GpsPoint,
    end: GpsPoint,
    maxGeometryPoints = 420,
  ): Promise<CalculatedRouteResponse> {
    const [startLat, startLng] = start;
    const [endLat, endLng] = end;

    if (!isValidCoordinatePair(startLat, startLng) || !isValidCoordinatePair(endLat, endLng)) {
      throw new Error('Coordenadas inválidas para cálculo rodoviário.');
    }

    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${startLng.toFixed(6)},${startLat.toFixed(6)};${endLng.toFixed(6)},${endLat.toFixed(6)}?overview=full&geometries=geojson&steps=true`;

    try {
      const response = await fetch(osrmUrl, {
        headers: { 'User-Agent': 'ARGOS-IA-Logistic/1.0' },
        signal: AbortSignal.timeout(9000),
      });

      if (response.ok) {
        const data = (await response.json()) as {
          code?: string;
          routes?: Array<{
            distance?: number;
            duration?: number;
            geometry?: { coordinates?: [number, number][] };
            legs?: Array<{
              summary?: string;
              steps?: Array<{ name?: string; ref?: string }>;
            }>;
          }>;
        };

        const route = data.routes?.[0];
        const rawCoords = route?.geometry?.coordinates;
        if (data.code === 'Ok' && route && Array.isArray(rawCoords) && rawCoords.length >= 2) {
          const latLngPoints: GpsPoint[] = rawCoords.map(([lng, lat]) => [
            Number(lat.toFixed(5)),
            Number(lng.toFixed(5)),
          ]);
          const geometry = downsamplePolyline(latLngPoints, maxGeometryPoints);
          const distanceKm = Number(((route.distance ?? 0) / 1000).toFixed(1));
          const durationMin = Math.max(1, Math.round((route.duration ?? 0) / 60));

          // Extract major road refs / names in travel order
          const roadSet = new Set<string>();
          const legs = route.legs ?? [];
          for (const leg of legs) {
            for (const step of leg.steps ?? []) {
              const ref = (step.ref ?? '').trim();
              const name = (step.name ?? '').trim();
              if (ref && /^(BR|RJ|MG|SP|ES)-?\d+/i.test(ref)) {
                roadSet.add(ref.split(';')[0].trim());
              } else if (name && name.length >= 4 && roadSet.size < 4) {
                roadSet.add(name);
              }
              if (roadSet.size >= 4) break;
            }
          }
          const highwaySummary =
            roadSet.size > 0
              ? Array.from(roadSet).join(' → ')
              : legs[0]?.summary || 'Malha Rodoviária OSRM';

          return {
            geometry,
            distanceKm,
            durationMin,
            highwaySummary,
            followedRoads: true,
            provider: 'osrm',
          };
        }
      }
    } catch {
      // Fallback cleanly below if OSRM public router is temporarily unreachable
    }

    const fallbackGeometry: GpsPoint[] = [start, end];
    const directKm = Number((computePolylineKm(fallbackGeometry) * 1.24).toFixed(1));
    return {
      geometry: fallbackGeometry,
      distanceKm: directKm,
      durationMin: Math.max(5, Math.round((directKm / 65) * 60)),
      highwaySummary: 'Trajeto estimado (aguardando conexão OSRM)',
      followedRoads: false,
      provider: 'corridor_fallback',
    };
  }

  // Server-side cache of real OSRM road-following geometries for the 12 highway corridors (500 vehicles)
  const corridorRoadGeometries: Record<string, GpsPoint[]> = {};
  let corridorHydrationStarted = false;

  async function hydrateCorridorRoadGeometries(): Promise<void> {
    if (corridorHydrationStarted) return;
    corridorHydrationStarted = true;

    const batchSize = 3;
    for (let i = 0; i < GPS_ROUTE_CORRIDORS.length; i += batchSize) {
      const batch = GPS_ROUTE_CORRIDORS.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (corridor) => {
          const start = corridor.waypoints[0];
          const end = corridor.waypoints[corridor.waypoints.length - 1];
          const res = await fetchOsrmDrivingRoute(start, end, 36);
          if (res.followedRoads && res.geometry.length >= 2) {
            corridorRoadGeometries[corridor.id] = res.geometry;
          }
        }),
      );
    }
  }

  // Kick off background OSRM road-geometry hydration immediately on server boot
  void hydrateCorridorRoadGeometries();

  async function geocodeAddressNominatim(query: string): Promise<{ lat: number; lng: number } | null> {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q=${encodeURIComponent(query)}`;
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'ARGOS-IA-Logistic/1.0 (logistica@argos.log.br)' },
        signal: AbortSignal.timeout(6500),
      });
      if (!res.ok) return null;
      const arr = (await res.json()) as Array<{ lat?: string; lon?: string }>;
      const first = arr?.[0];
      if (!first?.lat || !first?.lon) return null;
      const lat = Number(first.lat);
      const lng = Number(first.lon);
      return isValidCoordinatePair(lat, lng) ? { lat, lng } : null;
    } catch {
      return null;
    }
  }

  async function lookupBrazilianCep(cep8: string): Promise<CepLookupResult | null> {
    if (!/^\d{8}$/.test(cep8)) return null;

    let street = '';
    let neighborhood = '';
    let city = '';
    let state = '';
    let lat: number | null = null;
    let lng: number | null = null;
    let source = 'BrasilAPI';

    // 1. Primary: BrasilAPI v2 (includes coordinates when available)
    try {
      const res = await fetch(`https://brasilapi.com.br/api/cep/v2/${cep8}`, {
        headers: { 'User-Agent': 'ARGOS-IA-Logistic/1.0' },
        signal: AbortSignal.timeout(6000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          street?: string;
          neighborhood?: string;
          city?: string;
          state?: string;
          location?: { coordinates?: { latitude?: string; longitude?: string } };
        };
        if (data.city) {
          street = (data.street ?? '').trim();
          neighborhood = (data.neighborhood ?? '').trim();
          city = (data.city ?? '').trim();
          state = (data.state ?? '').trim();
          const rawLat = Number(data.location?.coordinates?.latitude);
          const rawLng = Number(data.location?.coordinates?.longitude);
          if (
            data.location?.coordinates?.latitude &&
            data.location?.coordinates?.longitude &&
            isValidCoordinatePair(rawLat, rawLng)
          ) {
            lat = rawLat;
            lng = rawLng;
          }
        }
      }
    } catch {
      // Fall through to ViaCEP
    }

    // 2. Fallback: ViaCEP
    if (!city) {
      try {
        const res = await fetch(`https://viacep.com.br/ws/${cep8}/json/`, {
          headers: { 'User-Agent': 'ARGOS-IA-Logistic/1.0' },
          signal: AbortSignal.timeout(6000),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            erro?: boolean | string;
            logradouro?: string;
            bairro?: string;
            localidade?: string;
            uf?: string;
          };
          if (!data.erro && data.localidade) {
            street = (data.logradouro ?? '').trim();
            neighborhood = (data.bairro ?? '').trim();
            city = (data.localidade ?? '').trim();
            state = (data.uf ?? '').trim();
            source = 'ViaCEP';
          }
        }
      } catch {
        // Ignore and return null if neither provider returned data
      }
    }

    if (!city) return null;

    // 3. Resolve precise lat/lng via Nominatim if CEP API did not supply coordinates
    if (lat === null || lng === null) {
      const fullQuery = [street, neighborhood, city, state, 'Brasil'].filter(Boolean).join(', ');
      const precise = await geocodeAddressNominatim(fullQuery);
      if (precise) {
        lat = precise.lat;
        lng = precise.lng;
        source = `${source} + OpenStreetMap`;
      } else {
        const cityOnly = await geocodeAddressNominatim(`${city}, ${state}, Brasil`);
        if (cityOnly) {
          lat = cityOnly.lat;
          lng = cityOnly.lng;
          source = `${source} + OpenStreetMap`;
        }
      }
    }

    const addressParts = [street, neighborhood].filter(Boolean);
    return {
      cep: formatCepDisplay(cep8),
      street,
      neighborhood,
      city,
      state,
      address: addressParts.length > 0 ? addressParts.join(' — ') : `${city} - ${state}`,
      cityState: state ? `${city} - ${state}` : city,
      lat: lat !== null ? Number(lat.toFixed(6)) : null,
      lng: lng !== null ? Number(lng.toFixed(6)) : null,
      source,
    };
  }

  // --- GPS Fleet Telemetry Endpoint (500 Vehicles on Real Highways around Nossa Filial) ---
  const gpsBootEpochMs = Date.now();
  app.get('/api/gps/fleet', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    const elapsedSeconds = Math.floor((Date.now() - gpsBootEpochMs) / 1000);
    const vehicles = buildGpsFleetSnapshot(
      getNoteBackedTickets(),
      elapsedSeconds,
      new Date().toISOString(),
      true,
      FLEET_500_TARGET,
      corridorRoadGeometries,
    );
    res.json({
      hubCoords: HUB_ARGOS_COORDS,
      hubLabel: HUB_ARGOS_LABEL,
      corridorGeometries: corridorRoadGeometries,
      vehicles,
      totalVehicles: vehicles.length,
      serverTime: new Date().toISOString(),
    });
  });

  // --- CEP Lookup & Geocoding Endpoint ---
  app.get('/api/geo/cep/:cep', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const rawCep = String(req.params.cep ?? '');
    if (!isValidBrazilianCep(rawCep)) {
      res.status(400).json({ error: 'Informe um CEP brasileiro válido com 8 dígitos.' });
      return;
    }
    const cep8 = normalizeBrazilianCep(rawCep);
    const result = await lookupBrazilianCep(cep8);
    if (!result) {
      res.status(404).json({
        error: `CEP ${formatCepDisplay(cep8)} não encontrado na base dos Correios.`,
      });
      return;
    }
    res.json({ result });
  });

  // --- Map Clients CRUD (Cadastro de Clientes no Mapa por Lat/Lng ou CEP) ---
  app.get('/api/clients', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    res.json({ clients: db.mapClients });
  });

  app.post('/api/clients', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as Partial<CreateMapClientPayload>;
    let lat = Number(body.lat);
    let lng = Number(body.lng);
    let address = String(body.address ?? '').trim();
    let cityState = String(body.cityState ?? '').trim();
    const cleanCep = body.cep && isValidBrazilianCep(body.cep) ? formatCepDisplay(body.cep) : null;

    // If user registered via CEP without pre-resolved coordinates, resolve on server automatically
    if (body.locationMode === 'cep' && cleanCep && !isValidCoordinatePair(lat, lng)) {
      const geo = await lookupBrazilianCep(normalizeBrazilianCep(cleanCep));
      if (geo && geo.lat !== null && geo.lng !== null) {
        lat = geo.lat;
        lng = geo.lng;
        if (!address) address = geo.address;
        if (!cityState) cityState = geo.cityState;
      }
    }

    const validation = validateMapClientPayload({
      ...body,
      lat,
      lng,
    });
    if (!validation.valid) {
      res.status(400).json({
        error: 'Verifique os dados do cliente antes de cadastrar no mapa.',
        fields: validation.errors,
      });
      return;
    }

    const created: MapClient = {
      id: `cli-${crypto.randomBytes(5).toString('hex')}`,
      name: body.name!.trim().slice(0, 90),
      category: body.category!,
      locationMode: body.locationMode === 'cep' ? 'cep' : 'latlng',
      cep: cleanCep,
      address: (address || `Lat ${lat.toFixed(5)}, Lng ${lng.toFixed(5)}`).slice(0, 140),
      cityState: (cityState || 'Região Sudeste').slice(0, 80),
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      phone: String(body.phone ?? '').trim().slice(0, 32),
      notes: String(body.notes ?? '').trim().slice(0, 220),
      createdBy: req.user!.name,
      createdAt: new Date().toISOString(),
    };

    db.mapClients.unshift(created);
    saveDatabase(db);
    res.status(201).json({ client: created });
  });

  app.delete('/api/clients/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id ?? '');
    const idx = db.mapClients.findIndex((c) => c.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Cliente não encontrado no mapa.' });
      return;
    }
    db.mapClients.splice(idx, 1);
    saveDatabase(db);
    res.json({ ok: true, id });
  });

  // --- Road-Following Named Routes Module (OSRM Highway Routing) ---
  app.post('/api/routes/calculate', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as Partial<CalculateRoutePayload>;
    const startLat = Number(body.startLat);
    const startLng = Number(body.startLng);
    const endLat = Number(body.endLat);
    const endLng = Number(body.endLng);

    if (!isValidCoordinatePair(startLat, startLng) || !isValidCoordinatePair(endLat, endLng)) {
      res.status(400).json({ error: 'Informe coordenadas válidas de ponto inicial e final.' });
      return;
    }

    const route = await fetchOsrmDrivingRoute([startLat, startLng], [endLat, endLng], 420);
    res.json({ route });
  });

  app.get('/api/routes', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    res.json({ routes: db.savedRoutes });
  });

  app.post('/api/routes', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as Partial<CreateSavedRoutePayload>;
    const validation = validateCreateRoutePayload(body);
    if (!validation.valid) {
      res.status(400).json({
        error: 'Corrija os campos da rota antes de salvar.',
        fields: validation.errors,
      });
      return;
    }

    const startLat = Number(body.start!.lat);
    const startLng = Number(body.start!.lng);
    const endLat = Number(body.end!.lat);
    const endLng = Number(body.end!.lng);

    const calculated = await fetchOsrmDrivingRoute([startLat, startLng], [endLat, endLng], 420);
    const color =
      body.color && /^#[0-9A-Fa-f]{6}$/.test(body.color)
        ? body.color
        : ROUTE_COLOR_PALETTE[db.savedRoutes.length % ROUTE_COLOR_PALETTE.length];

    const created: SavedRoute = {
      id: `rt-${crypto.randomBytes(5).toString('hex')}`,
      name: body.name!.trim().slice(0, 90),
      start: {
        label: String(body.start!.label || 'Ponto Inicial').trim().slice(0, 90),
        lat: Number(startLat.toFixed(6)),
        lng: Number(startLng.toFixed(6)),
        clientId: body.start!.clientId ?? null,
      },
      end: {
        label: String(body.end!.label || 'Ponto Final').trim().slice(0, 90),
        lat: Number(endLat.toFixed(6)),
        lng: Number(endLng.toFixed(6)),
        clientId: body.end!.clientId ?? null,
      },
      geometry: calculated.geometry,
      distanceKm: calculated.distanceKm,
      durationMin: calculated.durationMin,
      highwaySummary: calculated.highwaySummary,
      followedRoads: calculated.followedRoads,
      provider: calculated.provider,
      color,
      createdBy: req.user!.name,
      createdAt: new Date().toISOString(),
    };

    db.savedRoutes.unshift(created);
    saveDatabase(db);
    res.status(201).json({ route: created });
  });

  app.delete('/api/routes/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id ?? '');
    const idx = db.savedRoutes.findIndex((r) => r.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Rota não encontrada.' });
      return;
    }
    db.savedRoutes.splice(idx, 1);
    saveDatabase(db);
    res.json({ ok: true, id });
  });

  // --- RAIA 5: Gerenciamento de Risco (GR) Endpoints ---
  app.get('/api/risk/overview', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    const elapsedSeconds = Math.floor((Date.now() - gpsBootEpochMs) / 1000);
    const inRouteVehicles = buildGpsFleetSnapshot(
      getNoteBackedTickets(),
      elapsedSeconds,
      new Date().toISOString(),
      true,
      24,
      corridorRoadGeometries,
    );
    res.json({
      gateEntries: db.gateEntries,
      notifications: db.riskNotifications,
      occurrences: db.riskOccurrences,
      inRouteVehicles,
    });
  });

  app.post(
    '/api/risk/gate/:id/decide',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      const idx = db.gateEntries.findIndex((g) => g.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'Registro de portaria não encontrado para análise GR.' });
        return;
      }

      const entry = db.gateEntries[idx];
      if (entry.status !== 'em_analise_gr' && entry.status !== 'bloqueado_gr') {
        res.status(400).json({
          error: 'Este veículo já recebeu liberação e avançou no fluxo da portaria.',
        });
        return;
      }

      const hasTrailer = entry.vehicleCombination === 'cavalo_carreta';
      const body = req.body as Partial<RiskDecisionPayload>;
      const validation = validateRiskDecisionPayload(body, hasTrailer);
      if (!validation.valid) {
        res.status(400).json({
          error: 'Corrija os campos da análise de risco antes de confirmar.',
          fields: validation.errors,
        });
        return;
      }

      const now = new Date().toISOString();
      const score = computeRiskScore(body.checklist!, hasTrailer);
      const analystName = req.user!.name;
      const reason = (body.reason ?? '').trim().slice(0, 260);
      let createdNotification: AdmRiskNotification | null = null;

      if (body.decision === 'aprovado') {
        const releaseSeq = db.nextGrReleaseSeq++;
        const releaseCode = `GR-LIB-2026-${releaseSeq}`;
        entry.riskAssessment = {
          status: 'aprovado',
          releaseCode,
          score,
          checklist: body.checklist!,
          reason: reason || 'Análise GR aprovada para Cavalo, Carreta e Condutor.',
          analystName,
          decidedAt: now,
          smsDispatchedAt: now,
        };
        entry.status = 'aguardando_whatsapp';
        entry.whatsappLogs.push({
          id: `wa-${crypto.randomBytes(4).toString('hex')}`,
          direction: 'enviada',
          text: buildPostGrSmsWhatsappMessage({
            driverName: entry.driverName,
            vehiclePlate: entry.vehiclePlate,
            trailerPlate: entry.trailerPlate,
            protocol: entry.protocol,
            releaseCode,
          }),
          timestamp: now,
        });
      } else {
        entry.riskAssessment = {
          status: 'reprovado',
          releaseCode: null,
          score,
          checklist: body.checklist!,
          reason,
          analystName,
          decidedAt: now,
          smsDispatchedAt: null,
        };
        entry.status = 'bloqueado_gr';
        entry.whatsappLogs.push({
          id: `wa-${crypto.randomBytes(4).toString('hex')}`,
          direction: 'enviada',
          text: `BLOQUEIO GR (${entry.protocol}): Entrada bloqueada na portaria por ${analystName}. Motivo: ${reason}. ADM Logístico notificado automaticamente.`,
          timestamp: now,
        });

        createdNotification = {
          id: `gr-not-${crypto.randomBytes(5).toString('hex')}`,
          gateEntryId: entry.id,
          protocol: entry.protocol,
          vehiclePlate: entry.vehiclePlate,
          trailerPlate: entry.trailerPlate,
          driverName: entry.driverName,
          carrierName: entry.carrierName,
          reason,
          analystName,
          createdAt: now,
          acknowledged: false,
        };
        db.riskNotifications.unshift(createdNotification);
      }

      db.gateEntries[idx] = entry;
      saveDatabase(db);
      res.json({ entry, notification: createdNotification });
    },
  );

  app.post(
    '/api/risk/notifications/:id/ack',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      const idx = db.riskNotifications.findIndex((n) => n.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'Notificação de bloqueio GR não encontrada.' });
        return;
      }
      db.riskNotifications[idx].acknowledged = true;
      saveDatabase(db);
      res.json({ notification: db.riskNotifications[idx] });
    },
  );

  app.post('/api/risk/occurrences', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as Partial<CreateRiskOccurrencePayload>;
    const validation = validateRiskOccurrencePayload(body);
    if (!validation.valid) {
      res.status(400).json({
        error: 'Preencha corretamente os dados do monitoramento preventivo.',
        fields: validation.errors,
      });
      return;
    }

    const occurrence: RouteRiskOccurrence = {
      id: `occ-${crypto.randomBytes(5).toString('hex')}`,
      ticketId: String(body.ticketId).trim(),
      ticketCode: String(body.ticketCode ?? 'VIAGEM').trim().slice(0, 32),
      vehiclePlate: formatPlateDisplay(String(body.vehiclePlate ?? 'ARG-0A00')),
      driverName: String(body.driverName ?? 'Condutor').trim().slice(0, 70),
      level: body.level!,
      category: body.category!,
      summary: body.summary!.trim().slice(0, 260),
      actionTaken: String(body.actionTaken ?? 'Equipe GR em contato preventivo com o condutor.')
        .trim()
        .slice(0, 240),
      createdBy: req.user!.name,
      createdAt: new Date().toISOString(),
      resolved: false,
    };

    db.riskOccurrences.unshift(occurrence);
    saveDatabase(db);
    res.status(201).json({ occurrence });
  });

  app.patch(
    '/api/risk/occurrences/:id/resolve',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      const idx = db.riskOccurrences.findIndex((o) => o.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'Ocorrência de risco em rota não encontrada.' });
        return;
      }
      db.riskOccurrences[idx].resolved = true;
      saveDatabase(db);
      res.json({ occurrence: db.riskOccurrences[idx] });
    },
  );

  // --- Vite / Static Frontend Serving ---
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ARGOS IA Logistic server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ARGOS server:', err);
  process.exit(1);
});
