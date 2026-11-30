import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Copy,
  Eye,
  LogOut,
  MessageCircle,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import {
  buildWhatsAppInviteMessage,
  computeDockAvailability,
  GATE_STATUS_META,
  PORTARIA_LPR_CONTACTS,
  lookupFleetByPlate,
  sortWaitingQueue,
  validateGateArrivalPayload,
} from '../utils/gatehouseLogic.ts';
import { ApiError, argosApi } from '../services/api.ts';
import { DOCK_IDS, DOCK_METADATA, PRIORITY_LABELS } from '../utils/ticketsLogic.ts';
import type {
  DockId,
  FleetType,
  GateArrivalPayload,
  GateEntry,
  TripTicket,
  TransportPanelNote,
  VehicleCombinationType,
  WhatsAppCompletePayload,
} from '../types/logistics.ts';
import {
  findActiveTransportNotesForPlate,
  getActiveTransportNotes,
} from '../utils/transportNoteAllocation.ts';
import { WhatsAppRegistrationModal } from './WhatsAppRegistrationModal.tsx';
import { useLanguage } from '../i18n.tsx';

interface PortariaBoardProps {
  authToken: string;
  entries: GateEntry[];
  tickets: TripTicket[];
  loading: boolean;
  error: string | null;
  busyEntryId: string | null;
  onRefresh: () => void;
  onRegisterArrival: (payload: GateArrivalPayload) => Promise<void>;
  onCompleteWhatsApp: (id: string, payload: WhatsAppCompletePayload) => Promise<void>;
  onAssignDock: (id: string, dockId: DockId) => Promise<void>;
  onConfirmDock: (id: string) => Promise<void>;
  onReleaseEntry: (id: string) => Promise<void>;
  onFocusGateIn3D: () => void;
  onFocusDockIn3D: (dockId: DockId) => void;
  onOpenRiskManagement: () => void;
}

type GateFilter = 'ativos' | 'liberacao' | 'fila_espera' | 'patio' | 'todos';

const GATE_FILTERS: { value: GateFilter; label: string }[] = [
  { value: 'ativos', label: 'Ativos' },
  { value: 'liberacao', label: 'Liberação' },
  { value: 'fila_espera', label: 'Aguardando doca' },
  { value: 'patio', label: 'No pátio' },
  { value: 'todos', label: 'Todos' },
];

function matchesGateFilter(entry: GateEntry, filter: GateFilter) {
  if (filter === 'todos') return true;
  if (filter === 'ativos') return entry.status !== 'liberado';
  if (filter === 'liberacao') {
    return (
      entry.status === 'em_analise_gr' ||
      entry.status === 'bloqueado_gr' ||
      entry.status === 'aguardando_whatsapp'
    );
  }
  if (filter === 'fila_espera') return entry.status === 'fila_espera';
  return entry.status === 'chamado_doca' || entry.status === 'encostado';
}

