export type UserRole = 'admin' | 'colaborador';

export const CORPORATE_DEPARTMENTS = [
  'Logistico',
  'Comercial',
  'Faturamento',
  'T.I',
] as const;

export type CorporateDepartment = (typeof CORPORATE_DEPARTMENTS)[number];

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  department: string;
  role: UserRole;
}

export interface AuthStatusResponse {
  adminClaimed: boolean;
  envPasscodeConfigured: boolean;
  hasUsers: boolean;
}

export type TicketStatus =
  | 'agendado'
  | 'carregando'
  | 'em_rota'
  | 'entregue'
  | 'alerta';

export type TicketPriority = 'normal' | 'alta' | 'urgente';

export type DockOperationType = 'coleta' | 'entrega';

export type DockId =
  | 'DOCA-01'
  | 'DOCA-02'
  | 'DOCA-03'
  | 'DOCA-04'
  | 'DOCA-05'
  | 'DOCA-06'
  | 'DOCA-07'
  | 'DOCA-08'
  | 'DOCA-09'
  | 'DOCA-10';

export type CargoCategory =
  | 'folhosas'
  | 'frutas'
  | 'legumes'
  | 'organicos'
  | 'flores_ervas';

export type ThermalRiskLevel = 'nominal' | 'alerta' | 'critico';

