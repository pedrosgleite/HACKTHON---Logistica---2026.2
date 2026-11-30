import type {
  ArchitecturalSector,
  CargoCategory,
  CreateTicketPayload,
  DockId,
  DockOperationType,
  LogisticsKpis,
  ThermalRiskLevel,
  TicketFilters,
  TicketPriority,
  TicketStatus,
  TripTicket,
} from '../types/logistics.ts';

export const DOCK_IDS: DockId[] = [
  'DOCA-01',
  'DOCA-02',
  'DOCA-03',
  'DOCA-04',
  'DOCA-05',
  'DOCA-06',
  'DOCA-07',
  'DOCA-08',
  'DOCA-09',
  'DOCA-10',
];

export interface DockMetaInfo {
  dockId: DockId;
  operation: DockOperationType;
  operationLabel: string;
  shortTag: string;
  refrigerated: true;
  tempRange: string;
  accentHex: string;
  sectorLabel: string;
}

export const DOCK_METADATA: Record<DockId, DockMetaInfo> = {
  'DOCA-01': {
    dockId: 'DOCA-01',
    operation: 'coleta',
    operationLabel: 'Coleta · Refrigerada',
    shortTag: 'Coleta',
    refrigerated: true,
    tempRange: '1.0°C a 4.0°C',
    accentHex: '#36CFFF',
    sectorLabel: 'Galpão Frigorífico',
  },
  'DOCA-02': {
    dockId: 'DOCA-02',
    operation: 'coleta',
    operationLabel: 'Coleta · Refrigerada',
    shortTag: 'Coleta',
    refrigerated: true,
    tempRange: '1.0°C a 4.0°C',
    accentHex: '#36CFFF',
    sectorLabel: 'Galpão Frigorífico',
  },
  'DOCA-03': {
    dockId: 'DOCA-03',
    operation: 'coleta',
    operationLabel: 'Coleta · Refrigerada',
    shortTag: 'Coleta',
    refrigerated: true,
    tempRange: '2.0°C a 6.0°C',
    accentHex: '#36CFFF',
    sectorLabel: 'Galpão Frigorífico',
  },
  'DOCA-04': {
    dockId: 'DOCA-04',
    operation: 'coleta',
    operationLabel: 'Coleta · Refrigerada',
    shortTag: 'Coleta',
    refrigerated: true,
    tempRange: '2.0°C a 6.0°C',
    accentHex: '#36CFFF',
    sectorLabel: 'Galpão Frigorífico',
  },
  'DOCA-05': {
    dockId: 'DOCA-05',
    operation: 'coleta',
    operationLabel: 'Coleta · Refrigerada',
    shortTag: 'Coleta',
    refrigerated: true,
    tempRange: '2.0°C a 8.0°C',
    accentHex: '#36CFFF',
    sectorLabel: 'Galpão Frigorífico',
  },
  'DOCA-06': {
    dockId: 'DOCA-06',
    operation: 'coleta',
    operationLabel: 'Coleta · Refrigerada',
    shortTag: 'Coleta',
    refrigerated: true,
    tempRange: '2.0°C a 8.0°C',
    accentHex: '#36CFFF',
    sectorLabel: 'Galpão Frigorífico',
  },
  'DOCA-07': {
    dockId: 'DOCA-07',
    operation: 'coleta',
    operationLabel: 'Coleta · Refrigerada',
    shortTag: 'Coleta',
    refrigerated: true,
    tempRange: '2.0°C a 8.0°C',
    accentHex: '#36CFFF',
    sectorLabel: 'Galpão Frigorífico',
  },
  'DOCA-08': {
    dockId: 'DOCA-08',
    operation: 'entrega',
    operationLabel: 'Entrega · Refrigerada',
    shortTag: 'Entrega',
    refrigerated: true,
    tempRange: '2.0°C a 6.0°C',
    accentHex: '#34D399',
    sectorLabel: 'Fábrica & Expedição',
  },
  'DOCA-09': {
    dockId: 'DOCA-09',
    operation: 'entrega',
    operationLabel: 'Entrega · Refrigerada',
    shortTag: 'Entrega',
    refrigerated: true,
    tempRange: '2.0°C a 6.0°C',
    accentHex: '#34D399',
    sectorLabel: 'Fábrica & Expedição',
  },
  'DOCA-10': {
    dockId: 'DOCA-10',
    operation: 'entrega',
    operationLabel: 'Entrega · Refrigerada',
    shortTag: 'Entrega',
    refrigerated: true,
    tempRange: '1.0°C a 4.0°C',
    accentHex: '#34D399',
    sectorLabel: 'Fábrica & Expedição',
  },
};

