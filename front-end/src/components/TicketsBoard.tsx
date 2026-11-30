import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  ChevronLeft,
  ChevronRight,
  Eye,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  computeLogisticsKpis,
  DOCK_IDS,
  DOCK_METADATA,
  evaluateColdChainRisk,
  filterTickets,
  NEXT_PRIMARY_STATUS,
  PRIORITY_LABELS,
  TICKET_STATUS_META,
} from '../utils/ticketsLogic.ts';
import type {
  AdmRiskNotification,
  AuthUser,
  DockId,
  TicketFilters,
  TicketStatus,
  TripTicket,
} from '../types/logistics.ts';
import { TransportNotePlateAssignment } from './TransportNotePlateAssignment.tsx';
import { useLanguage } from '../i18n.tsx';

interface TicketsBoardProps {
  tickets: TripTicket[];
  authToken: string;
  riskNotifications?: AdmRiskNotification[];
  loading: boolean;
  error: string | null;
  noteAllocationError: string | null;
  noteAllocationNotice: {
    source: string;
    values?: Record<string, string | number>;
  } | null;
  currentUser: AuthUser;
  busyTicketId: string | null;
  onRefresh: () => void | Promise<void>;
  onAdvanceStatus: (ticket: TripTicket, nextStatus: TicketStatus) => Promise<void>;
  onDeleteTicket: (ticket: TripTicket) => Promise<void>;
  onFocusDockIn3D: (dockId: DockId, ticketId: string) => void;
  onAcknowledgeRiskNotification?: (id: string) => Promise<void>;
  onOpenRiskManagement?: () => void;
}

const STATUS_TABS: { value: TicketStatus | 'todos'; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'agendado', label: 'Agendados' },
  { value: 'carregando', label: 'Carregando' },
  { value: 'em_rota', label: 'Em Rota' },
  { value: 'alerta', label: 'Alertas' },
  { value: 'entregue', label: 'Entregues' },
];

const NEXT_ACTION_LABELS: Record<TicketStatus, string> = {
  agendado: 'Carregar',
  carregando: 'Despachar',
  em_rota: 'Concluir',
  alerta: 'Normalizar',
  entregue: '',
};

const THERMAL_LABELS = {
  nominal: 'Nominal',
  alerta: 'Oscilação',
  critico: 'Crítico',
};

const PAGE_SIZE_OPTIONS = [5, 10, 25];

