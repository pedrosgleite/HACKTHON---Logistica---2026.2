import { evaluateColdChainRisk, formatPlateDisplay } from './ticketsLogic.ts';
import type {
  AdmRiskNotification,
  CreateRiskOccurrencePayload,
  GateEntry,
  GpsVehicleState,
  RiskAssessment,
  RiskChecklist,
  RiskDecisionPayload,
  RiskOccurrenceCategory,
  RouteRiskLevel,
  RouteRiskOccurrence,
} from '../types/logistics.ts';

export const RISK_OCCURRENCE_CATEGORY_LABELS: Record<RiskOccurrenceCategory, string> = {
  verificacao_preventiva: 'Verificação Preventiva',
  desvio_rota: 'Desvio de Rota',
  parada_nao_programada: 'Parada Não Programada',
  alerta_termico: 'Oscilação Térmica Baú',
  perda_sinal: 'Perda de Sinal Satelital',
};

export const ROUTE_RISK_LEVEL_META: Record<
  RouteRiskLevel,
  { label: string; colorClass: string; badgeClass: string }
> = {
  baixo: {
    label: 'Risco Baixo',
    colorClass: 'text-emerald-400',
    badgeClass: 'border-emerald-400/30 bg-emerald-950/50 text-emerald-300',
  },
  moderado: {
    label: 'Risco Moderado',
    colorClass: 'text-amber-300',
    badgeClass: 'border-amber-400/35 bg-amber-950/50 text-amber-200',
  },
  critico: {
    label: 'Risco Crítico',
    colorClass: 'text-rose-400',
    badgeClass: 'border-rose-400/40 bg-rose-950/55 text-rose-200',
  },
};

export function createDefaultRiskChecklist(hasTrailer: boolean): RiskChecklist {
  return {
    cavaloOk: true,
    carretaOk: hasTrailer ? true : true,
    condutorOk: true,
    rntrcValid: true,
    rastreadorAtivo: true,
  };
}

export function createPendingRiskAssessment(hasTrailer: boolean): RiskAssessment {
  const checklist = createDefaultRiskChecklist(hasTrailer);
  return {
    status: 'pendente',
    releaseCode: null,
    score: computeRiskScore(checklist, hasTrailer),
    checklist,
    reason: '',
    analystName: null,
    decidedAt: null,
    smsDispatchedAt: null,
  };
}

export function createAutoApprovedOwnFleetAssessment(nowIso: string): RiskAssessment {
  const checklist: RiskChecklist = {
    cavaloOk: true,
    carretaOk: true,
    condutorOk: true,
    rntrcValid: true,
    rastreadorAtivo: true,
  };
  return {
    status: 'aprovado',
    releaseCode: 'FROTA-PROPRIA-AUTO',
    score: 100,
    checklist,
    reason: 'Frota própria da casa — liberação automática via Cerca Eletrônica.',
    analystName: 'Cerca Eletrônica Argos',
    decidedAt: nowIso,
    smsDispatchedAt: null,
  };
}

/**
 * Computes a deterministic 0-100 compliance score for Cavalo, Carreta & Condutor.
 */
export function computeRiskScore(checklist: RiskChecklist, hasTrailer: boolean): number {
  const weights = hasTrailer
    ? {
        cavaloOk: 24,
        carretaOk: 20,
        condutorOk: 26,
        rntrcValid: 15,
        rastreadorAtivo: 15,
      }
    : {
        cavaloOk: 30,
        carretaOk: 0,
        condutorOk: 34,
        rntrcValid: 18,
        rastreadorAtivo: 18,
      };

  let total = 0;
  if (checklist.cavaloOk) total += weights.cavaloOk;
  if (hasTrailer && checklist.carretaOk) total += weights.carretaOk;
  if (checklist.condutorOk) total += weights.condutorOk;
  if (checklist.rntrcValid) total += weights.rntrcValid;
  if (checklist.rastreadorAtivo) total += weights.rastreadorAtivo;
  return Math.max(0, Math.min(100, total));
}