export const CARGO_CATEGORIES: { value: CargoCategory; label: string; defaultTempC: number }[] = [
  { value: 'folhosas', label: 'Folhosas & Hidropônicos', defaultTempC: 2.0 },
  { value: 'frutas', label: 'Frutas Frescas', defaultTempC: 4.5 },
  { value: 'legumes', label: 'Legumes & Raízes', defaultTempC: 7.5 },
  { value: 'organicos', label: 'Orgânicos Certificados', defaultTempC: 3.0 },
  { value: 'flores_ervas', label: 'Ervas & Temperos', defaultTempC: 4.0 },
];

export const TICKET_STATUS_META: Record<
  TicketStatus,
  { label: string; colorClass: string; hex: string }
> = {
  agendado: {
    label: 'Agendado',
    colorClass: 'text-[#94B8D8]',
    hex: '#94B8D8',
  },
  carregando: {
    label: 'Carregando na Doca',
    colorClass: 'text-[#36CFFF]',
    hex: '#36CFFF',
  },
  em_rota: {
    label: 'Em Rota',
    colorClass: 'text-[#22C55E]',
    hex: '#22C55E',
  },
  entregue: {
    label: 'Entregue',
    colorClass: 'text-[#60A5FA]',
    hex: '#60A5FA',
  },
  alerta: {
    label: 'Alerta Operacional',
    colorClass: 'text-[#F59E0B]',
    hex: '#F59E0B',
  },
};

export const PRIORITY_LABELS: Record<TicketPriority, string> = {
  normal: 'Normal',
  alta: 'Alta',
  urgente: 'Urgente',
};

export const ALLOWED_STATUS_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  agendado: ['carregando', 'alerta'],
  carregando: ['em_rota', 'alerta', 'agendado'],
  em_rota: ['entregue', 'alerta'],
  alerta: ['carregando', 'em_rota', 'entregue'],
  entregue: [],
};

export const NEXT_PRIMARY_STATUS: Partial<Record<TicketStatus, TicketStatus>> = {
  agendado: 'carregando',
  carregando: 'em_rota',
  em_rota: 'entregue',
  alerta: 'em_rota',
};