export interface TripTicket {
  id: string;
  code: string;
  productName: string;
  cargoCategory: CargoCategory;
  origin: string;
  destination: string;
  driverName: string;
  vehiclePlate: string;
  dockId: DockId;
  weightKg: number;
  targetTempC: number;
  currentTempC: number;
  status: TicketStatus;
  priority: TicketPriority;
  departureTime: string;
  estimatedArrival: string;
  routeProgress: number;
  notes: string;
  transportNoteNumbers?: number[];
  createdById: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTicketPayload {
  productName: string;
  cargoCategory: CargoCategory;
  origin: string;
  destination: string;
  driverName: string;
  vehiclePlate: string;
  dockId: DockId;
  weightKg: number;
  targetTempC: number;
  priority: TicketPriority;
  departureTime: string;
  estimatedArrival: string;
  notes?: string;
}

export interface UpdateTicketPayload {
  status?: TicketStatus;
  dockId?: DockId;
  priority?: TicketPriority;
  currentTempC?: number;
  routeProgress?: number;
  notes?: string;
}

export type CameraPresetId =
  | 'overview'
  | 'cold_docks'
  | 'sorting'
  | 'yard';

export interface ArchitecturalSector {
  id: string;
  presetId: CameraPresetId;
  name: string;
  shortName: string;
  code: string;
  areaSqm: number;
  elevationM: number;
  thermalRange: string;
  description: string;
  position: [number, number, number];
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  dockIds?: DockId[];
}

export interface TicketFilters {
  status: TicketStatus | 'todos';
  dockId: DockId | 'todas';
  search: string;
}

export interface LogisticsKpis {
  totalTickets: number;
  activeTrips: number;
  loadingCount: number;
  deliveredCount: number;
  alertCount: number;
  totalWeightTons: number;
  occupiedDocksCount: number;
}

export type FleetType = 'propria' | 'terceirizada';

export type VehicleCombinationType = 'simples' | 'cavalo_carreta';

export type RiskDecisionStatus = 'pendente' | 'aprovado' | 'reprovado';

export type RouteRiskLevel = 'baixo' | 'moderado' | 'critico';

export type RiskOccurrenceCategory =
  | 'verificacao_preventiva'
  | 'desvio_rota'
  | 'parada_nao_programada'
  | 'alerta_termico'
  | 'perda_sinal';

export interface RiskChecklist {
  cavaloOk: boolean;
  carretaOk: boolean;
  condutorOk: boolean;
  rntrcValid: boolean;
  rastreadorAtivo: boolean;
}

export interface RiskAssessment {
  status: RiskDecisionStatus;
  releaseCode: string | null;
  score: number;
  checklist: RiskChecklist;
  reason: string;
  analystName: string | null;
  decidedAt: string | null;
  smsDispatchedAt: string | null;
}

export interface AdmRiskNotification {
  id: string;
  gateEntryId: string;
  protocol: string;
  vehiclePlate: string;
  trailerPlate: string | null;
  driverName: string;
  carrierName: string;
  reason: string;
  analystName: string;
  createdAt: string;
  acknowledged: boolean;
}

export interface RouteRiskOccurrence {
  id: string;
  ticketId: string;
  ticketCode: string;
  vehiclePlate: string;
  driverName: string;
  level: RouteRiskLevel;
  category: RiskOccurrenceCategory;
  summary: string;
  actionTaken: string;
  createdBy: string;
  createdAt: string;
  resolved: boolean;
}

export type GateStatus =
  | 'em_analise_gr'
  | 'bloqueado_gr'
  | 'aguardando_whatsapp'
  | 'fila_espera'
  | 'chamado_doca'
  | 'encostado'
  | 'liberado';

export interface WhatsAppMessageLog {
  id: string;
  direction: 'enviada' | 'recebida';
  text: string;
  timestamp: string;
}

export interface GateEntry {
  id: string;
  protocol: string;
  vehiclePlate: string;
  fleetType: FleetType;
  vehicleCombination: VehicleCombinationType;
  trailerPlate: string | null;
  cameraId: string;
  cameraConfidence: number;
  driverName: string;
  driverPhone: string;
  carrierName: string;
  driverDocument: string;
  productName: string;
  cargoCategory: CargoCategory;
  origin: string;
  destination: string;
  estimatedWeightKg: number;
  targetTempC: number;
  priority: TicketPriority;
  status: GateStatus;
  assignedDockId: DockId | null;
  linkedTicketId: string | null;
  triageNoteIds?: string[];
  arrivedAt: string;
  registeredAt: string | null;
  calledAt: string | null;
  dockedAt: string | null;
  riskAssessment: RiskAssessment;
  whatsappLogs: WhatsAppMessageLog[];
}

export interface FleetContact {
  plate: string;
  driverName: string;
  driverPhone: string;
  carrierName: string;
  driverDocument: string;
  fleetType?: FleetType;
  vehicleCombination?: VehicleCombinationType;
  trailerPlate?: string | null;
}

export interface GateArrivalPayload {
  vehiclePlate: string;
  fleetType?: FleetType;
  vehicleCombination?: VehicleCombinationType;
  trailerPlate?: string;
  cameraId?: string;
  driverName?: string;
  driverPhone?: string;
  carrierName?: string;
}

export interface RiskDecisionPayload {
  decision: 'aprovado' | 'reprovado';
  checklist: RiskChecklist;
  reason?: string;
}

export interface CreateRiskOccurrencePayload {
  ticketId: string;
  ticketCode: string;
  vehiclePlate: string;
  driverName: string;
  level: RouteRiskLevel;
  category: RiskOccurrenceCategory;
  summary: string;
  actionTaken?: string;
}

export interface WhatsAppCompletePayload {
  triageNoteId: string;
  driverName: string;
  driverDocument: string;
  productName: string;
  cargoCategory: CargoCategory;
  origin: string;
  destination: string;
  estimatedWeightKg: number;
  targetTempC: number;
  priority: TicketPriority;
}

export type GpsPoint = [number, number];

export interface GpsRouteCorridor {
  id: string;
  label: string;
  highway: string;
  keywords: string[];
  waypoints: GpsPoint[];
}

export interface GpsVehicleState {
  ticketId: string;
  code: string;
  vehiclePlate: string;
  driverName: string;
  productName: string;
  dockId: DockId;
  status: TicketStatus;
  priority: TicketPriority;
  origin: string;
  destination: string;
  highway: string;
  currentLat: number;
  currentLng: number;
  headingDeg: number;
  speedKmh: number;
  progress: number;
  totalDistanceKm: number;
  remainingDistanceKm: number;
  departureTime: string;
  estimatedArrival: string;
  currentTempC: number;
  targetTempC: number;
  weightKg: number;
  waypoints: GpsPoint[];
  lastPingIso: string;
}

export type ClientLocationMode = 'cep' | 'latlng';

export type ClientCategory =
  | 'ceasa_atacado'
  | 'supermercado'
  | 'hortifruti'
  | 'produtor_rural'
  | 'distribuidor';

export interface MapClient {
  id: string;
  name: string;
  category: ClientCategory;
  locationMode: ClientLocationMode;
  cep: string | null;
  address: string;
  cityState: string;
  lat: number;
  lng: number;
  phone: string;
  notes: string;
  createdBy: string;
  createdAt: string;
}

export interface CreateMapClientPayload {
  name: string;
  category: ClientCategory;
  locationMode: ClientLocationMode;
  cep?: string;
  address?: string;
  cityState?: string;
  lat: number;
  lng: number;
  phone?: string;
  notes?: string;
}

export interface CepLookupResult {
  cep: string;
  street: string;
  neighborhood: string;
  city: string;
  state: string;
  address: string;
  cityState: string;
  lat: number | null;
  lng: number | null;
  source: string;
}

export interface RouteEndpoint {
  label: string;
  lat: number;
  lng: number;
  clientId?: string | null;
}

export interface SavedRoute {
  id: string;
  name: string;
  start: RouteEndpoint;
  end: RouteEndpoint;
  geometry: GpsPoint[];
  distanceKm: number;
  durationMin: number;
  highwaySummary: string;
  followedRoads: boolean;
  provider: 'osrm' | 'corridor_fallback';
  color: string;
  createdBy: string;
  createdAt: string;
}

export interface CalculateRoutePayload {
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
}

export interface CalculatedRouteResponse {
  geometry: GpsPoint[];
  distanceKm: number;
  durationMin: number;
  highwaySummary: string;
  followedRoads: boolean;
  provider: 'osrm' | 'corridor_fallback';
}

export interface CreateSavedRoutePayload {
  name: string;
  start: RouteEndpoint;
  end: RouteEndpoint;
  color?: string;
}

export interface TransportNoteProductItem {
  codigo: string;
  descricao: string;
  quantidade: number;
  unidade: string;
  valorTotal: number;
}

export interface TransportPanelNote {
  id: string;
  chaveAcesso: string;
  erpOrigem: string;
  numeroNota: number;
  serie: number;
  categoriaTransporte: 'ENTREGA' | 'COLETA';
  tipoFrota: 'PROPRIA' | 'TERCEIRO';
  tipoOperacao: 'DISTRIBUICAO' | 'TRANSFERENCIA' | 'FILIAL';
  placaVeiculo: string | null;
  cnpjTransportadora: string | null;
  nomeTransportadora: string | null;
  clienteOuDestino: string;
  ufDestino: string;
  valorTotal: number | string;
  pesoBrutoKg: number | string;
  quantidadeVolumes: number;
  itens: TransportNoteProductItem[];
  itensExtraidosEm: string | null;
  statusNota: 'TRIADA_PENDENTE' | 'EM_PROCESSAMENTO' | 'CONCLUIDA' | 'CANCELADA';
  dataEmissaoNota: string;
  triadoEm: string;
  atualizadoEm: string;
}

export interface TransportNoteTicketLink {
  chaveAcesso: string;
  ticketId: string;
  linkedBy: string;
  linkedAt: string;
}