export function validateRiskDecisionPayload(
  input: Partial<RiskDecisionPayload>,
  hasTrailer: boolean,
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (input.decision !== 'aprovado' && input.decision !== 'reprovado') {
    errors.decision = 'Selecione Aprovar ou Reprovar a análise de risco.';
  }

  const checklist = input.checklist;
  if (!checklist) {
    errors.checklist = 'Informe o checklist de Cavalo, Carreta e Condutor.';
  } else if (input.decision === 'aprovado') {
    if (!checklist.cavaloOk || !checklist.condutorOk) {
      errors.checklist =
        'Para aprovar a liberação, Cavalo Mecânico e Condutor devem estar validados.';
    }
    if (hasTrailer && !checklist.carretaOk) {
      errors.checklist =
        'Para conjunto com Carreta acoplada, valide também a placa/documentação da Carreta.';
    }
  }

  const reason = (input.reason ?? '').trim();
  if (input.decision === 'reprovado' && reason.length < 8) {
    errors.reason =
      'Informe o motivo da reprovação (mín. 8 caracteres) para notificar o ADM Logístico.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

const VALID_LEVELS: RouteRiskLevel[] = ['baixo', 'moderado', 'critico'];
const VALID_CATEGORIES: RiskOccurrenceCategory[] = [
  'verificacao_preventiva',
  'desvio_rota',
  'parada_nao_programada',
  'alerta_termico',
  'perda_sinal',
];

export function validateRiskOccurrencePayload(
  input: Partial<CreateRiskOccurrencePayload>,
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (!(input.ticketId ?? '').trim()) {
    errors.ticketId = 'Selecione a viagem monitorada.';
  }
  if (!input.level || !VALID_LEVELS.includes(input.level)) {
    errors.level = 'Selecione o nível de risco.';
  }
  if (!input.category || !VALID_CATEGORIES.includes(input.category)) {
    errors.category = 'Selecione a categoria da ocorrência.';
  }
  if ((input.summary ?? '').trim().length < 6) {
    errors.summary = 'Descreva o evento preventivo observado (mín. 6 caracteres).';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export interface PreventiveRouteAssessment {
  level: RouteRiskLevel;
  flags: string[];
  openOccurrences: number;
}

/**
 * Evaluates preventive in-route risk for a live GPS vehicle combining
 * ticket status, cold-chain deviation, speed anomaly, and open GR occurrences.
 */
export function evaluateRoutePreventiveRisk(
  vehicle: GpsVehicleState,
  occurrences: RouteRiskOccurrence[],
): PreventiveRouteAssessment {
  const flags: string[] = [];
  const vehicleOpenOccs = occurrences.filter(
    (o) => !o.resolved && (o.ticketId === vehicle.ticketId || o.vehiclePlate === vehicle.vehiclePlate),
  );

  let score = 0;

  if (vehicle.status === 'alerta') {
    score += 2;
    flags.push('Status de alerta operacional em trânsito');
  }

  const thermalRisk = evaluateColdChainRisk(vehicle.currentTempC, vehicle.targetTempC);
  if (thermalRisk === 'critico') {
    score += 3;
    flags.push(
      `Desvio térmico crítico (${vehicle.currentTempC.toFixed(1)}°C vs alvo ${vehicle.targetTempC.toFixed(1)}°C)`,
    );
  } else if (thermalRisk === 'alerta') {
    score += 1;
    flags.push(
      `Oscilação térmica (${vehicle.currentTempC.toFixed(1)}°C vs alvo ${vehicle.targetTempC.toFixed(1)}°C)`,
    );
  }

  if (vehicle.status === 'em_rota' && vehicle.speedKmh < 20 && vehicle.progress > 0.05 && vehicle.progress < 0.95) {
    score += 2;
    flags.push('Parada prolongada ou baixa velocidade no corredor rodoviário');
  }

  if (vehicleOpenOccs.some((o) => o.level === 'critico')) {
    score += 3;
    flags.push('Ocorrência crítica aberta pelo GR');
  } else if (vehicleOpenOccs.some((o) => o.level === 'moderado')) {
    score += 1;
    flags.push('Ocorrência preventiva em acompanhamento');
  }

  if (flags.length === 0) {
    flags.push('Telemetria nominal · Corredor e cadeia fria sob vigilância');
  }

  const level: RouteRiskLevel =
    score >= 3 ? 'critico' : score >= 1 ? 'moderado' : 'baixo';

  return {
    level,
    flags,
    openOccurrences: vehicleOpenOccs.length,
  };
}

export function buildPostGrSmsWhatsappMessage(entry: {
  driverName: string;
  vehiclePlate: string;
  trailerPlate?: string | null;
  protocol: string;
  releaseCode: string;
}): string {
  const plate = formatPlateDisplay(entry.vehiclePlate);
  const trailerPart = entry.trailerPlate
    ? ` + Carreta ${formatPlateDisplay(entry.trailerPlate)}`
    : '';
  return `ARGOS GR & Portaria [SMS + WhatsApp]: Olá, ${entry.driverName}! Liberação de Risco ${entry.releaseCode} APROVADA para ${plate}${trailerPart} (${entry.protocol}). Acesse o link do sistema para finalizar o cadastro de carga e receber o direcionamento de doca.`;
}

export interface RiskDashboardKpis {
  pendingAnalysis: number;
  approvedReleases: number;
  blockedEntries: number;
  unreadAdmAlerts: number;
  monitoredInRoute: number;
  criticalRouteRisks: number;
}

export function computeRiskKpis(
  gateEntries: GateEntry[],
  notifications: AdmRiskNotification[],
  inRouteVehicles: GpsVehicleState[],
  occurrences: RouteRiskOccurrence[],
): RiskDashboardKpis {
  const pendingAnalysis = gateEntries.filter((g) => g.status === 'em_analise_gr').length;
  const approvedReleases = gateEntries.filter(
    (g) => g.riskAssessment?.status === 'aprovado',
  ).length;
  const blockedEntries = gateEntries.filter((g) => g.status === 'bloqueado_gr').length;
  const unreadAdmAlerts = notifications.filter((n) => !n.acknowledged).length;

  const activeRouteVehicles = inRouteVehicles.filter(
    (v) => v.status === 'em_rota' || v.status === 'alerta',
  );
  const criticalRouteRisks = activeRouteVehicles.filter(
    (v) => evaluateRoutePreventiveRisk(v, occurrences).level === 'critico',
  ).length;

  return {
    pendingAnalysis,
    approvedReleases,
    blockedEntries,
    unreadAdmAlerts,
    monitoredInRoute: activeRouteVehicles.length,
    criticalRouteRisks,
  };
}