export function PortariaBoard({
  authToken,
  entries,
  tickets,
  loading,
  error,
  busyEntryId,
  onRefresh,
  onRegisterArrival,
  onCompleteWhatsApp,
  onAssignDock,
  onConfirmDock,
  onReleaseEntry,
  onFocusGateIn3D,
  onFocusDockIn3D,
  onOpenRiskManagement,
}: PortariaBoardProps) {
  const { t, language } = useLanguage();
  // LPR Camera Capture Form state
  const [plateInput, setPlateInput] = useState('');
  const [fleetType, setFleetType] = useState<FleetType>('terceirizada');
  const [vehicleCombination, setVehicleCombination] =
    useState<VehicleCombinationType>('simples');
  const [trailerPlate, setTrailerPlate] = useState('');
  const [cameraId, setCameraId] = useState<'CAM-LPR-01' | 'CAM-LPR-02'>('CAM-LPR-01');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [carrierName, setCarrierName] = useState('');
  const [autoMatched, setAutoMatched] = useState(false);
  const [captureErrors, setCaptureErrors] = useState<Record<string, string>>({});
  const [capturing, setCapturing] = useState(false);

  // Queue filter & interactive modals/logs
  const [filter, setFilter] = useState<GateFilter>('ativos');
  const [waModalEntry, setWaModalEntry] = useState<GateEntry | null>(null);
  const [waSubmitting, setWaSubmitting] = useState(false);
  const [waServerError, setWaServerError] = useState<string | null>(null);
  const [triageNotes, setTriageNotes] = useState<TransportPanelNote[]>([]);
  const [triageNotesLoading, setTriageNotesLoading] = useState(false);
  const [triageNotesError, setTriageNotesError] = useState<string | null>(null);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [selectedDockByEntry, setSelectedDockByEntry] = useState<Record<string, DockId>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const dockMap = useMemo(
    () => computeDockAvailability(tickets, entries),
    [tickets, entries],
  );
  const availableDocks = useMemo(
    () => dockMap.filter((d) => d.available).map((d) => d.dockId),
    [dockMap],
  );
  const waitingQueue = useMemo(() => sortWaitingQueue(entries), [entries]);
  const nextInQueue = waitingQueue[0] ?? null;
  const waEntryId = waModalEntry?.id ?? '';
  const waEntryPlate = waModalEntry?.vehiclePlate ?? '';

  useEffect(() => {
    if (!waEntryId) {
      setTriageNotes([]);
      setTriageNotesError(null);
      setTriageNotesLoading(false);
      return;
    }

    let active = true;
    setTriageNotes([]);
    setTriageNotesError(null);
    setTriageNotesLoading(true);
    void argosApi
      .getGatehouseTransportNotes(authToken, waEntryId)
      .then(({ notes }) => {
        if (active) {
          const activeNotes = getActiveTransportNotes(notes);
          const plateMatches = findActiveTransportNotesForPlate(
            activeNotes,
            waEntryPlate,
          );
          const matchedIds = new Set(plateMatches.map((note) => note.id));
          setTriageNotes([
            ...plateMatches,
            ...activeNotes.filter((note) => !matchedIds.has(note.id)),
          ]);
        }
      })
      .catch((requestError) => {
        if (active) {
          setTriageNotesError(
            requestError instanceof ApiError
              ? requestError.message
              : t('Falha ao carregar as notas vinculadas à placa na Triagem.'),
          );
        }
      })
      .finally(() => {
        if (active) setTriageNotesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [authToken, waEntryId, waEntryPlate, t]);

  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => matchesGateFilter(entry, filter));
  }, [entries, filter]);

  const handlePlateChange = (raw: string) => {
    const upper = raw.toUpperCase();
    setPlateInput(upper);
    const matched = lookupFleetByPlate(upper);
    if (matched) {
      setDriverName(matched.driverName);
      setDriverPhone(matched.driverPhone);
      setCarrierName(matched.carrierName);
      setFleetType(matched.fleetType ?? 'terceirizada');
      setVehicleCombination(matched.vehicleCombination ?? 'simples');
      setTrailerPlate(matched.trailerPlate ?? '');
      setAutoMatched(true);
      setCaptureErrors({});
    } else {
      setAutoMatched(false);
    }
  };

  const simulateCameraRead = (plate: string) => {
    handlePlateChange(plate);
  };

  const handleCaptureSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const payload: GateArrivalPayload = {
      vehiclePlate: plateInput,
      fleetType,
      vehicleCombination,
      trailerPlate: vehicleCombination === 'cavalo_carreta' ? trailerPlate : undefined,
      cameraId,
      driverName,
      driverPhone,
      carrierName,
    };
    const result = validateGateArrivalPayload(payload);
    if (!result.valid) {
      setCaptureErrors(result.errors);
      return;
    }

    setCaptureErrors({});
    setCapturing(true);
    try {
      await onRegisterArrival(payload);
      setPlateInput('');
      setTrailerPlate('');
      setFleetType('terceirizada');
      setVehicleCombination('simples');
      setDriverName('');
      setDriverPhone('');
      setCarrierName('');
      setAutoMatched(false);
    } finally {
      setCapturing(false);
    }
  };

  const handleWhatsAppSubmit = async (
    entryId: string,
    payload: WhatsAppCompletePayload,
  ) => {
    setWaSubmitting(true);
    setWaServerError(null);
    try {
      await onCompleteWhatsApp(entryId, payload);
      setWaModalEntry(null);
    } catch (err) {
      setWaServerError(
        err instanceof Error ? t(err.message) : t('Erro ao concluir cadastro via WhatsApp.'),
      );
    } finally {
      setWaSubmitting(false);
    }
  };

  const handleCopyInvite = async (entry: GateEntry) => {
    const text = buildWhatsAppInviteMessage(entry);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(entry.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard may be unavailable in restricted frames
    }
  };

  const pendingWaCount = entries.filter((e) => e.status === 'aguardando_whatsapp').length;
  const calledCount = entries.filter((e) => e.status === 'chamado_doca').length;

  return (
    <div className="h-full overflow-y-auto bg-[#071426] px-6 py-6 lg:px-10">
      <div className="mx-auto max-w-[1380px] space-y-6">
        {/* Header Row */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#36CFFF]/15 pb-5">
          <div>
            <p className="text-xs font-medium text-[#36CFFF]">
              {t('Portaria Inteligente Argos · Câmeras LPR, WhatsApp & Fila de Docas')}
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[#F4F7FB]">
              {t('Controle de Portaria e Encoste em Docas')}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onFocusGateIn3D}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-[#36CFFF]/25 bg-[#102A43] px-3.5 py-2 text-xs font-medium text-[#36CFFF] transition-colors hover:border-[#36CFFF]/60"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('Ver Portaria em 3D')}</span>
            </button>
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
              <span>{t('Atualizar')}</span>
            </button>
          </div>
        </div>

        {/* Clean Unboxed KPI Strip */}
        <div className="grid grid-cols-2 gap-6 border-b border-[#36CFFF]/15 pb-5 md:grid-cols-4">
          <div>
            <div className="text-xs text-[#94B8D8]">{t('Docas Livres Agora')}</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#22C55E]">
              {availableDocks.length} / {DOCK_IDS.length}
            </div>
          </div>
          <div className="border-l border-[#36CFFF]/12 pl-5">
            <div className="text-xs text-[#94B8D8]">{t('Aguardando WhatsApp')}</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F59E0B]">
              {pendingWaCount}
            </div>
          </div>
          <div className="border-l border-[#36CFFF]/12 pl-5">
            <div className="text-xs text-[#94B8D8]">{t('Na Fila para Encostar')}</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#36CFFF]">
              {waitingQueue.length}
            </div>
          </div>
          <div className="border-l border-[#36CFFF]/12 pl-5">
            <div className="text-xs text-[#94B8D8]">{t('Chamados em Trânsito no Pátio')}</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#60A5FA]">
              {calledCount}
            </div>
          </div>
        </div>

        {/* Auto-Dispatch Banner when a dock is free AND a vehicle is ready in queue */}
        {nextInQueue && availableDocks.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-400/35 bg-[#0D253D] px-5 py-4">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-emerald-400">
                {t('Doca vaga disponível')} · {availableDocks.join(', ')}
              </div>
              <div className="text-sm font-medium text-[#F4F7FB]">
                {t('Próximo da fila:')}{' '}
                <span className="font-mono text-[#36CFFF]">{nextInQueue.vehiclePlate}</span> —{' '}
                {nextInQueue.driverName} ({nextInQueue.productName})
              </div>
              <div className="text-xs text-[#94B8D8]">
                {t('Ao chamar, o motorista recebe o aviso automático no WhatsApp ({phone}) e a cancela 3D libera o acesso.', { phone: nextInQueue.driverPhone })}
              </div>
            </div>
            <button
              type="button"
              disabled={busyEntryId === nextInQueue.id}
              onClick={() => void onAssignDock(nextInQueue.id, availableDocks[0])}
              className="argos-btn-glow inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-[#1677FF] px-4 py-2.5 text-xs font-semibold text-[#F4F7FB] hover:bg-[#2382ff] disabled:opacity-50"
            >
              <span>{t('Chamar para')} {availableDocks[0]}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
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

        {/* Top 2-Column Split: LPR Camera Capture + Live 6-Dock Availability */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* LPR Camera Reader Panel */}
          <section
            aria-label={t('Leitura automática de placa por câmera LPR')}
            className="rounded-2xl border border-[#36CFFF]/18 bg-[#102A43] p-5 lg:col-span-6"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#36CFFF]/12 pb-3.5">
              <div className="flex items-center gap-2.5">
                <Camera className="h-4 w-4 text-[#36CFFF]" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-sm font-semibold text-[#F4F7FB]">
                    {t('Câmera LPR — Leitura de Placa na Chegada')}
                  </h2>
                  <p className="text-[11px] text-[#94B8D8]">
                    {t('Identifica a placa, localiza o WhatsApp do condutor e envia o auto-cadastro')}
                  </p>
                </div>
              </div>
              <select
                aria-label={t('Selecionar câmera da portaria')}
                value={cameraId}
                onChange={(e) => setCameraId(e.target.value as 'CAM-LPR-01' | 'CAM-LPR-02')}
                className="rounded-lg border border-[#36CFFF]/20 bg-[#071426] px-2.5 py-1.5 font-mono text-[11px] text-[#36CFFF] focus:border-[#36CFFF] focus:outline-none"
              >
                <option value="CAM-LPR-01">CAM-LPR-01 ({t('Entrada')})</option>
                <option value="CAM-LPR-02">CAM-LPR-02 ({t('Balança')})</option>
              </select>
            </div>

            {/* Simulated Quick LPR Captures from Known Fleet */}
            <div className="mt-4">
              <div className="text-[11px] text-[#94B8D8]">
                {t('Simular leitura instantânea da câmera (frota cadastrada):')}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {PORTARIA_LPR_CONTACTS.map((item) => (
                  <button
                    key={item.plate}
                    type="button"
                    onClick={() => simulateCameraRead(item.plate)}
                    className="whitespace-nowrap rounded-lg border border-[#36CFFF]/25 bg-[#071426] px-2.5 py-1.5 font-mono text-xs text-[#36CFFF] transition-colors hover:border-[#36CFFF]/65 hover:bg-[#0D2138]"
                  >
                    {item.plate} · {item.driverName.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleCaptureSubmit} className="mt-4 space-y-3.5" noValidate>
              {/* Fleet Type & Cavalo+Carreta Toggles (Raia 4 -> Raia 5) */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="lpr-fleet-type"
                    className="mb-1 block text-xs font-medium text-[#CFE0F0]"
                  >
                    {t('Tipo de Frota')}
                  </label>
                  <select
                    id="lpr-fleet-type"
                    value={fleetType}
                    onChange={(e) => setFleetType(e.target.value as FleetType)}
                    className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3 py-2 text-xs text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
                  >
                    <option value="terceirizada">{t('Terceirizada (Vai para Análise GR)')}</option>
                    <option value="propria">{t('Própria / Da Casa (Cerca Eletrônica)')}</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="lpr-combination"
                    className="mb-1 block text-xs font-medium text-[#CFE0F0]"
                  >
                    {t('É Cavalo Mecânico com Carreta?')}
                  </label>
                  <select
                    id="lpr-combination"
                    value={vehicleCombination}
                    onChange={(e) =>
                      setVehicleCombination(e.target.value as VehicleCombinationType)
                    }
                    className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3 py-2 text-xs text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
                  >
                    <option value="simples">{t('Não / Veículo Simples (Só Cavalo)')}</option>
                    <option value="cavalo_carreta">{t('Sim — Com Carreta Acoplada')}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="lpr-plate" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                    {t('Placa do Veículo / Cavalo')} *
                  </label>
                  <input
                    id="lpr-plate"
                    type="text"
                    value={plateInput}
                    onChange={(e) => handlePlateChange(e.target.value)}
                    placeholder="ARG-9C41"
                    className="w-full rounded-xl border border-[#36CFFF]/25 bg-[#071426] px-3.5 py-2 font-mono text-sm uppercase text-[#F4F7FB] placeholder:text-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
                  />
                  {captureErrors.vehiclePlate && (
                    <p className="mt-1 text-xs text-amber-300">{t(captureErrors.vehiclePlate)}</p>
                  )}
                </div>

                {vehicleCombination === 'cavalo_carreta' ? (
                  <div>
                    <label
                      htmlFor="lpr-trailer-plate"
                      className="mb-1 block text-xs font-medium text-[#36CFFF]"
                    >
                      {t('Placa da Carreta Acoplada')} *
                    </label>
                    <input
                      id="lpr-trailer-plate"
                      type="text"
                      value={trailerPlate}
                      onChange={(e) => setTrailerPlate(e.target.value.toUpperCase())}
                      placeholder="CRT-4J18"
                      className="w-full rounded-xl border border-[#36CFFF]/35 bg-[#071426] px-3.5 py-2 font-mono text-sm uppercase text-[#F4F7FB] placeholder:text-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
                    />
                    {captureErrors.trailerPlate && (
                      <p className="mt-1 text-xs text-amber-300">{t(captureErrors.trailerPlate)}</p>
                    )}
                  </div>
                ) : (
                  <div>
                    <label htmlFor="lpr-phone" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                      {t('WhatsApp / SMS do Condutor')} *
                    </label>
                    <input
                      id="lpr-phone"
                      type="tel"
                      value={driverPhone}
                      onChange={(e) => setDriverPhone(e.target.value)}
                      placeholder="(19) 99812-4410"
                      className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2 font-mono text-sm text-[#F4F7FB] placeholder:text-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
                    />
                    {captureErrors.driverPhone && (
                      <p className="mt-1 text-xs text-amber-300">{t(captureErrors.driverPhone)}</p>
                    )}
                  </div>
                )}
              </div>

              {vehicleCombination === 'cavalo_carreta' && (
                <div>
                  <label htmlFor="lpr-phone" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                    {t('WhatsApp / SMS do Condutor')} *
                  </label>
                  <input
                    id="lpr-phone"
                    type="tel"
                    value={driverPhone}
                    onChange={(e) => setDriverPhone(e.target.value)}
                    placeholder="(19) 99812-4410"
                    className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2 font-mono text-sm text-[#F4F7FB] placeholder:text-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
                  />
                  {captureErrors.driverPhone && (
                    <p className="mt-1 text-xs text-amber-300">{t(captureErrors.driverPhone)}</p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="lpr-driver" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                    {t('Nome do Condutor')} *
                  </label>
                  <input
                    id="lpr-driver"
                    type="text"
                    value={driverName}
                    onChange={(e) => setDriverName(e.target.value)}
                    placeholder={t('Ex.: Marcos Vinícius Prado')}
                    className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2 text-sm text-[#F4F7FB] placeholder:text-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
                  />
                  {captureErrors.driverName && (
                    <p className="mt-1 text-xs text-amber-300">{t(captureErrors.driverName)}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="lpr-carrier" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                    {t('Transportadora')}
                  </label>
                  <input
                    id="lpr-carrier"
                    type="text"
                    value={carrierName}
                    onChange={(e) => setCarrierName(e.target.value)}
                    placeholder={t('Ex.: TransFrio Holambra Ltda')}
                    className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2 text-sm text-[#F4F7FB] placeholder:text-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
                  />
                </div>
              </div>

              {autoMatched && (
                <p className="text-xs text-emerald-400">
                  {t('Contato localizado automaticamente na base de frota pela placa {plate}', { plate: plateInput })}
                </p>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={capturing}
                  className="argos-btn-glow inline-flex items-center gap-2 rounded-xl bg-[#1677FF] px-4 py-2.5 text-xs font-semibold text-[#F4F7FB] transition-all hover:bg-[#2382ff] disabled:opacity-60"
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {capturing
                      ? t('Registrando...')
                      : fleetType === 'propria'
                        ? t('Registrar Entrada (Cerca Eletrônica)')
                        : t('Registrar Chegada e Enviar ao GR')}
                  </span>
                </button>
              </div>
            </form>
          </section>

          {/* Live 10-Dock Refrigerated Availability Monitor */}
          <section
            aria-label={t('Monitor de disponibilidade das 10 docas refrigeradas')}
            className="lg:col-span-6"
          >
            <details className="group rounded-2xl border border-[#36CFFF]/18 bg-[#0B1C33]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-5 py-4 hover:bg-[#102A43]/60">
                <span>
                  <span className="block font-display text-sm font-semibold text-[#F4F7FB]">
                    {t('Disponibilidade das docas')}
                  </span>
                  <span className="mt-1 block text-[11px] text-[#94B8D8]">
                    {t('7 de coleta · 3 de entrega · todas refrigeradas')}
                  </span>
                </span>
                <span className="shrink-0 font-mono text-xs text-[#36CFFF]">
                  {availableDocks.length} {t('de')} {DOCK_IDS.length} {t('livres')}
                </span>
              </summary>

              <div className="grid grid-cols-1 gap-2.5 border-t border-[#36CFFF]/12 p-5 sm:grid-cols-2">
                {dockMap.map((dock) => {
                  const meta = DOCK_METADATA[dock.dockId];
                  const isColeta = meta.operation === 'coleta';
                  return (
                    <div
                      key={dock.dockId}
                      className={`flex flex-col justify-between gap-2 rounded-xl border px-3 py-2.5 ${
                        dock.available
                          ? 'border-emerald-400/30 bg-[#0A2236]'
                          : 'border-[#36CFFF]/12 bg-[#071426]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-xs">
                            <span className="font-mono font-semibold text-[#F4F7FB]">
                              {dock.dockId}
                            </span>
                            <span
                              className={`text-[10px] font-medium ${
                                isColeta ? 'text-[#36CFFF]' : 'text-emerald-400'
                              }`}
                            >
                              {t(meta.shortTag)}
                            </span>
                          </div>
                          <div
                            className={`mt-0.5 text-[11px] ${
                              dock.available ? 'font-medium text-emerald-400' : 'text-[#94B8D8]'
                            }`}
                          >
                            {dock.available ? t('Livre') : t('Ocupada')}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onFocusDockIn3D(dock.dockId)}
                          aria-label={t('Inspecionar {dock} no 3D', { dock: dock.dockId })}
                          className="shrink-0 rounded-lg border border-[#36CFFF]/20 bg-[#102A43] px-2 py-1 text-[10px] font-medium text-[#36CFFF] hover:border-[#36CFFF]/55"
                        >
                          3D
                        </button>
                      </div>
                      <div className="truncate text-[11px] text-[#CFE0F0]">
                        {dock.available
                          ? meta.tempRange
                          : dock.occupantLabel
                            ? `${dock.occupantPlate} · ${t(dock.occupantLabel)}`
                            : dock.occupantPlate}
                      </div>
                    </div>
                  );
                })}
              </div>
            </details>
          </section>
        </div>

        {/* Gatehouse Vehicle Queue & Workflow Table */}
        <section         aria-label={t('Fila de veículos na portaria')} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-[#F4F7FB]">
              {t('Fluxo de Veículos na Portaria')} ({filteredEntries.length})
            </h2>
            <div
              className="flex flex-wrap items-center gap-1 rounded-xl border border-[#36CFFF]/15 bg-[#0B1C33] p-1"
              role="tablist"
              aria-label={t('Filtrar veículos na portaria')}
            >
              {GATE_FILTERS.map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={filter === tab.value}
                  onClick={() => setFilter(tab.value)}
                  className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    filter === tab.value
                      ? 'bg-[#1677FF] text-[#F4F7FB]'
                      : 'text-[#94B8D8] hover:text-[#F4F7FB]'
                  }`}
                >
                  {t(tab.label)}{' '}
                  <span className="font-mono text-[10px] opacity-75">
                    {entries.filter((entry) => matchesGateFilter(entry, tab.value)).length}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredEntries.length === 0 ? (
              <div className="rounded-2xl border border-[#36CFFF]/15 bg-[#0B1C33] px-6 py-10 text-center text-sm text-[#94B8D8]">
                {t('Nenhum veículo neste estágio da portaria. Use a câmera LPR acima para registrar uma chegada.')}
              </div>
            ) : (
              filteredEntries.map((entry) => {
                const isBusy = busyEntryId === entry.id;
                const chosenDock =
                  selectedDockByEntry[entry.id] ?? availableDocks[0] ?? 'DOCA-01';
                const logsOpen = expandedLogId === entry.id;

                return (
                  <article
                    key={entry.id}
                    className="rounded-2xl border border-[#36CFFF]/15 bg-[#0B1C33] p-4 sm:p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      {/* Left: Plate, Driver & Cargo Info */}
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                          <span className="font-mono text-sm font-bold text-[#F4F7FB]">
                            {entry.vehiclePlate}
                          </span>
                          {entry.trailerPlate && (
                            <span className="font-mono text-xs text-[#36CFFF]">
                              + {t('Carreta')} {entry.trailerPlate}
                            </span>
                          )}
                          <span aria-hidden="true" className="text-[#5F7E9B]">
                            ·
                          </span>
                          <span className="font-mono text-[#36CFFF]">{entry.protocol}</span>
                          <span aria-hidden="true" className="text-[#5F7E9B]">
                            ·
                          </span>
                          <span className="font-mono text-[#94B8D8]">
                            {entry.cameraId} ({entry.cameraConfidence}%)
                          </span>
                          <span aria-hidden="true" className="text-[#5F7E9B]">
                            ·
                          </span>
                          <span
                            className={`font-semibold ${GATE_STATUS_META[entry.status].colorClass}`}
                          >
                            {t(GATE_STATUS_META[entry.status].label)}
                            {entry.assignedDockId ? ` (${entry.assignedDockId})` : ''}
                          </span>
                          {entry.riskAssessment?.releaseCode && (
                            <span className="font-mono text-[11px] text-emerald-400">
                              · {entry.riskAssessment.releaseCode}
                            </span>
                          )}
                        </div>

                        <div className="text-sm font-medium text-[#F4F7FB]">
                          {entry.driverName}{' '}
                          <span className="font-mono text-xs font-normal text-[#94B8D8]">
                            · WhatsApp {entry.driverPhone} · {entry.carrierName}
                          </span>
                        </div>

                        <div className="text-xs text-[#B7CCE0]">
                          {entry.status === 'em_analise_gr' ? (
                            <span className="text-[#C4B5FD]">
                              {t('Aguardando validação do Gerenciamento de Risco (Cavalo, Carreta e Condutor) antes do disparo de SMS e WhatsApp.')}
                            </span>
                          ) : entry.status === 'bloqueado_gr' ? (
                            <span className="text-rose-300">
                              {t('Entrada bloqueada pelo GR: {reason} (ADM Logístico notificado)', { reason: t(entry.riskAssessment?.reason || 'Restrição operacional.') })}
                            </span>
                          ) : entry.productName ? (
                            <>
                              {t('Carga:')} <span className="text-[#F4F7FB]">{entry.productName}</span> ·{' '}
                              <span className="font-mono tabular-nums">
                                {entry.estimatedWeightKg.toLocaleString(language)} kg
                              </span>{' '}
                              · {t('Baú')}{' '}
                              <span className="font-mono tabular-nums">
                                {entry.targetTempC.toFixed(1)}°C
                              </span>{' '}
                              · {t('Origem:')} {entry.origin} · {t('Prioridade')}{' '}
                              {t(PRIORITY_LABELS[entry.priority])}
                            </>
                          ) : (
                            t('Liberação GR emitida · Aguardando condutor finalizar cadastro no link enviado via SMS e WhatsApp.')
                          )}
                        </div>
                      </div>

                      {/* Right: Contextual Actions */}
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedLogId(logsOpen ? null : entry.id)
                          }
                          className="whitespace-nowrap rounded-lg border border-[#36CFFF]/20 bg-[#071426] px-2.5 py-1.5 text-xs font-medium text-[#CFE0F0] hover:border-[#36CFFF]/50"
                        >
                          {t('Logs')} ({entry.whatsappLogs.length})
                        </button>

                        {(entry.status === 'em_analise_gr' ||
                          entry.status === 'bloqueado_gr') && (
                          <button
                            type="button"
                            onClick={onOpenRiskManagement}
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                              entry.status === 'bloqueado_gr'
                                ? 'border border-rose-400/40 bg-rose-950/70 text-rose-200 hover:bg-rose-900/70'
                                : 'bg-[#6D28D9] text-[#F4F7FB] hover:bg-[#7C3AED]'
                            }`}
                          >
                            {entry.status === 'bloqueado_gr' ? (
                              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>
                              {entry.status === 'bloqueado_gr'
                                ? t('Revisar Bloqueio GR')
                                : t('Abrir Análise GR')}
                            </span>
                          </button>
                        )}

                        {entry.status === 'aguardando_whatsapp' && (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleCopyInvite(entry)}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#36CFFF]/20 bg-[#071426] px-2.5 py-1.5 text-xs font-medium text-[#94B8D8] hover:text-[#F4F7FB]"
                            >
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{copiedId === entry.id ? t('Copiado') : t('Copiar Convite')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setWaServerError(null);
                                setWaModalEntry(entry);
                              }}
                              aria-label={t('Concluir cadastro via WhatsApp para {plate}', { plate: entry.vehiclePlate })}
                              className="argos-btn-glow inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1677FF] px-3 py-1.5 text-xs font-semibold text-[#F4F7FB] hover:bg-[#2382ff]"
                            >
                              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t('Concluir via WhatsApp')}</span>
                            </button>
                          </>
                        )}

                        {entry.status === 'fila_espera' &&
                          (availableDocks.length > 0 ? (
                            <div className="flex items-center gap-2">
                              <select
                                aria-label={t('Escolher doca livre para {plate}', { plate: entry.vehiclePlate })}
                                value={
                                  availableDocks.includes(chosenDock)
                                    ? chosenDock
                                    : availableDocks[0]
                                }
                                onChange={(e) =>
                                  setSelectedDockByEntry((prev) => ({
                                    ...prev,
                                    [entry.id]: e.target.value as DockId,
                                  }))
                                }
                                className="rounded-lg border border-[#36CFFF]/25 bg-[#071426] px-2.5 py-1.5 font-mono text-xs text-[#36CFFF] focus:border-[#36CFFF] focus:outline-none"
                              >
                                {availableDocks.map((d) => (
                                  <option key={d} value={d}>
                                    {d} · {t(DOCK_METADATA[d].shortTag)}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void onAssignDock(
                                    entry.id,
                                    availableDocks.includes(chosenDock)
                                      ? chosenDock
                                      : availableDocks[0],
                                  )
                                }
                                aria-label={t('Chamar {plate} para doca', { plate: entry.vehiclePlate })}
                                className="argos-btn-glow inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1677FF] px-3 py-1.5 text-xs font-semibold text-[#F4F7FB] hover:bg-[#2382ff] disabled:opacity-50"
                              >
                                <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{t('Chamar para Doca')}</span>
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-amber-300">
                              {t('Aguardando vagar doca...')}
                            </span>
                          ))}

                        {entry.status === 'chamado_doca' && entry.assignedDockId && (
                          <>
                            <button
                              type="button"
                              onClick={() => onFocusDockIn3D(entry.assignedDockId!)}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#36CFFF]/25 bg-[#071426] px-2.5 py-1.5 text-xs font-medium text-[#36CFFF]"
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t('Ver')} {entry.assignedDockId}</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void onConfirmDock(entry.id)}
                              aria-label={t('Confirmar encoste de {plate} na {dock}', { plate: entry.vehiclePlate, dock: entry.assignedDockId })}
                              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-[#F4F7FB] hover:bg-emerald-500 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t('Confirmar Encoste')}</span>
                            </button>
                          </>
                        )}

                        {entry.status === 'encostado' && entry.assignedDockId && (
                          <>
                            <button
                              type="button"
                              onClick={() => onFocusDockIn3D(entry.assignedDockId!)}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#36CFFF]/25 bg-[#071426] px-2.5 py-1.5 text-xs font-medium text-[#36CFFF]"
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t('Ver')} {entry.assignedDockId}</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void onReleaseEntry(entry.id)}
                              aria-label={t('Liberar saída de {plate}', { plate: entry.vehiclePlate })}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#36CFFF]/25 bg-[#102A43] px-3 py-1.5 text-xs font-medium text-[#F4F7FB] hover:border-[#36CFFF]/60 disabled:opacity-50"
                            >
                              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t('Liberar Saída')}</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Expandable WhatsApp Message History */}
                    {logsOpen && (
                      <div className="mt-4 space-y-2 border-t border-[#36CFFF]/12 pt-3.5">
                        {entry.whatsappLogs.map((msg) => (
                          <div
                            key={msg.id}
                            className={`rounded-xl px-3.5 py-2 text-xs leading-relaxed ${
                              msg.direction === 'enviada'
                                ? 'bg-[#102A43] text-[#CFE0F0]'
                                : 'bg-emerald-950/70 text-emerald-100'
                            }`}
                          >
                            <span className="font-mono text-[10px] text-[#36CFFF]">
                              {msg.direction === 'enviada' ? 'ARGOS WhatsApp' : entry.driverName} ·{' '}
                              {new Date(msg.timestamp).toLocaleTimeString(language, {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            <p className="mt-0.5">{msg.text}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Interactive WhatsApp Self-Registration Modal */}
      <WhatsAppRegistrationModal
        entry={waModalEntry}
        triageNotes={triageNotes}
        triageNotesLoading={triageNotesLoading}
        triageNotesError={triageNotesError}
        submitting={waSubmitting}
        serverError={waServerError}
        onClose={() => setWaModalEntry(null)}
        onSubmit={handleWhatsAppSubmit}
      />
    </div>
  );
}
