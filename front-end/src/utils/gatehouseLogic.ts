import {
  DOCK_IDS,
  formatPlateDisplay,
  isValidBrazilianPlate,
  normalizeBrazilianPlate,
} from './ticketsLogic.ts';
import type {
  CargoCategory,
  DockId,
  FleetContact,
  GateArrivalPayload,
  GateEntry,
  GateStatus,
  TicketPriority,
  TripTicket,
  WhatsAppCompletePayload,
} from '../types/logistics.ts';

export const KNOWN_FLEET_CONTACTS: FleetContact[] = [
  {
    plate: 'ARG-9C41',
    driverName: 'Marcos Vinícius Prado',
    driverPhone: '(19) 99812-4410',
    carrierName: 'Frota Própria Argos Horti',
    driverDocument: 'CNH 04829173620',
    fleetType: 'propria',
    vehicleCombination: 'simples',
    trailerPlate: null,
  },
  {
    plate: 'HGR-5A20',
    driverName: 'Aline Ferreira Santos',
    driverPhone: '(11) 98744-2901',
    carrierName: 'VerdeExpresso Logística',
    driverDocument: 'CNH 07294815504',
    fleetType: 'terceirizada',
    vehicleCombination: 'cavalo_carreta',
    trailerPlate: 'CRT-4J18',
  },
  {
    plate: 'FRT-6B83',
    driverName: 'Diego Rocha Nogueira',
    driverPhone: '(19) 99105-7732',
    carrierName: 'AgroRota Refrigerada',
    driverDocument: 'CNH 05129384712',
    fleetType: 'terceirizada',
    vehicleCombination: 'cavalo_carreta',
    trailerPlate: 'RBG-7D44',
  },
  {
    plate: 'VRD-1D55',
    driverName: 'Tatiane Gomes Lima',
    driverPhone: '(21) 99631-8049',
    carrierName: 'SulSudeste HortiTrans',
    driverDocument: 'CNH 06381920451',
    fleetType: 'terceirizada',
    vehicleCombination: 'simples',
    trailerPlate: null,
  },
  {
    plate: 'LGT-8E19',
    driverName: 'Renato Silveira Costa',
    driverPhone: '(31) 99420-6118',
    carrierName: 'Cadeia Fria Minas-SP',
    driverDocument: 'CNH 03948172655',
    fleetType: 'terceirizada',
    vehicleCombination: 'cavalo_carreta',
    trailerPlate: 'MGS-2F91',
  },
];

export const PORTARIA_LPR_CONTACTS = KNOWN_FLEET_CONTACTS.slice(0, 4);

export function lookupPortariaLprContact(plate: string): FleetContact | null {
  const clean = normalizeBrazilianPlate(plate);
  if (!clean) return null;
  return (
    PORTARIA_LPR_CONTACTS.find(
      (contact) => normalizeBrazilianPlate(contact.plate) === clean,
    ) ?? null
  );
}

export const GATE_STATUS_META: Record<
  GateStatus,
  { label: string; colorClass: string; stepIndex: number }
> = {
  em_analise_gr: {
    label: 'Análise de Risco (GR)',
    colorClass: 'text-[#A78BFA]',
    stepIndex: 0,
  },
  bloqueado_gr: {
    label: 'Bloqueado pelo GR',
    colorClass: 'text-rose-400',
    stepIndex: 0,
  },
  aguardando_whatsapp: {
    label: 'Aguardando SMS/WhatsApp',
    colorClass: 'text-[#F59E0B]',
    stepIndex: 1,
  },
  fila_espera: {
    label: 'Na Fila de Espera',
    colorClass: 'text-[#36CFFF]',
    stepIndex: 2,
  },
  chamado_doca: {
    label: 'Chamado para Doca',
    colorClass: 'text-[#60A5FA]',
    stepIndex: 3,
  },
  encostado: {
    label: 'Encostado na Doca',
    colorClass: 'text-[#22C55E]',
    stepIndex: 4,
  },
  liberado: {
    label: 'Saída Liberada',
    colorClass: 'text-[#94B8D8]',
    stepIndex: 5,
  },
};

export function normalizeBrazilianPhone(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 13);
}

export function isValidBrazilianPhone(raw: string): boolean {
  const digits = normalizeBrazilianPhone(raw);
  // 10 or 11 digits (DDD + number) or 12-13 with country code 55
  return (
    digits.length === 10 ||
    digits.length === 11 ||
    ((digits.length === 12 || digits.length === 13) && digits.startsWith('55'))
  );
}

export function formatPhoneDisplay(raw: string): string {
  let digits = normalizeBrazilianPhone(raw);
  if (digits.startsWith('55') && digits.length >= 12) {
    digits = digits.slice(2);
  }
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return raw.trim();
}

export function lookupFleetByPlate(plate: string): FleetContact | null {
  const clean = normalizeBrazilianPlate(plate);
  if (!clean) return null;
  return (
    KNOWN_FLEET_CONTACTS.find((c) => normalizeBrazilianPlate(c.plate) === clean) ??
    null
  );
}

