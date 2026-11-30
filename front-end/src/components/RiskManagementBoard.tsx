import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  MapPin,
  Radar,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Truck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  computeRiskKpis,
  computeRiskScore,
  createDefaultRiskChecklist,
  evaluateRoutePreventiveRisk,
  RISK_OCCURRENCE_CATEGORY_LABELS,
  ROUTE_RISK_LEVEL_META,
  validateRiskDecisionPayload,
  validateRiskOccurrencePayload,
} from '../utils/riskManagementLogic.ts';
import { GATE_STATUS_META } from '../utils/gatehouseLogic.ts';
import { DOCK_METADATA, TICKET_STATUS_META } from '../utils/ticketsLogic.ts';
import type {
  AdmRiskNotification,
  CreateRiskOccurrencePayload,
  GateEntry,
  GpsVehicleState,
  RiskChecklist,
  RiskDecisionPayload,
  RiskOccurrenceCategory,
  RouteRiskLevel,
  RouteRiskOccurrence,
} from '../types/logistics.ts';
import { useLanguage } from '../i18n.tsx';

interface RiskManagementBoardProps {
  gateEntries: GateEntry[];
  notifications: AdmRiskNotification[];
  occurrences: RouteRiskOccurrence[];
  inRouteVehicles: GpsVehicleState[];
  loading: boolean;
  error: string | null;
  busyEntryId: string | null;
  onRefresh: () => void;
  onDecideGateRisk: (id: string, payload: RiskDecisionPayload) => Promise<void>;
  onAcknowledgeNotification: (id: string) => Promise<void>;
  onCreateOccurrence: (payload: CreateRiskOccurrencePayload) => Promise<void>;
  onResolveOccurrence: (id: string) => Promise<void>;
  onTrackVehicleInGps: (plate: string) => void;
  onGoToPortaria: () => void;
}

type RiskSection = 'analise' | 'monitoramento';
type QueueFilter = 'pendentes' | 'bloqueados' | 'aprovados' | 'todos';