export const ARCHITECTURAL_SECTORS: ArchitecturalSector[] = [
  {
    id: 'overview',
    presetId: 'overview',
    name: 'Complexo Logístico Argos',
    shortName: 'Vista Geral',
    code: 'HUB-SP01',
    areaSqm: 17600,
    elevationM: 12.8,
    thermalRange: '1°C a 8°C (10 Docas Frias)',
    description:
      'Complexo integrado com Galpão Frigorífico (7 docas de coleta refrigeradas), Fábrica de Beneficiamento (3 docas de entrega refrigeradas) e Portaria LPR.',
    position: [0, 0, 0],
    cameraPos: [-26, 30, 62],
    cameraTarget: [-4.5, 3.0, 1.0],
  },
  {
    id: 'cold_docks',
    presetId: 'cold_docks',
    name: 'Galpão Frigorífico · 7 Docas Coleta',
    shortName: 'Galpão (7 Coleta)',
    code: 'SETOR-A',
    areaSqm: 7900,
    elevationM: 12.8,
    thermalRange: '1.0°C a 8.0°C',
    description:
      'Sete docas niveladoras herméticas e refrigeradas para coleta de mercadoria (DOCA-01 a DOCA-07) com abrigos infláveis, condensadores ativos e câmaras frias internas.',
    position: [-18.5, 5, -13],
    cameraPos: [-26, 16.5, 26],
    cameraTarget: [-18.5, 3.5, -8],
    dockIds: ['DOCA-01', 'DOCA-02', 'DOCA-03', 'DOCA-04', 'DOCA-05', 'DOCA-06', 'DOCA-07'],
  },
  {
    id: 'sorting',
    presetId: 'sorting',
    name: 'Fábrica · 3 Docas Entrega',
    shortName: 'Fábrica (3 Entrega)',
    code: 'SETOR-B',
    areaSqm: 4300,
    elevationM: 11.2,
    thermalRange: '1.0°C a 6.0°C',
    description:
      'Unidade fabril refrigerada conectada ao galpão, equipada com linhas de triagem, cobertura solar shed e 3 docas frias exclusivas para entrega (DOCA-08 a DOCA-10).',
    position: [14.5, 4.8, -12.5],
    cameraPos: [30, 16, 18],
    cameraTarget: [14.5, 3.8, -8],
    dockIds: ['DOCA-08', 'DOCA-09', 'DOCA-10'],
  },
  {
    id: 'yard',
    presetId: 'yard',
    name: 'Portaria LPR & Pátio de Manobras',
    shortName: 'Portaria & Pátio',
    code: 'SETOR-C',
    areaSqm: 5400,
    elevationM: 9.6,
    thermalRange: 'Ambiente Externo',
    description:
      'Complexo ampliado de portaria com pórtico LPR de faixa dupla, balança rodoviária, central de controle envidraçada, cancela automatizada e pátio das 10 docas refrigeradas.',
    position: [0, 2, 24],
    cameraPos: [18, 17, 56],
    cameraTarget: [-2, 4.0, 26],
  },
];

export const DOCK_COORDINATES: Record<DockId, [number, number, number]> = {
  'DOCA-01': [-32.9, 0, -2.2],
  'DOCA-02': [-28.1, 0, -2.2],
  'DOCA-03': [-23.3, 0, -2.2],
  'DOCA-04': [-18.5, 0, -2.2],
  'DOCA-05': [-13.7, 0, -2.2],
  'DOCA-06': [-8.9, 0, -2.2],
  'DOCA-07': [-4.1, 0, -2.2],
  'DOCA-08': [9.7, 0, -2.2],
  'DOCA-09': [14.5, 0, -2.2],
  'DOCA-10': [19.3, 0, -2.2],
};

export function normalizeBrazilianPlate(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 7);
}

export function isValidBrazilianPlate(raw: string): boolean {
  const clean = normalizeBrazilianPlate(raw);
  // Standard ABC1234 or Mercosul ABC1D23
  return /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(clean);
}

export function formatPlateDisplay(raw: string): string {
  const clean = normalizeBrazilianPlate(raw);
  if (clean.length !== 7) return raw.trim().toUpperCase();
  return `${clean.slice(0, 3)}-${clean.slice(3)}`;
}

export function evaluateColdChainRisk(
  currentTempC: number,
  targetTempC: number,
): ThermalRiskLevel {
  const delta = Math.abs(currentTempC - targetTempC);
  if (delta >= 3.0) return 'critico';
  if (delta >= 1.5) return 'alerta';
  return 'nominal';
}