export function validateGateArrivalPayload(input: Partial<GateArrivalPayload>): {
  valid: boolean;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  if (!isValidBrazilianPlate(input.vehiclePlate ?? '')) {
    errors.vehiclePlate = 'Placa inválida. Use formato Mercosul ou padrão (ex.: ARG-9C41).';
  }

  if (
    input.vehicleCombination === 'cavalo_carreta' &&
    !isValidBrazilianPlate(input.trailerPlate ?? '')
  ) {
    errors.trailerPlate = 'Informe a placa válida da Carreta acoplada (ex.: CRT-4J18).';
  }

  const matched = lookupFleetByPlate(input.vehiclePlate ?? '');
  const phone = (input.driverPhone ?? matched?.driverPhone ?? '').trim();
  if (!isValidBrazilianPhone(phone)) {
    errors.driverPhone = 'Informe o WhatsApp do condutor com DDD (ex.: (19) 99812-4410).';
  }

  const driverName = (input.driverName ?? matched?.driverName ?? '').trim();
  if (driverName.length < 3) {
    errors.driverName = 'Informe o nome do condutor identificado.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

const VALID_CATEGORIES: CargoCategory[] = [
  'folhosas',
  'frutas',
  'legumes',
  'organicos',
  'flores_ervas',
];
const VALID_PRIORITIES: TicketPriority[] = ['normal', 'alta', 'urgente'];

export function validateWhatsAppRegistration(
  input: Partial<WhatsAppCompletePayload>,
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (!(input.triageNoteId ?? '').trim()) {
    errors.triageNoteId = 'Selecione uma nota ativa da Triagem vinculada à placa.';
  }
  if ((input.driverName ?? '').trim().length < 3) {
    errors.driverName = 'Confirme o nome completo do condutor.';
  }
  if ((input.driverDocument ?? '').trim().length < 5) {
    errors.driverDocument = 'Informe o número da CNH ou CPF do condutor.';
  }
  if ((input.productName ?? '').trim().length < 3) {
    errors.productName = 'Informe o produto hortigranjeiro transportado.';
  }
  if (!input.cargoCategory || !VALID_CATEGORIES.includes(input.cargoCategory)) {
    errors.cargoCategory = 'Selecione a categoria da carga.';
  }
  if ((input.origin ?? '').trim().length < 3) {
    errors.origin = 'Informe a origem da carga.';
  }
  if ((input.destination ?? '').trim().length < 3) {
    errors.destination = 'Informe o destino da entrega.';
  }
  const weight = Number(input.estimatedWeightKg);
  if (!Number.isFinite(weight) || weight < 100 || weight > 45000) {
    errors.estimatedWeightKg = 'Peso estimado deve estar entre 100 kg e 45.000 kg.';
  }
  const temp = Number(input.targetTempC);
  if (!Number.isFinite(temp) || temp < -25 || temp > 25) {
    errors.targetTempC = 'Temperatura do baú deve estar entre -25°C e 25°C.';
  }
  if (!input.priority || !VALID_PRIORITIES.includes(input.priority)) {
    errors.priority = 'Selecione a prioridade da carga.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export interface DockOccupancyInfo {
  dockId: DockId;
  available: boolean;
  occupantLabel: string | null;
  occupantPlate: string | null;
  source: 'livre' | 'ticket' | 'portaria';
}

export function computeDockAvailability(
  tickets: TripTicket[],
  gateEntries: GateEntry[],
): DockOccupancyInfo[] {
  return DOCK_IDS.map((dockId) => {
    const activeGate = gateEntries.find(
      (g) =>
        g.assignedDockId === dockId &&
        (g.status === 'chamado_doca' || g.status === 'encostado'),
    );
    if (activeGate) {
      return {
        dockId,
        available: false,
        occupantLabel:
          activeGate.status === 'chamado_doca'
            ? `Reservada (${activeGate.driverName})`
            : activeGate.productName || activeGate.driverName,
        occupantPlate: activeGate.vehiclePlate,
        source: 'portaria',
      };
    }

    const activeTicket = tickets.find(
      (t) =>
        t.dockId === dockId &&
        (t.status === 'carregando' || t.status === 'agendado'),
    );
    if (activeTicket) {
      return {
        dockId,
        available: false,
        occupantLabel: activeTicket.productName,
        occupantPlate: activeTicket.vehiclePlate,
        source: 'ticket',
      };
    }

    return {
      dockId,
      available: true,
      occupantLabel: null,
      occupantPlate: null,
      source: 'livre',
    };
  });
}

export function getAvailableDocks(
  tickets: TripTicket[],
  gateEntries: GateEntry[],
): DockId[] {
  return computeDockAvailability(tickets, gateEntries)
    .filter((d) => d.available)
    .map((d) => d.dockId);
}

const PRIORITY_RANK: Record<TicketPriority, number> = {
  urgente: 0,
  alta: 1,
  normal: 2,
};

export function sortWaitingQueue(entries: GateEntry[]): GateEntry[] {
  return [...entries]
    .filter((e) => e.status === 'fila_espera')
    .sort((a, b) => {
      const pDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (pDiff !== 0) return pDiff;
      return new Date(a.arrivedAt).getTime() - new Date(b.arrivedAt).getTime();
    });
}

export function buildWhatsAppInviteMessage(entry: {
  driverName: string;
  vehiclePlate: string;
  protocol: string;
}): string {
  const plate = formatPlateDisplay(entry.vehiclePlate);
  return `Olá, ${entry.driverName}! A câmera da Portaria ARGOS IA Logistic identificou o veículo ${plate} (Protocolo ${entry.protocol}). Complete seu cadastro de carga e temperatura pelo WhatsApp para entrar na fila de docas refrigeradas.`;
}

export function buildWhatsAppDockCallMessage(
  entry: { driverName: string; vehiclePlate: string; protocol: string },
  dockId: DockId,
): string {
  const plate = formatPlateDisplay(entry.vehiclePlate);
  return `ARGOS Portaria: ${entry.driverName}, a ${dockId} acaba de vagar! Avance com o veículo ${plate} pela balança rodoviária e encoste na ${dockId} (${entry.protocol}).`;
}