export function TicketsBoard({
  tickets,
  authToken,
  riskNotifications = [],
  loading,
  error,
  noteAllocationError,
  noteAllocationNotice,
  currentUser,
  busyTicketId,
  onRefresh,
  onAdvanceStatus,
  onDeleteTicket,
  onFocusDockIn3D,
  onAcknowledgeRiskNotification,
  onOpenRiskManagement,
}: TicketsBoardProps) {
  const { t, language } = useLanguage();
  const [filters, setFilters] = useState<TicketFilters>({
    status: 'todos',
    dockId: 'todas',
    search: '',
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE_OPTIONS[0]);

  const kpis = useMemo(() => computeLogisticsKpis(tickets), [tickets]);
  const filtered = useMemo(() => filterTickets(tickets, filters), [tickets, filters]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const activePage = Math.min(currentPage, pageCount);
  const pageStartIndex = (activePage - 1) * pageSize;
  const paginatedTickets = filtered.slice(pageStartIndex, pageStartIndex + pageSize);
  const firstTicketNumber = filtered.length === 0 ? 0 : pageStartIndex + 1;
  const lastTicketNumber = Math.min(pageStartIndex + pageSize, filtered.length);
  const unreadGrAlerts = useMemo(
    () => riskNotifications.filter((n) => !n.acknowledged),
    [riskNotifications],
  );

  return (
    <div className="h-full overflow-y-auto bg-[#071426] px-6 py-6 lg:px-10">
      <div className="mx-auto max-w-[1380px] space-y-6">
        {/* Header Row */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#36CFFF]/15 pb-5">
          <div>
            <p className="text-xs font-medium text-[#36CFFF]">
              {t('Operação em Tempo Real · API de Viagens Argos')}
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[#F4F7FB]">
              {t('Painel de Tickets de Viagem')}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-[#36CFFF]/20 bg-[#102A43] px-3.5 py-2 text-xs font-medium text-[#CFE0F0] transition-colors hover:border-[#36CFFF]/45 hover:text-[#F4F7FB] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{t('Atualizar API')}</span>
            </button>
          </div>
        </div>

        {noteAllocationNotice && (
          <div
            role="status"
            className="rounded-xl border border-emerald-400/25 bg-emerald-950/25 px-4 py-3 text-sm text-emerald-200"
          >
            {t(noteAllocationNotice.source, noteAllocationNotice.values)}
          </div>
        )}
        {noteAllocationError && (
          <div
            role="alert"
            className="rounded-xl border border-amber-400/30 bg-amber-950/25 px-4 py-3 text-sm text-amber-200"
          >
            {t(noteAllocationError)}
          </div>
        )}

        <TransportNotePlateAssignment
          authToken={authToken}
          onAssigned={onRefresh}
        />

        {/* ADM Notification Banner from Raia 5 (Gerenciamento de Risco) */}
        {unreadGrAlerts.length > 0 && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-400/35 bg-rose-950/30 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-rose-300">
                <BellRing className="h-4 w-4" aria-hidden="true" />
                <span>
                  {t('Alerta do Gerenciamento de Risco (GR) — {count} entrada(s) bloqueada(s) na portaria', { count: unreadGrAlerts.length })}
                </span>
              </div>
              {onOpenRiskManagement && (
                <button
                  type="button"
                  onClick={onOpenRiskManagement}
                  className="text-xs font-semibold text-[#36CFFF] hover:underline"
                >
                  {t('Abrir Gerenciamento de Risco')}
                </button>
              )}
            </div>
            <div className="mt-2.5 space-y-2">
              {unreadGrAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-400/20 bg-[#071426]/85 px-3.5 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <span className="font-mono font-bold text-[#F4F7FB]">
                      {alert.vehiclePlate}
                      {alert.trailerPlate ? ` + ${alert.trailerPlate}` : ''}
                    </span>{' '}
                    <span className="text-[#94B8D8]">
                      · {alert.driverName} ({alert.protocol})
                    </span>
                    <div className="mt-0.5 text-rose-200">{t(alert.reason)}</div>
                  </div>
                  {onAcknowledgeRiskNotification && (
                    <button
                      type="button"
                      onClick={() => void onAcknowledgeRiskNotification(alert.id)}
                      className="whitespace-nowrap rounded-lg border border-rose-400/35 bg-rose-950/60 px-3 py-1 text-[11px] font-medium text-rose-100 hover:bg-rose-900/60"
                    >
                      {t('Dar Ciência')}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Clean Unboxed Operational KPI Strip */}
        <div className="grid grid-cols-2 gap-6 border-b border-[#36CFFF]/15 pb-6 md:grid-cols-5">
          <div>
            <div className="text-xs text-[#94B8D8]">{t('Total de Tickets')}</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F4F7FB]">
              {kpis.totalTickets}
            </div>
          </div>
          <div className="border-l border-[#36CFFF]/12 pl-5">
            <div className="text-xs text-[#94B8D8]">{t('Viagens em Rota')}</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#22C55E]">
              {kpis.activeTrips}
            </div>
          </div>
          <div className="border-l border-[#36CFFF]/12 pl-5">
            <div className="text-xs text-[#94B8D8]">{t('Docas Ocupadas')}</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#36CFFF]">
              {kpis.occupiedDocksCount} / {DOCK_IDS.length}
            </div>
          </div>
          <div className="border-l border-[#36CFFF]/12 pl-5">
            <div className="text-xs text-[#94B8D8]">{t('Volume Total')}</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F4F7FB]">
              {kpis.totalWeightTons.toFixed(1)} t
            </div>
          </div>
          <div className="border-l border-[#36CFFF]/12 pl-5">
            <div className="text-xs text-[#94B8D8]">{t('Alertas Térmicos')}</div>
            <div
              className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                kpis.alertCount > 0 ? 'text-[#F59E0B]' : 'text-[#94B8D8]'
              }`}
            >
              {kpis.alertCount}
            </div>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div
            className="flex flex-wrap items-center gap-1 rounded-xl border border-[#36CFFF]/15 bg-[#0B1C33] p-1"
            role="tablist"
            aria-label={t('Filtrar tickets por status')}
          >
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={filters.status === tab.value}
                onClick={() => {
                  setCurrentPage(1);
                  setFilters((prev) => ({ ...prev, status: tab.value }));
                }}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  filters.status === tab.value
                    ? 'bg-[#1677FF] text-[#F4F7FB]'
                    : 'text-[#94B8D8] hover:text-[#F4F7FB]'
                }`}
              >
                {t(tab.label)}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7F9EB8]"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label={t('Buscar ticket, produto, motorista ou placa')}
                value={filters.search}
                onChange={(e) => {
                  setCurrentPage(1);
                  setFilters((prev) => ({ ...prev, search: e.target.value }));
                }}
                placeholder={t('Buscar código, produto, placa...')}
                className="w-64 rounded-xl border border-[#36CFFF]/20 bg-[#102A43] py-2 pl-9 pr-3 text-xs text-[#F4F7FB] placeholder:text-[#7F9EB8] focus:border-[#36CFFF] focus:outline-none"
              />
            </div>

            <select
              aria-label={t('Filtrar por doca')}
              value={filters.dockId}
              onChange={(e) => {
                setCurrentPage(1);
                setFilters((prev) => ({
                  ...prev,
                  dockId: e.target.value as DockId | 'todas',
                }));
              }}
              className="rounded-xl border border-[#36CFFF]/20 bg-[#102A43] px-3 py-2 font-mono text-xs text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
            >
              <option value="todas">{t('Todas as Docas')}</option>
              {DOCK_IDS.map((dock) => (
                <option key={dock} value={dock}>
                  {dock} · {t(DOCK_METADATA[dock].shortTag)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-amber-400/35 bg-[#102A43] px-4 py-3 text-xs text-amber-300"
          >
            {t(error)}
          </div>
        )}

        {/* High-Density Data Grid */}
        <div className="overflow-hidden rounded-2xl border border-[#36CFFF]/15 bg-[#0B1C33]">
          <div className="border-b border-[#36CFFF]/10 px-4 py-2 text-[11px] text-[#8AA7C2] xl:hidden">
            {t('Deslize horizontalmente para ver todas as colunas.')}
          </div>
          <div
            role="region"
            aria-label={t('Tabela de tickets de viagem')}
            tabIndex={0}
            className="overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#36CFFF]"
          >
            <table className="w-full min-w-[1130px] table-fixed border-collapse text-left text-xs">
              <colgroup>
                <col className="w-[165px]" />
                <col className="w-[165px]" />
                <col className="w-[160px]" />
                <col className="w-[85px]" />
                <col className="w-[90px]" />
                <col className="w-[135px]" />
                <col className="w-[115px]" />
                <col className="w-[215px]" />
              </colgroup>
              <thead>
                <tr className="border-b border-[#36CFFF]/15 bg-[#102A43]/70 text-[#94B8D8]">
                  <th className="px-3 py-3 font-medium">{t('Ticket / Carga')}</th>
                  <th className="px-3 py-3 font-medium">{t('Rota Logística')}</th>
                  <th className="px-3 py-3 font-medium">{t('Motorista / Veículo')}</th>
                  <th className="px-3 py-3 font-medium">{t('Doca')}</th>
                  <th className="px-3 py-3 text-right font-medium">{t('Peso')}</th>
                  <th className="px-3 py-3 text-right font-medium">{t('Cadeia Fria')}</th>
                  <th className="px-3 py-3 font-medium">{t('Status')}</th>
                  <th className="border-l border-[#36CFFF]/15 bg-[#102A43] px-3 py-3 text-right font-medium xl:sticky xl:right-0 xl:z-20">
                    {t('Ações')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#36CFFF]/10">
                {loading && tickets.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-3 py-12 text-center text-[#94B8D8]">
                      {t('Sincronizando tickets de viagem com a API Argos...')}
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-3 py-12 text-center">
                      <p className="text-sm font-medium text-[#F4F7FB]">
                        {t('Nenhum ticket encontrado para os filtros aplicados.')}
                      </p>
                      <p className="mt-1 text-xs text-[#94B8D8]">
                        {t('Tickets são gerados pelas notas do Motor de Triagem quando a placa corresponde a um veículo encostado na Portaria.')}
                      </p>
                    </td>
                  </tr>
                ) : (
                  paginatedTickets.map((ticket) => {
                    const thermal = evaluateColdChainRisk(
                      ticket.currentTempC,
                      ticket.targetTempC,
                    );
                    const nextStatus = NEXT_PRIMARY_STATUS[ticket.status];
                    const canDelete =
                      currentUser.role === 'admin' ||
                      ticket.createdById === currentUser.id;
                    const isNoteDerived = Boolean(ticket.transportNoteNumbers?.length);
                    const isBusy = busyTicketId === ticket.id;

                    return (
                      <tr
                        key={ticket.id}
                        className="group transition-colors hover:bg-[#102A43]/60"
                      >
                        <td className="px-3 py-3.5">
                          <div
                            className="line-clamp-2 break-words font-semibold text-[#F4F7FB]"
                            title={ticket.productName}
                          >
                            {ticket.productName}
                          </div>
                          {ticket.transportNoteNumbers &&
                            ticket.transportNoteNumbers.length > 0 && (
                              <div className="mt-1 text-[10px] text-emerald-300">
                                {t('NF-e vinculadas:')} {ticket.transportNoteNumbers.join(', ')}
                              </div>
                            )}
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-[#94B8D8]">
                            <span className="font-mono text-[#36CFFF]">{ticket.code}</span>
                            <span aria-hidden="true">·</span>
                            <span>{t('Prioridade')} {t(PRIORITY_LABELS[ticket.priority])}</span>
                          </div>
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="truncate text-[#E2ECF5]" title={ticket.destination}>
                            {ticket.destination}
                          </div>
                          <div
                            className="mt-0.5 truncate text-[11px] text-[#8AA7C2]"
                            title={t('{origin} · Saída {departure} · Prev. {arrival}', {
                              origin: ticket.origin,
                              departure: ticket.departureTime,
                              arrival: ticket.estimatedArrival,
                            })}
                          >
                            {ticket.origin} · {t('Saída')}{' '}
                            <span className="font-mono tabular-nums">
                              {ticket.departureTime}
                            </span>{' '}
                            / {t('Prev.')}{' '}
                            <span className="font-mono tabular-nums">
                              {ticket.estimatedArrival}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="truncate text-[#F4F7FB]" title={ticket.driverName}>
                            {ticket.driverName}
                          </div>
                          <div
                            className="mt-0.5 truncate font-mono text-[11px] text-[#94B8D8]"
                            title={`${ticket.vehiclePlate} · ${t('por')} ${ticket.createdByName}`}
                          >
                            {ticket.vehiclePlate} · {t('por')} {ticket.createdByName}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5">
                          <div className="font-mono font-semibold text-[#36CFFF]">
                            {ticket.dockId}
                          </div>
                          <div
                            className={`mt-0.5 text-[10px] ${
                              DOCK_METADATA[ticket.dockId].operation === 'coleta'
                                ? 'text-[#94B8D8]'
                                : 'text-emerald-400'
                            }`}
                          >
                            {t(DOCK_METADATA[ticket.dockId].shortTag)} · {t('Fria')}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 text-right font-mono tabular-nums text-[#E2ECF5]">
                          {ticket.weightKg.toLocaleString(language)} kg
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 text-right">
                          <div className="font-mono tabular-nums text-[#F4F7FB]">
                            {ticket.currentTempC.toFixed(1)}°C /{' '}
                            <span className="text-[#8AA7C2]">
                              {ticket.targetTempC.toFixed(1)}°C
                            </span>
                          </div>
                          <div
                            className={`mt-0.5 text-[11px] font-medium ${
                              thermal === 'critico'
                                ? 'text-rose-400'
                                : thermal === 'alerta'
                                  ? 'text-amber-300'
                                  : 'text-[#8AA7C2]'
                            }`}
                          >
                            {t(THERMAL_LABELS[thermal])}
                          </div>
                        </td>
                        <td className="px-3 py-3.5">
                          <div
                            className={`font-medium ${TICKET_STATUS_META[ticket.status].colorClass}`}
                          >
                            {t(TICKET_STATUS_META[ticket.status].label)}
                          </div>
                        </td>
                        <td className="border-l border-[#36CFFF]/10 bg-[#0B1C33] px-3 py-3.5 text-right transition-colors group-hover:bg-[#102A43]/60 xl:sticky xl:right-0 xl:z-10">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => onFocusDockIn3D(ticket.dockId, ticket.id)}
                              aria-label={t('Visualizar {code} na {dock} em 3D', { code: ticket.code, dock: ticket.dockId })}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#36CFFF]/25 bg-[#071426] px-2.5 py-1.5 text-[11px] font-medium text-[#36CFFF] hover:border-[#36CFFF]/60"
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>3D</span>
                            </button>

                            {nextStatus && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => onAdvanceStatus(ticket, nextStatus)}
                                aria-label={t('{action} ticket {code}', { action: t(NEXT_ACTION_LABELS[ticket.status]), code: ticket.code })}
                                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-[#1677FF] px-2.5 py-1.5 text-[11px] font-medium text-[#F4F7FB] hover:bg-[#2382ff] disabled:opacity-50"
                              >
                                <span>{t(NEXT_ACTION_LABELS[ticket.status])}</span>
                                <ArrowRight className="h-3 w-3" aria-hidden="true" />
                              </button>
                            )}

                            {canDelete && !isNoteDerived && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => onDeleteTicket(ticket)}
                                aria-label={t('Excluir ticket {code}', { code: ticket.code })}
                                className="rounded-lg border border-rose-500/25 bg-[#071426] p-1.5 text-rose-300 hover:border-rose-400/60 disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <div className="flex flex-col gap-3 border-t border-[#36CFFF]/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#94B8D8]">
              <span>
                {t('Exibindo')}{' '}
                <span className="font-mono tabular-nums text-[#F4F7FB]">
                  {firstTicketNumber}–{lastTicketNumber}
                </span>{' '}
                {t(' de ')}{' '}
                <span className="font-mono tabular-nums text-[#F4F7FB]">
                  {filtered.length}
                </span>{' '}
                {t('tickets')}
              </span>
              <label className="flex items-center gap-2">
                {t('Itens por página')}
                <select
                  aria-label={t('Itens por página')}
                  value={pageSize}
                  onChange={(event) => {
                    setPageSize(Number(event.target.value));
                    setCurrentPage(1);
                  }}
                  className="rounded-lg border border-[#36CFFF]/20 bg-[#102A43] px-2 py-1 text-xs text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
                >
                  {PAGE_SIZE_OPTIONS.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <nav
              aria-label={t('Paginação dos tickets')}
              className="flex items-center gap-3 self-end text-xs sm:self-auto"
            >
              <button
                type="button"
                aria-label={t('Página anterior')}
                onClick={() => setCurrentPage(activePage - 1)}
                disabled={activePage === 1}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#36CFFF]/20 bg-[#102A43] text-[#CFE0F0] transition-colors hover:border-[#36CFFF]/50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="whitespace-nowrap text-[#94B8D8]">
                {t('Página')} <span className="font-mono text-[#F4F7FB]">{activePage}</span>{t(' de ')}
                <span className="font-mono text-[#F4F7FB]">{pageCount}</span>
              </span>
              <button
                type="button"
                aria-label={t('Próxima página')}
                onClick={() => setCurrentPage(activePage + 1)}
                disabled={activePage === pageCount}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#36CFFF]/20 bg-[#102A43] text-[#CFE0F0] transition-colors hover:border-[#36CFFF]/50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </nav>
          </div>
        </div>
      </div>
    </div>
  );
}