export function canTransitionStatus(from: TicketStatus, to: TicketStatus): boolean {
  if (from === to) return true;
  return ALLOWED_STATUS_TRANSITIONS[from].includes(to);
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

const VALID_PRIORITIES: TicketPriority[] = ['normal', 'alta', 'urgente'];
const VALID_CATEGORIES: CargoCategory[] = [
  'folhosas',
  'frutas',
  'legumes',
  'organicos',
  'flores_ervas',
];

export function validateTicketPayload(
  input: Partial<CreateTicketPayload>,
): ValidationResult {
  const errors: Record<string, string> = {};

  const productName = (input.productName ?? '').trim();
  if (productName.length < 3) {
    errors.productName = 'Informe o produto hortigranjeiro (mínimo 3 caracteres).';
  } else if (productName.length > 80) {
    errors.productName = 'Nome do produto deve ter no máximo 80 caracteres.';
  }

  if (!input.cargoCategory || !VALID_CATEGORIES.includes(input.cargoCategory)) {
    errors.cargoCategory = 'Selecione uma categoria válida de carga.';
  }

  const origin = (input.origin ?? '').trim();
  if (origin.length < 3) {
    errors.origin = 'Informe a origem da viagem.';
  } else if (origin.length > 90) {
    errors.origin = 'Origem deve ter no máximo 90 caracteres.';
  }

  const destination = (input.destination ?? '').trim();
  if (destination.length < 3) {
    errors.destination = 'Informe o destino da entrega.';
  } else if (destination.length > 90) {
    errors.destination = 'Destino deve ter no máximo 90 caracteres.';
  }

  const driverName = (input.driverName ?? '').trim();
  if (driverName.length < 3) {
    errors.driverName = 'Informe o nome completo do motorista.';
  } else if (driverName.length > 70) {
    errors.driverName = 'Nome do motorista deve ter no máximo 70 caracteres.';
  }

  if (!isValidBrazilianPlate(input.vehiclePlate ?? '')) {
    errors.vehiclePlate = 'Informe uma placa válida (ex.: ARG4E28 ou ABC-1234).';
  }

  if (!input.dockId || !DOCK_IDS.includes(input.dockId)) {
    errors.dockId = 'Selecione uma doca entre DOCA-01 e DOCA-10.';
  }

  const weightKg = Number(input.weightKg);
  if (!Number.isFinite(weightKg) || weightKg < 100 || weightKg > 45000) {
    errors.weightKg = 'Peso da carga deve estar entre 100 kg e 45.000 kg.';
  }

  const targetTempC = Number(input.targetTempC);
  if (!Number.isFinite(targetTempC) || targetTempC < -25 || targetTempC > 25) {
    errors.targetTempC = 'Temperatura alvo deve estar entre -25°C e 25°C.';
  }

  if (!input.priority || !VALID_PRIORITIES.includes(input.priority)) {
    errors.priority = 'Selecione uma prioridade válida.';
  }

  const departureTime = (input.departureTime ?? '').trim();
  if (!departureTime) {
    errors.departureTime = 'Defina o horário de saída previsto.';
  }

  const estimatedArrival = (input.estimatedArrival ?? '').trim();
  if (!estimatedArrival) {
    errors.estimatedArrival = 'Defina a previsão de chegada.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function filterTickets(
  tickets: TripTicket[],
  filters: TicketFilters,
): TripTicket[] {
  const query = filters.search.trim().toLowerCase();
  return tickets.filter((ticket) => {
    if (filters.status !== 'todos' && ticket.status !== filters.status) {
      return false;
    }
    if (filters.dockId !== 'todas' && ticket.dockId !== filters.dockId) {
      return false;
    }
    if (query.length > 0) {
      const haystack = [
        ticket.code,
        ticket.productName,
        ticket.origin,
        ticket.destination,
        ticket.driverName,
        ticket.vehiclePlate,
        ticket.dockId,
        ticket.createdByName,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function computeLogisticsKpis(tickets: TripTicket[]): LogisticsKpis {
  const occupiedDocks = new Set<DockId>();
  let activeTrips = 0;
  let loadingCount = 0;
  let deliveredCount = 0;
  let alertCount = 0;
  let totalWeightKg = 0;

  for (const ticket of tickets) {
    totalWeightKg += ticket.weightKg;
    if (ticket.status === 'em_rota') activeTrips += 1;
    if (ticket.status === 'carregando') {
      loadingCount += 1;
      occupiedDocks.add(ticket.dockId);
    }
    if (ticket.status === 'agendado') {
      occupiedDocks.add(ticket.dockId);
    }
    if (ticket.status === 'entregue') deliveredCount += 1;
    if (
      ticket.status === 'alerta' ||
      evaluateColdChainRisk(ticket.currentTempC, ticket.targetTempC) !== 'nominal'
    ) {
      alertCount += 1;
    }
  }

  return {
    totalTickets: tickets.length,
    activeTrips,
    loadingCount,
    deliveredCount,
    alertCount,
    totalWeightTons: Math.round((totalWeightKg / 1000) * 10) / 10,
    occupiedDocksCount: occupiedDocks.size,
  };
}