export function RiskManagementBoard({
  gateEntries,
  notifications,
  occurrences,
  inRouteVehicles,
  loading,
  error,
  busyEntryId,
  onRefresh,
  onDecideGateRisk,
  onAcknowledgeNotification,
  onCreateOccurrence,
  onResolveOccurrence,
  onTrackVehicleInGps,
  onGoToPortaria,
}: RiskManagementBoardProps) {
  const { t } = useLanguage();
  const [section, setSection] = useState<RiskSection>('analise');
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('pendentes');
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);

  // Analysis workstation local form state
  const [checklist, setChecklist] = useState<RiskChecklist>(createDefaultRiskChecklist(true));
  const [decisionReason, setDecisionReason] = useState('');
  const [decisionErrors, setDecisionErrors] = useState<Record<string, string>>({});
  const [submittingDecision, setSubmittingDecision] = useState(false);
  const [decisionFeedback, setDecisionFeedback] = useState<{
    tone: 'approved' | 'blocked';
    message: string;
    values?: Record<string, string | number>;
  } | null>(null);

  // Preventive route monitoring occurrence form
  const [occVehicleId, setOccVehicleId] = useState('');
  const [occCategory, setOccCategory] = useState<RiskOccurrenceCategory>('verificacao_preventiva');
  const [occLevel, setOccLevel] = useState<RouteRiskLevel>('moderado');
  const [occSummary, setOccSummary] = useState('');
  const [occAction, setOccAction] = useState('');
  const [occErrors, setOccErrors] = useState<Record<string, string>>({});
  const [submittingOcc, setSubmittingOcc] = useState(false);

  const kpis = useMemo(
    () => computeRiskKpis(gateEntries, notifications, inRouteVehicles, occurrences),
    [gateEntries, notifications, inRouteVehicles, occurrences],
  );

  const filteredGateQueue = useMemo(() => {
    return gateEntries.filter((entry) => {
      if (queueFilter === 'pendentes') return entry.status === 'em_analise_gr';
      if (queueFilter === 'bloqueados') return entry.status === 'bloqueado_gr';
      if (queueFilter === 'aprovados') return entry.riskAssessment?.status === 'aprovado';
      return true;
    });
  }, [gateEntries, queueFilter]);

  // Auto-select first matching entry when filter changes
  useEffect(() => {
    if (selectedEntryId && filteredGateQueue.some((e) => e.id === selectedEntryId)) {
      return;
    }
    const next = filteredGateQueue[0] ?? gateEntries[0] ?? null;
    setSelectedEntryId(next ? next.id : null);
  }, [filteredGateQueue, gateEntries, selectedEntryId]);

  const selectedEntry = useMemo(
    () => gateEntries.find((e) => e.id === selectedEntryId) ?? null,
    [gateEntries, selectedEntryId],
  );

  // Hydrate checklist & reason whenever selected entry changes
  useEffect(() => {
    if (!selectedEntry) return;
    const hasTrailer = selectedEntry.vehicleCombination === 'cavalo_carreta';
    setChecklist(
      selectedEntry.riskAssessment?.checklist ?? createDefaultRiskChecklist(hasTrailer),
    );
    setDecisionReason(selectedEntry.riskAssessment?.reason ?? '');
    setDecisionErrors({});
  }, [selectedEntry]);

  const activeRouteVehicles = useMemo(
    () => inRouteVehicles.filter((v) => v.status === 'em_rota' || v.status === 'alerta'),
    [inRouteVehicles],
  );

  useEffect(() => {
    if (!occVehicleId && activeRouteVehicles.length > 0) {
      setOccVehicleId(activeRouteVehicles[0].ticketId);
    }
  }, [activeRouteVehicles, occVehicleId]);

  const selectedHasTrailer = selectedEntry?.vehicleCombination === 'cavalo_carreta';
  const liveScore = useMemo(
    () => computeRiskScore(checklist, Boolean(selectedHasTrailer)),
    [checklist, selectedHasTrailer],
  );

  const handleDecision = async (decision: 'aprovado' | 'reprovado') => {
    if (!selectedEntry) return;
    const payload: RiskDecisionPayload = {
      decision,
      checklist,
      reason: decisionReason.trim(),
    };
    const validation = validateRiskDecisionPayload(payload, Boolean(selectedHasTrailer));
    if (!validation.valid) {
      setDecisionErrors(validation.errors);
      return;
    }
    setDecisionErrors({});
    setSubmittingDecision(true);
    try {
      await onDecideGateRisk(selectedEntry.id, payload);
      setDecisionFeedback(
        decision === 'aprovado'
          ? {
              tone: 'approved',
              message: 'Liberação de Risco emitida para {plate}. SMS e WhatsApp com link do sistema disparados ao condutor.',
              values: { plate: selectedEntry.vehiclePlate },
            }
          : {
              tone: 'blocked',
              message: 'Entrada de {plate} bloqueada pelo GR. Notificação enviada ao ADM Logístico.',
              values: { plate: selectedEntry.vehiclePlate },
            },
      );
      setDecisionReason('');
    } finally {
      setSubmittingDecision(false);
    }
  };

  const handleSubmitOccurrence = async (e: FormEvent) => {
    e.preventDefault();
    const targetVehicle = activeRouteVehicles.find((v) => v.ticketId === occVehicleId);
    const payload: CreateRiskOccurrencePayload = {
      ticketId: targetVehicle?.ticketId ?? '',
      ticketCode: targetVehicle?.code ?? '',
      vehiclePlate: targetVehicle?.vehiclePlate ?? '',
      driverName: targetVehicle?.driverName ?? '',
      level: occLevel,
      category: occCategory,
      summary: occSummary,
      actionTaken: occAction,
    };

    const validation = validateRiskOccurrencePayload(payload);
    if (!validation.valid) {
      setOccErrors(validation.errors);
      return;
    }

    setOccErrors({});
    setSubmittingOcc(true);
    try {
      await onCreateOccurrence(payload);
      setOccSummary('');
      setOccAction('');
    } finally {
      setSubmittingOcc(false);
    }
  };

  const unreadNotifications = notifications.filter((n) => !n.acknowledged);

  return (
    <div className="h-full overflow-y-auto bg-[#071426] px-6 py-4 lg:px-10">
      <div className="mx-auto max-w-[1380px] space-y-4">
        {/* Header Row */}
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#36CFFF]/15 pb-3.5">
          <div>
            <p className="text-xs font-medium text-[#36CFFF]">
              {t('RAIA 5 · Central de Vigilância Argos Panoptes')}
            </p>
            <h1 className="mt-0.5 font-display text-xl font-bold text-[#F4F7FB]">
              {t('Gerenciamento de Risco (GR)')}
            </h1>
            <p className="mt-0.5 text-xs text-[#94B8D8]">
              {t('Análise pré-entrada de Cavalo, Carreta e Condutor, liberação de SMS/WhatsApp, bloqueio com alerta ao ADM e monitoramento preventivo em rota.')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="tablist"
              aria-label={t('Seções do Gerenciamento de Risco')}
              className="flex items-center gap-1 rounded-xl border border-[#36CFFF]/18 bg-[#0B1C33] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={section === 'analise'}
                onClick={() => setSection('analise')}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  section === 'analise'
                    ? 'bg-[#1677FF] text-[#F4F7FB]'
                    : 'text-[#94B8D8] hover:text-[#F4F7FB]'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('Análise Pré-Entrada')} ({kpis.pendingAnalysis})</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={section === 'monitoramento'}
                onClick={() => setSection('monitoramento')}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  section === 'monitoramento'
                    ? 'bg-[#1677FF] text-[#F4F7FB]'
                    : 'text-[#94B8D8] hover:text-[#F4F7FB]'
                }`}
              >
                <Radar className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('Monitoramento em Rota')} ({kpis.monitoredInRoute})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-[#36CFFF]/20 bg-[#102A43] px-3.5 py-2 text-xs font-medium text-[#CFE0F0] hover:border-[#36CFFF]/45 hover:text-[#F4F7FB] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{t('Sincronizar')}</span>
            </button>
          </div>
        </div>

        {/* Clean Unboxed KPI Strip */}
        <div className="grid grid-cols-2 gap-5 border-b border-[#36CFFF]/15 pb-3.5 md:grid-cols-4">
          <div>
            <div className="text-xs text-[#94B8D8]">{t('Aguardando Análise GR')}</div>
            <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-[#A78BFA]">
              {kpis.pendingAnalysis}
            </div>
          </div>
          <div className="border-l border-[#36CFFF]/12 pl-5">
            <div className="text-xs text-[#94B8D8]">{t('Liberações Emitidas')}</div>
            <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-emerald-400">
              {kpis.approvedReleases}
            </div>
          </div>
          <div className="border-l border-[#36CFFF]/12 pl-5">
            <div className="text-xs text-[#94B8D8]">{t('Bloqueios (ADM Notificado)')}</div>
            <div
              className={`mt-0.5 font-mono text-2xl font-semibold tabular-nums ${
                kpis.blockedEntries > 0 ? 'text-rose-400' : 'text-[#94B8D8]'
              }`}
            >
              {kpis.blockedEntries}
            </div>
          </div>
          <div className="border-l border-[#36CFFF]/12 pl-5">
            <div className="text-xs text-[#94B8D8]">{t('Viagens sob Vigilância GR')}</div>
            <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-[#36CFFF]">
              {kpis.monitoredInRoute}
              {kpis.criticalRouteRisks > 0 && (
                <span className="ml-2 text-xs font-medium text-rose-400">
                  ({kpis.criticalRouteRisks} {t('crítico')})
                </span>
              )}
            </div>
          </div>
        </div>

        {decisionFeedback && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${
              decisionFeedback.tone === 'approved'
                ? 'border-emerald-400/35 bg-emerald-950/35 text-emerald-200'
                : 'border-rose-400/35 bg-rose-950/35 text-rose-200'
            }`}
          >
            <span>{t(decisionFeedback.message, decisionFeedback.values)}</span>
            <button
              type="button"
              onClick={() => setDecisionFeedback(null)}
              className="text-[11px] font-medium opacity-80 hover:opacity-100"
            >
              {t('Fechar')}
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-amber-400/35 bg-[#102A43] px-4 py-3 text-xs text-amber-300"
          >
            {t(error)}
          </div>
        )}

        {/* Active ADM Block Notifications Banner */}
        {unreadNotifications.length > 0 && (
          <div
            role="region"
            aria-label={t('Alertas de bloqueio GR enviados ao ADM Logístico')}
            className="rounded-2xl border border-rose-400/35 bg-rose-950/30 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-rose-300">
                <BellRing className="h-4 w-4" aria-hidden="true" />
                <span>
                  {t('Notificações de Bloqueio enviadas ao ADM Logístico')} ({unreadNotifications.length})
                </span>
              </div>
            </div>
            <div className="mt-3 space-y-2">
              {unreadNotifications.map((noti) => (
                <div
                  key={noti.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-400/20 bg-[#071426]/85 px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <span className="font-mono font-bold text-[#F4F7FB]">
                      {noti.vehiclePlate}
                      {noti.trailerPlate ? ` + ${noti.trailerPlate}` : ''}
                    </span>{' '}
                    <span className="text-[#94B8D8]">
                      ({noti.protocol} · {noti.driverName})
                    </span>
                    <div className="mt-0.5 text-rose-200">{t('Motivo GR:')} {t(noti.reason)}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onAcknowledgeNotification(noti.id)}
                    className="whitespace-nowrap rounded-lg border border-rose-400/35 bg-rose-950/60 px-3 py-1.5 text-[11px] font-medium text-rose-100 hover:bg-rose-900/60"
                  >
                    {t('Dar Ciência ADM')}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ============================================================
            SECTION 1: ANÁLISE DE RISCO PRÉ-ENTRADA (CAVALO, CARRETA & CONDUTOR)
           ============================================================ */}
        {section === 'analise' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Queue Column */}
            <section
              aria-label={t('Fila de análise de risco de portaria')}
              className="flex flex-col rounded-2xl border border-[#36CFFF]/16 bg-[#0B1C33] p-5 lg:col-span-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#36CFFF]/12 pb-3.5">
                <div>
                  <h2 className="font-display text-sm font-semibold text-[#F4F7FB]">
                    {t('Fila de Análise de Risco')}
                  </h2>
                  <p className="text-[11px] text-[#94B8D8]">
                    {t('Selecione um conjunto da portaria para emitir Liberação ou Bloqueio')}
                  </p>
                </div>
              </div>

              <div
                className="mt-3 flex flex-wrap gap-1 rounded-xl border border-[#36CFFF]/15 bg-[#071426] p-1"
                role="tablist"
                aria-label={t('Filtrar fila de análise GR')}
              >
                {(
                  [
                    { value: 'pendentes', label: `${t('Pendentes')} (${kpis.pendingAnalysis})` },
                    { value: 'bloqueados', label: `${t('Bloqueados')} (${kpis.blockedEntries})` },
                    { value: 'aprovados', label: t('Aprovados') },
                    { value: 'todos', label: t('Todos') },
                  ] as { value: QueueFilter; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={queueFilter === tab.value}
                    onClick={() => setQueueFilter(tab.value)}
                    className={`flex-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors ${
                      queueFilter === tab.value
                        ? 'bg-[#1677FF] text-[#F4F7FB]'
                        : 'text-[#94B8D8] hover:text-[#F4F7FB]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="argos-scrollbar mt-3 max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
                {filteredGateQueue.length === 0 ? (
                  <div className="rounded-xl border border-[#36CFFF]/12 bg-[#071426] px-4 py-8 text-center text-xs text-[#94B8D8]">
                    {t('Nenhum veículo neste filtro de análise GR. Registre uma chegada de terceiro na Portaria para iniciar nova análise.')}
                  </div>
                ) : (
                  filteredGateQueue.map((entry) => {
                    const selected = entry.id === selectedEntry?.id;
                    const grStatus = entry.riskAssessment?.status ?? 'pendente';
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => setSelectedEntryId(entry.id)}
                        className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                          selected
                            ? 'border-[#36CFFF]/65 bg-[#102A43]'
                            : 'border-[#36CFFF]/12 bg-[#071426] hover:border-[#36CFFF]/35'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-bold text-[#F4F7FB]">
                              {entry.vehiclePlate}
                            </span>
                            {entry.trailerPlate && (
                              <span className="font-mono text-[11px] text-[#36CFFF]">
                                + {entry.trailerPlate}
                              </span>
                            )}
                          </div>
                          <span
                            className={`text-[11px] font-semibold ${
                              grStatus === 'aprovado'
                                ? 'text-emerald-400'
                                : grStatus === 'reprovado'
                                  ? 'text-rose-400'
                                  : 'text-[#A78BFA]'
                            }`}
                          >
                            {grStatus === 'aprovado'
                              ? entry.riskAssessment.releaseCode ?? t('Aprovado')
                              : grStatus === 'reprovado'
                                ? t('Bloqueado GR')
                                : t('Análise Pendente')}
                          </span>
                        </div>
                        <div className="mt-1 text-xs font-medium text-[#E2ECF5]">
                          {entry.driverName} ·{' '}
                          <span className="font-normal text-[#94B8D8]">{entry.carrierName}</span>
                        </div>
                        <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-[#7F9EB8]">
                          <span>
                            {entry.protocol} ·{' '}
                            {entry.vehicleCombination === 'cavalo_carreta'
                              ? t('Cavalo + Carreta')
                              : t('Veículo Simples')}
                          </span>
                          <span className={GATE_STATUS_META[entry.status].colorClass}>
                            {t(GATE_STATUS_META[entry.status].label)}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </section>

            {/* Right Workstation Column */}
            <section
              aria-label={t('Estação de análise de risco Cavalo, Carreta e Condutor')}
              className="rounded-2xl border border-[#36CFFF]/18 bg-[#102A43] p-5 sm:p-6 lg:col-span-7"
            >
              {!selectedEntry ? (
                <div className="flex h-full min-h-[360px] flex-col items-center justify-center text-center text-sm text-[#94B8D8]">
                  <ShieldCheck className="h-8 w-8 text-[#36CFFF]/50" aria-hidden="true" />
                  <p className="mt-3">{t('Selecione um registro à esquerda para auditar o risco.')}</p>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#36CFFF]/15 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono text-base font-bold text-[#F4F7FB]">
                          {selectedEntry.vehiclePlate}
                        </span>
                        {selectedEntry.trailerPlate && (
                          <span className="font-mono text-xs text-[#36CFFF]">
                            {t('Carreta')} {selectedEntry.trailerPlate}
                          </span>
                        )}
                        <span aria-hidden="true" className="text-[#5F7E9B]">
                          ·
                        </span>
                        <span className="font-mono text-[#94B8D8]">{selectedEntry.protocol}</span>
                      </div>
                      <p className="mt-1 text-xs text-[#CFE0F0]">
                        {selectedEntry.fleetType === 'propria'
                          ? t('Frota Própria (Da Casa)')
                          : t('Frota Terceirizada')}{' '}
                        · {selectedEntry.carrierName}
                      </p>
                    </div>

                    <div className="text-right">
                      <div className="text-[11px] text-[#94B8D8]">{t('Score de Conformidade GR')}</div>
                      <div
                        className={`font-mono text-2xl font-bold tabular-nums ${
                          liveScore >= 85
                            ? 'text-emerald-400'
                            : liveScore >= 60
                              ? 'text-amber-300'
                              : 'text-rose-400'
                        }`}
                      >
                        {liveScore}/100
                      </div>
                    </div>
                  </div>

                  {/* 3-Pillar Inspection Cards: Cavalo, Carreta, Condutor */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-[#36CFFF]/15 bg-[#071426] p-3.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#36CFFF]">
                        <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t('1. Cavalo Mecânico')}</span>
                      </div>
                      <div className="mt-1.5 font-mono text-sm font-bold text-[#F4F7FB]">
                        {selectedEntry.vehiclePlate}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#94B8D8]">
                        Leitura {selectedEntry.cameraId} ({selectedEntry.cameraConfidence}%)
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#36CFFF]/15 bg-[#071426] p-3.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#36CFFF]">
                        <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t('2. Carreta Acoplada')}</span>
                      </div>
                      <div className="mt-1.5 font-mono text-sm font-bold text-[#F4F7FB]">
                        {selectedHasTrailer && selectedEntry.trailerPlate
                          ? selectedEntry.trailerPlate
                          : t('Sem Carreta')}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#94B8D8]">
                        {selectedHasTrailer
                          ? t('Conjunto Cavalo + Carreta')
                          : t('Veículo Simples / Só Cavalo')}
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#36CFFF]/15 bg-[#071426] p-3.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#36CFFF]">
                        <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t('3. Condutor')}</span>
                      </div>
                      <div className="mt-1.5 truncate text-sm font-bold text-[#F4F7FB]">
                        {selectedEntry.driverName}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-[#94B8D8]">
                        {selectedEntry.driverPhone}
                      </div>
                    </div>
                  </div>

                  {/* Interactive Risk Checklist */}
                  <div className="space-y-2.5 rounded-xl border border-[#36CFFF]/15 bg-[#071426] p-4">
                    <div className="text-xs font-semibold text-[#F4F7FB]">
                      {t('Checklist Obrigatório de Gerenciamento de Risco')}
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {(
                        [
                          {
                            key: 'cavaloOk',
                            label: t('Cavalo Mecânico ({plate}) sem sinistro/restrição', {
                              plate: selectedEntry.vehiclePlate,
                            }),
                            disabled: false,
                          },
                          {
                            key: 'carretaOk',
                            label: selectedHasTrailer
                              ? t('Carreta ({plate}) regularizada', {
                                  plate: selectedEntry.trailerPlate ?? 'N/D',
                                })
                              : t('Carreta não aplicável (Veículo Simples)'),
                            disabled: !selectedHasTrailer,
                          },
                          {
                            key: 'condutorOk',
                            label: t('Condutor ({name}) — CNH e perfil validados', {
                              name: selectedEntry.driverName,
                            }),
                            disabled: false,
                          },
                          {
                            key: 'rntrcValid',
                            label: t('RNTRC / ANTT e cadastro da transportadora ativos'),
                            disabled: false,
                          },
                          {
                            key: 'rastreadorAtivo',
                            label: t('Espelhamento de rastreador satelital validado'),
                            disabled: false,
                          },
                        ] as { key: keyof RiskChecklist; label: string; disabled: boolean }[]
                      ).map((item) => {
                        const locked =
                          selectedEntry.status !== 'em_analise_gr' &&
                          selectedEntry.status !== 'bloqueado_gr';
                        return (
                          <label
                            key={item.key}
                            className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 text-xs transition-colors ${
                              checklist[item.key]
                                ? 'border-emerald-400/25 bg-emerald-950/20 text-[#F4F7FB]'
                                : 'border-rose-400/30 bg-rose-950/25 text-rose-200'
                            } ${locked || item.disabled ? 'opacity-65' : 'cursor-pointer'}`}
                          >
                            <input
                              type="checkbox"
                              checked={checklist[item.key]}
                              disabled={locked || item.disabled}
                              onChange={(e) =>
                                setChecklist((prev) => ({
                                  ...prev,
                                  [item.key]: e.target.checked,
                                }))
                              }
                              className="mt-0.5 h-4 w-4 accent-[#1677FF]"
                            />
                            <span>{item.label}</span>
                          </label>
                        );
                      })}
                    </div>
                    {decisionErrors.checklist && (
                      <p className="text-xs text-amber-300">{t(decisionErrors.checklist)}</p>
                    )}
                  </div>

                  {/* Decision State Banner OR Decision Controls */}
                  {selectedEntry.status !== 'em_analise_gr' &&
                  selectedEntry.status !== 'bloqueado_gr' ? (
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-400/35 bg-emerald-950/25 p-4">
                      <div className="space-y-1 text-xs">
                        <div className="flex items-center gap-2 font-semibold text-emerald-300">
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          <span>
                            {t('Liberação de Risco Emitida:')}{' '}
                            <span className="font-mono">
                              {selectedEntry.riskAssessment?.releaseCode ?? 'APROVADO'}
                            </span>
                          </span>
                        </div>
                        <p className="text-[#CFE0F0]">
                          {selectedEntry.riskAssessment?.reason ||
                            t('SMS e WhatsApp com link do sistema disparados ao condutor.')}
                        </p>
                        <p className="text-[11px] text-[#94B8D8]">
                          {t('Analista:')} {selectedEntry.riskAssessment?.analystName ?? t('Central GR')} ·
                          {t('Status atual na Portaria:')} {t(GATE_STATUS_META[selectedEntry.status].label)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onGoToPortaria}
                        className="whitespace-nowrap rounded-xl border border-[#36CFFF]/35 bg-[#071426] px-3.5 py-2 text-xs font-semibold text-[#36CFFF] hover:border-[#36CFFF]/70"
                      >
                        {t('Acompanhar na Portaria')}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      {selectedEntry.status === 'bloqueado_gr' && (
                        <div className="rounded-xl border border-rose-400/35 bg-rose-950/35 px-4 py-3 text-xs text-rose-200">
                          <div className="font-semibold text-rose-300">
                            {t('Entrada Bloqueada pelo Gerenciamento de Risco · ADM Logístico Notificado')}
                          </div>
                          <p className="mt-0.5">
                            {t('Motivo registrado:')} {t(selectedEntry.riskAssessment?.reason ?? '')}
                          </p>
                          <p className="mt-1 text-[11px] text-rose-300/80">
                            {t('Caso a pendência seja regularizada, você pode reanalisar e emitir a liberação abaixo.')}
                          </p>
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="gr-decision-reason"
                          className="mb-1 block text-xs font-medium text-[#CFE0F0]"
                        >
                          {t('Parecer do Analista GR (obrigatório para reprovação/bloqueio)')}
                        </label>
                        <textarea
                          id="gr-decision-reason"
                          rows={2}
                          value={decisionReason}
                          onChange={(e) => setDecisionReason(e.target.value)}
                          placeholder={t('Ex.: Documentação validada sem restrições ou motivo detalhado do bloqueio para o ADM Logístico...')}
                          className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2 text-xs text-[#F4F7FB] placeholder:text-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
                        />
                        {decisionErrors.reason && (
                          <p className="mt-1 text-xs text-amber-300">{t(decisionErrors.reason)}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                        <button
                          type="button"
                          disabled={submittingDecision || busyEntryId === selectedEntry.id}
                          onClick={() => void handleDecision('reprovado')}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-rose-400/45 bg-rose-950/70 px-4 py-2.5 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-900/70 disabled:opacity-50"
                        >
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          <span>{t('Reprovar e Bloquear Entrada')}</span>
                        </button>

                        <button
                          type="button"
                          disabled={submittingDecision || busyEntryId === selectedEntry.id}
                          onClick={() => void handleDecision('aprovado')}
                          className="argos-btn-glow inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-[#F4F7FB] transition-colors hover:bg-emerald-500 disabled:opacity-50"
                        >
                          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                          <span>{t('Aprovar e Emitir Liberação (SMS + WhatsApp)')}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ============================================================
            SECTION 2: MONITORAMENTO PREVENTIVO DE RISCO EM ROTA
           ============================================================ */}
        {section === 'monitoramento' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Active In-Route Vehicles Preventive Risk Board */}
            <section
              aria-label={t('Monitoramento preventivo de viagens em rota')}
              className="space-y-3 lg:col-span-7"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#F4F7FB]">
                    {t('Monitoramento Preventivo em Trânsito')} ({activeRouteVehicles.length})
                  </h2>
                  <p className="text-xs text-[#94B8D8]">
                    {t('Avaliação contínua de risco pós-saída da portaria até o encerramento do ticket')}
                  </p>
                </div>
              </div>

              {activeRouteVehicles.length === 0 ? (
                <div className="rounded-2xl border border-[#36CFFF]/15 bg-[#0B1C33] px-6 py-10 text-center text-sm text-[#94B8D8]">
                  {t('Nenhum caminhão em trânsito no momento.')}
                </div>
              ) : (
                activeRouteVehicles.map((vehicle) => {
                  const risk = evaluateRoutePreventiveRisk(vehicle, occurrences);
                  const levelMeta = ROUTE_RISK_LEVEL_META[risk.level];
                  const dockMeta = DOCK_METADATA[vehicle.dockId];

                  return (
                    <article
                      key={vehicle.ticketId}
                      className="rounded-2xl border border-[#36CFFF]/15 bg-[#0B1C33] p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono text-sm font-bold text-[#F4F7FB]">
                              {vehicle.vehiclePlate}
                            </span>
                            <span className="font-mono text-[#36CFFF]">{vehicle.code}</span>
                            <span
                              className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${levelMeta.badgeClass}`}
                            >
                              {t(levelMeta.label)}
                            </span>
                            <span
                              className={`text-[11px] font-medium ${TICKET_STATUS_META[vehicle.status].colorClass}`}
                            >
                              {t(TICKET_STATUS_META[vehicle.status].label)}
                            </span>
                          </div>
                          <div className="text-xs text-[#CFE0F0]">
                            {vehicle.productName} · {t('Motorista:')}{' '}
                            <span className="font-medium text-[#F4F7FB]">{vehicle.driverName}</span>
                          </div>
                          <div className="text-[11px] text-[#94B8D8]">
                            {vehicle.highway} · {t('Destino:')} {vehicle.destination} · {vehicle.dockId} (
                            {t(dockMeta.shortTag)})
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onTrackVehicleInGps(vehicle.vehiclePlate)}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#36CFFF]/30 bg-[#102A43] px-3 py-1.5 text-xs font-medium text-[#36CFFF] hover:border-[#36CFFF]/65"
                        >
                          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t('Rastrear no GPS')}</span>
                        </button>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#36CFFF]/10 pt-2.5 text-[11px]">
                        <div className="flex flex-wrap items-center gap-2 text-[#B7CCE0]">
                          <ShieldAlert
                            className={`h-3.5 w-3.5 ${levelMeta.colorClass}`}
                            aria-hidden="true"
                          />
                          <span>{risk.flags.map((flag) => t(flag)).join(' · ')}</span>
                        </div>
                        <div className="font-mono text-[#94B8D8] tabular-nums">
                          {vehicle.speedKmh} km/h · {vehicle.currentTempC.toFixed(1)}°C ·{' '}
                          {vehicle.remainingDistanceKm} km {t('restantes')}
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </section>

            {/* Right Column: Log Preventive Risk Occurrence + Active Feed */}
            <section
              aria-label={t('Registro de ações preventivas de risco em rota')}
              className="space-y-4 lg:col-span-5"
            >
              <form
                onSubmit={handleSubmitOccurrence}
                className="space-y-3.5 rounded-2xl border border-[#36CFFF]/18 bg-[#102A43] p-5"
                noValidate
              >
                <div className="border-b border-[#36CFFF]/12 pb-3">
                  <h2 className="font-display text-sm font-semibold text-[#F4F7FB]">
                    {t('Registrar Ação Preventiva em Rota')}
                  </h2>
                  <p className="text-[11px] text-[#94B8D8]">
                    {t('Documente checagens de risco, desvios ou alertas térmicos durante a viagem')}
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="gr-occ-vehicle"
                    className="mb-1 block text-xs font-medium text-[#CFE0F0]"
                  >
                    {t('Veículo em Trânsito')} *
                  </label>
                  <select
                    id="gr-occ-vehicle"
                    value={occVehicleId}
                    onChange={(e) => setOccVehicleId(e.target.value)}
                    className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3 py-2 text-xs text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
                  >
                    {activeRouteVehicles.map((v) => (
                      <option key={v.ticketId} value={v.ticketId}>
                        {v.vehiclePlate} · {v.code} — {v.destination}
                      </option>
                    ))}
                  </select>
                  {occErrors.ticketId && (
                    <p className="mt-1 text-xs text-amber-300">{t(occErrors.ticketId)}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="gr-occ-cat"
                      className="mb-1 block text-xs font-medium text-[#CFE0F0]"
                    >
                      {t('Categoria')}
                    </label>
                    <select
                      id="gr-occ-cat"
                      value={occCategory}
                      onChange={(e) =>
                        setOccCategory(e.target.value as RiskOccurrenceCategory)
                      }
                      className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3 py-2 text-xs text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
                    >
                      {(
                        Object.entries(RISK_OCCURRENCE_CATEGORY_LABELS) as [
                          RiskOccurrenceCategory,
                          string,
                        ][]
                      ).map(([val, label]) => (
                        <option key={val} value={val}>
                          {t(label)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="gr-occ-level"
                      className="mb-1 block text-xs font-medium text-[#CFE0F0]"
                    >
                      {t('Nível de Risco')}
                    </label>
                    <select
                      id="gr-occ-level"
                      value={occLevel}
                      onChange={(e) => setOccLevel(e.target.value as RouteRiskLevel)}
                      className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3 py-2 text-xs text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
                    >
                      <option value="baixo">{t('Baixo')}</option>
                      <option value="moderado">{t('Moderado')}</option>
                      <option value="critico">{t('Crítico')}</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="gr-occ-summary"
                    className="mb-1 block text-xs font-medium text-[#CFE0F0]"
                  >
                    {t('Evento Observado')} *
                  </label>
                  <input
                    id="gr-occ-summary"
                    type="text"
                    value={occSummary}
                    onChange={(e) => setOccSummary(e.target.value)}
                    placeholder={t('Ex.: Parada preventiva checada no KM 112 da Rod. Anhanguera')}
                    className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2 text-xs text-[#F4F7FB] placeholder:text-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
                  />
                  {occErrors.summary && (
                    <p className="mt-1 text-xs text-amber-300">{t(occErrors.summary)}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="gr-occ-action"
                    className="mb-1 block text-xs font-medium text-[#CFE0F0]"
                  >
                    {t('Tratativa Preventiva')}
                  </label>
                  <input
                    id="gr-occ-action"
                    type="text"
                    value={occAction}
                    onChange={(e) => setOccAction(e.target.value)}
                    placeholder={t('Ex.: Contato realizado com condutor; temperatura estabilizada')}
                    className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2 text-xs text-[#F4F7FB] placeholder:text-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingOcc || activeRouteVehicles.length === 0}
                  className="argos-btn-glow w-full rounded-xl bg-[#1677FF] px-4 py-2.5 text-xs font-semibold text-[#F4F7FB] hover:bg-[#2382ff] disabled:opacity-50"
                >
                  {submittingOcc ? t('Registrando...') : t('Registrar Evento no Monitoramento GR')}
                </button>
              </form>

              {/* Recent Preventive Occurrences Feed */}
              <div className="rounded-2xl border border-[#36CFFF]/15 bg-[#0B1C33] p-5">
                <h3 className="font-display text-sm font-semibold text-[#F4F7FB]">
                  {t('Ocorrências Preventivas')} ({occurrences.length})
                </h3>
                <div className="argos-scrollbar mt-3 max-h-[320px] space-y-2.5 overflow-y-auto pr-1">
                  {occurrences.length === 0 ? (
                    <p className="text-xs text-[#94B8D8]">
                      {t('Nenhuma ocorrência registrada até o momento.')}
                    </p>
                  ) : (
                    occurrences.map((occ) => {
                      const meta = ROUTE_RISK_LEVEL_META[occ.level];
                      return (
                        <div
                          key={occ.id}
                          className="rounded-xl border border-[#36CFFF]/12 bg-[#071426] p-3 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <AlertTriangle
                                className={`h-3.5 w-3.5 ${meta.colorClass}`}
                                aria-hidden="true"
                              />
                              <span className="font-mono font-bold text-[#F4F7FB]">
                                {occ.vehiclePlate}
                              </span>
                              <span className="text-[11px] text-[#94B8D8]">
                                {t(RISK_OCCURRENCE_CATEGORY_LABELS[occ.category])}
                              </span>
                            </div>
                            {occ.resolved ? (
                              <span className="text-[10px] font-medium text-emerald-400">
                                {t('Resolvida')}
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void onResolveOccurrence(occ.id)}
                                className="rounded-md border border-emerald-400/35 bg-emerald-950/50 px-2 py-0.5 text-[10px] font-medium text-emerald-300 hover:bg-emerald-900/60"
                              >
                                {t('Encerrar')}
                              </button>
                            )}
                          </div>
                          <p className="mt-1.5 text-[#E2ECF5]">{occ.summary}</p>
                          <p className="mt-1 text-[11px] text-[#94B8D8]">
                            {t('Tratativa:')} {occ.actionTaken} · {t('Por')} {occ.createdBy}
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
