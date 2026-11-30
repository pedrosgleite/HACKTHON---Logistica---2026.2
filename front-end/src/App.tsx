import { useCallback, useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Film,
  Layers,
  LogOut,
  Route,
  Ticket,
} from 'lucide-react';
import { argosApi, ApiError } from './services/api.ts';
import { ArgosBrandMark } from './components/ArgosBrandMark.tsx';
import { AuthScreen } from './components/AuthScreen.tsx';
import { GpsTrackingMap } from './components/GpsTrackingMap.tsx';
import { PortariaBoard } from './components/PortariaBoard.tsx';
import { RiskManagementBoard } from './components/RiskManagementBoard.tsx';
import { SectorsOverview } from './components/SectorsOverview.tsx';
import { TicketsBoard } from './components/TicketsBoard.tsx';
import { TicketsDrawer } from './components/TicketsDrawer.tsx';
import { ArgosHubScene } from './scene/ArgosHubScene.tsx';
import { ARCHITECTURAL_SECTORS, DOCK_METADATA } from './utils/ticketsLogic.ts';
import { LanguagePicker, useLanguage } from './i18n.tsx';
import type {
  AdmRiskNotification,
  AuthUser,
  CameraPresetId,
  CreateRiskOccurrencePayload,
  DockId,
  GateArrivalPayload,
  GateEntry,
  GpsVehicleState,
  RiskDecisionPayload,
  RouteRiskOccurrence,
  TicketStatus,
  TripTicket,
  WhatsAppCompletePayload,
} from './types/logistics.ts';

type WorkspaceTab =
  | 'viewer3d'
  | 'tickets'
  | 'gps'
  | 'portaria'
  | 'risco'
  | 'sectors';

export default function App() {
  const { t } = useLanguage();
  // Bearer session token is kept strictly in React memory (never persisted to localStorage)
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('viewer3d');
  const [tickets, setTickets] = useState<TripTicket[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [ticketsError, setTicketsError] = useState<string | null>(null);
  const [busyTicketId, setBusyTicketId] = useState<string | null>(null);
  const [noteAllocationError, setNoteAllocationError] = useState<string | null>(null);
  const [noteAllocationNotice, setNoteAllocationNotice] = useState<{
    source: string;
    values?: Record<string, string | number>;
  } | null>(null);

  // Portaria (Gatehouse LPR + WhatsApp + Dock Queue) state
  const [gateEntries, setGateEntries] = useState<GateEntry[]>([]);
  const [loadingGate, setLoadingGate] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);
  const [busyGateId, setBusyGateId] = useState<string | null>(null);

  // RAIA 5: Gerenciamento de Risco (GR) state
  const [riskNotifications, setRiskNotifications] = useState<AdmRiskNotification[]>([]);
  const [riskOccurrences, setRiskOccurrences] = useState<RouteRiskOccurrence[]>([]);
  const [riskInRouteVehicles, setRiskInRouteVehicles] = useState<GpsVehicleState[]>([]);
  const [loadingRisk, setLoadingRisk] = useState(false);
  const [riskError, setRiskError] = useState<string | null>(null);
  const [gpsFocusPlate, setGpsFocusPlate] = useState<string | null>(null);

  // 3D Architectural Visualizer Controls
  const [activePreset, setActivePreset] = useState<CameraPresetId>('overview');
  const [focusedDockId, setFocusedDockId] = useState<DockId | null>(null);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [showRoutes, setShowRoutes] = useState(true);
  const [roofCutaway, setRoofCutaway] = useState(false);
  const [cinematicTour, setCinematicTour] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const loadTickets = useCallback(async (token: string) => {
    setLoadingTickets(true);
    setTicketsError(null);
    try {
      const res = await argosApi.getTickets(token);
      setTickets(res.tickets);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthToken(null);
        setAuthUser(null);
        return;
      }
      setTicketsError(
        err instanceof ApiError
          ? err.message
          : 'Erro ao carregar os tickets da API Argos.',
      );
    } finally {
      setLoadingTickets(false);
    }
  }, []);

  const synchronizeTransportNotes = useCallback(async (token: string) => {
    setNoteAllocationError(null);
    try {
      const result = await argosApi.reconcileTransportNotes(token);
      if (result.notesLinked > 0 || result.ticketsUpdated > 0 || result.ticketsCreated > 0) {
        const allocationSummary = result.allocations
          .map(
            (allocation) =>
              `${allocation.vehiclePlate}: NF ${allocation.noteNumbers.join(', ')}`,
          )
          .join(' · ');
        setNoteAllocationNotice({
          source:
            '{notesLinked} nota(s) alocada(s) automaticamente em {ticketsUpdated} ticket(s). {allocationSummary}',
          values: {
            notesLinked: result.notesLinked,
            ticketsUpdated: result.ticketsUpdated,
            allocationSummary,
          },
        });
      }
      return result;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthToken(null);
        setAuthUser(null);
        return null;
      }
      setNoteAllocationError(
        err instanceof ApiError
          ? err.message
          : 'Erro ao sincronizar notas com os tickets de viagem.',
      );
      return null;
    }
  }, []);

  const loadGatehouse = useCallback(async (token: string) => {
    setLoadingGate(true);
    setGateError(null);
    try {
      const res = await argosApi.getGatehouse(token);
      setGateEntries(res.entries);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthToken(null);
        setAuthUser(null);
        return;
      }
      setGateError(
        err instanceof ApiError
          ? err.message
          : 'Erro ao sincronizar registros da Portaria.',
      );
    } finally {
      setLoadingGate(false);
    }
  }, []);

  const loadRiskOverview = useCallback(async (token: string) => {
    setLoadingRisk(true);
    setRiskError(null);
    try {
      const res = await argosApi.getRiskOverview(token);
      setGateEntries(res.gateEntries);
      setRiskNotifications(res.notifications);
      setRiskOccurrences(res.occurrences);
      setRiskInRouteVehicles(res.inRouteVehicles);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthToken(null);
        setAuthUser(null);
        return;
      }
      setRiskError(
        err instanceof ApiError
          ? err.message
          : 'Erro ao sincronizar dados do Gerenciamento de Risco.',
      );
    } finally {
      setLoadingRisk(false);
    }
  }, []);

  useEffect(() => {
    if (authToken) {
      void loadTickets(authToken);
      void loadGatehouse(authToken);
      void loadRiskOverview(authToken);
    }
  }, [authToken, loadTickets, loadGatehouse, loadRiskOverview]);

  useEffect(() => {
    if (!authToken || activeTab !== 'tickets') return;

    const synchronize = async () => {
      const result = await synchronizeTransportNotes(authToken);
      if (result && (result.notesLinked > 0 || result.ticketsUpdated > 0)) {
        await loadTickets(authToken);
      }
    };

    void synchronize();
    const intervalId = window.setInterval(() => void synchronize(), 30_000);

    return () => window.clearInterval(intervalId);
  }, [activeTab, authToken, loadTickets, synchronizeTransportNotes]);

  // Keyboard shortcut 'H' to toggle bottom 3D dock (Zen/Cinema inspection)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key.toLowerCase() === 'h' && activeTab === 'viewer3d') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab]);

  const handleAuthenticated = (user: AuthUser, token: string) => {
    setAuthUser(user);
    setAuthToken(token);
    setActiveTab('viewer3d');
  };

  const handleLogout = async () => {
    const tokenToRevoke = authToken;
    setAuthToken(null);
    setAuthUser(null);
    setTickets([]);
    setNoteAllocationError(null);
    setNoteAllocationNotice(null);
    setGateEntries([]);
    setRiskNotifications([]);
    setRiskOccurrences([]);
    setRiskInRouteVehicles([]);
    setGpsFocusPlate(null);
    setDrawerOpen(false);
    setActivePreset('overview');
    setFocusedDockId(null);
    setRoofCutaway(false);
    setCinematicTour(false);
    if (tokenToRevoke) {
      try {
        await argosApi.logout(tokenToRevoke);
      } catch {
        // Ignore network errors on logout
      }
    }
  };

  const handleAdvanceStatus = async (ticket: TripTicket, nextStatus: TicketStatus) => {
    if (!authToken) return;
    setBusyTicketId(ticket.id);
    try {
      const { ticket: updated } = await argosApi.updateTicket(authToken, ticket.id, {
        status: nextStatus,
      });
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      setTicketsError(
        err instanceof ApiError ? err.message : 'Não foi possível atualizar o status.',
      );
    } finally {
      setBusyTicketId(null);
    }
  };

  const handleDeleteTicket = async (ticket: TripTicket) => {
    if (!authToken) return;
    setBusyTicketId(ticket.id);
    try {
      await argosApi.deleteTicket(authToken, ticket.id);
      setTickets((prev) => prev.filter((t) => t.id !== ticket.id));
      if (selectedTicketId === ticket.id) setSelectedTicketId(null);
    } catch (err) {
      setTicketsError(
        err instanceof ApiError ? err.message : 'Não foi possível excluir o ticket.',
      );
    } finally {
      setBusyTicketId(null);
    }
  };

  // --- Portaria Handlers ---
  const handleGateArrival = async (payload: GateArrivalPayload) => {
    if (!authToken) return;
    setGateError(null);
    try {
      const { entry } = await argosApi.registerGateArrival(authToken, payload);
      setGateEntries((prev) => [entry, ...prev]);
    } catch (err) {
      setGateError(
        err instanceof ApiError ? err.message : 'Erro ao registrar chegada na portaria.',
      );
    }
  };

  const handleCompleteWhatsApp = async (
    id: string,
    payload: WhatsAppCompletePayload,
  ) => {
    if (!authToken) return;
    const { entry } = await argosApi.completeWhatsAppRegistration(authToken, id, payload);
    setGateEntries((prev) => prev.map((g) => (g.id === entry.id ? entry : g)));
  };

  const handleAssignGateDock = async (id: string, dockId: DockId) => {
    if (!authToken) return;
    setBusyGateId(id);
    setGateError(null);
    try {
      const { entry } = await argosApi.assignGateDock(authToken, id, dockId);
      setGateEntries((prev) => prev.map((g) => (g.id === entry.id ? entry : g)));
    } catch (err) {
      setGateError(
        err instanceof ApiError ? err.message : 'Não foi possível chamar o veículo para a doca.',
      );
    } finally {
      setBusyGateId(null);
    }
  };

  const handleConfirmGateDock = async (id: string) => {
    if (!authToken) return;
    setBusyGateId(id);
    setGateError(null);
    try {
      const { entry, ticket, allocationWarning } = await argosApi.confirmGateDock(authToken, id);
      setGateEntries((prev) => prev.map((g) => (g.id === entry.id ? entry : g)));
      if (ticket) {
        setTickets((prev) => [ticket, ...prev.filter((existing) => existing.id !== ticket.id)]);
      }
      if (allocationWarning) {
        setNoteAllocationError(allocationWarning);
        setGateError(allocationWarning);
      } else if (ticket?.transportNoteNumbers?.length) {
        setNoteAllocationNotice({
          source: 'NF {notes} alocadas automaticamente ao ticket {code}.',
          values: {
            notes: ticket.transportNoteNumbers.join(', '),
            code: ticket.code,
          },
        });
      } else {
        setNoteAllocationNotice({
          source:
            'Encoste confirmado. O ticket será criado quando houver nota da Triagem com placa correspondente e itens extraídos.',
        });
      }
    } catch (err) {
      setGateError(
        err instanceof ApiError ? err.message : 'Não foi possível confirmar o encoste na doca.',
      );
    } finally {
      setBusyGateId(null);
    }
  };

  const handleReleaseGateEntry = async (id: string) => {
    if (!authToken) return;
    setBusyGateId(id);
    setGateError(null);
    try {
      const { entry } = await argosApi.releaseGateEntry(authToken, id);
      setGateEntries((prev) => prev.map((g) => (g.id === entry.id ? entry : g)));
    } catch (err) {
      setGateError(
        err instanceof ApiError ? err.message : 'Não foi possível liberar a saída do veículo.',
      );
    } finally {
      setBusyGateId(null);
    }
  };

  // --- RAIA 5: Gerenciamento de Risco Handlers ---
  const handleDecideGateRisk = async (id: string, payload: RiskDecisionPayload) => {
    if (!authToken) return;
    setBusyGateId(id);
    setRiskError(null);
    try {
      const { entry, notification } = await argosApi.decideGateRisk(authToken, id, payload);
      setGateEntries((prev) => prev.map((g) => (g.id === entry.id ? entry : g)));
      if (notification) {
        setRiskNotifications((prev) => [notification, ...prev]);
      }
    } catch (err) {
      setRiskError(
        err instanceof ApiError ? err.message : 'Erro ao registrar decisão de risco.',
      );
    } finally {
      setBusyGateId(null);
    }
  };

  const handleAcknowledgeRiskNotification = async (id: string) => {
    if (!authToken) return;
    try {
      const { notification } = await argosApi.acknowledgeRiskNotification(authToken, id);
      setRiskNotifications((prev) =>
        prev.map((n) => (n.id === notification.id ? notification : n)),
      );
    } catch (err) {
      setRiskError(
        err instanceof ApiError ? err.message : 'Não foi possível confirmar ciência do alerta.',
      );
    }
  };

  const handleCreateRiskOccurrence = async (payload: CreateRiskOccurrencePayload) => {
    if (!authToken) return;
    setRiskError(null);
    try {
      const { occurrence } = await argosApi.createRiskOccurrence(authToken, payload);
      setRiskOccurrences((prev) => [occurrence, ...prev]);
    } catch (err) {
      setRiskError(
        err instanceof ApiError ? err.message : 'Erro ao registrar evento preventivo GR.',
      );
    }
  };

  const handleResolveRiskOccurrence = async (id: string) => {
    if (!authToken) return;
    try {
      const { occurrence } = await argosApi.resolveRiskOccurrence(authToken, id);
      setRiskOccurrences((prev) =>
        prev.map((o) => (o.id === occurrence.id ? occurrence : o)),
      );
    } catch (err) {
      setRiskError(
        err instanceof ApiError ? err.message : 'Erro ao encerrar ocorrência GR.',
      );
    }
  };

  const handleTrackVehicleInGps = (plate: string) => {
    setGpsFocusPlate(plate);
    setActiveTab('gps');
  };

  const handleSelectSector = useCallback(
    (presetId: CameraPresetId, dockId?: DockId) => {
      setCinematicTour(false);
      setActivePreset(presetId);
      setFocusedDockId(dockId ?? null);
    },
    [],
  );

  const handleFocusDockIn3D = (dockId: DockId, ticketId?: string) => {
    setCinematicTour(false);
    setActiveTab('viewer3d');
    setActivePreset(
      DOCK_METADATA[dockId].operation === 'coleta' ? 'cold_docks' : 'sorting',
    );
    setFocusedDockId(dockId);
    if (ticketId) setSelectedTicketId(ticketId);
  };

  if (!authUser || !authToken) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const activeSector =
    ARCHITECTURAL_SECTORS.find((s) => s.presetId === activePreset) ??
    ARCHITECTURAL_SECTORS[0];

  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden bg-[#071426] text-[#F4F7FB]"
      data-state={activeTab}
    >
      {/* Top Bar Contract: 3 clean single-line zones */}
      <header className="z-40 flex h-14 shrink-0 items-center justify-between gap-8 border-b border-[#36CFFF]/15 bg-[#071426] px-5 lg:px-7">
        {/* Zone 1: Single-line Brand Wordmark */}
        <div className="flex shrink-0 items-center gap-2.5 whitespace-nowrap">
          <ArgosBrandMark size="sm" />
          <span className="font-display text-base font-bold tracking-tight text-[#F4F7FB]">
            ARGOS
          </span>
        </div>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          className="flex min-w-0 items-center gap-4 overflow-x-auto text-sm font-medium"
          aria-label={t('Navegação principal do módulo logístico')}
        >
          <button
            type="button"
            onClick={() => setActiveTab('viewer3d')}
            className={`whitespace-nowrap shrink-0 border-b-2 py-4 transition-colors ${
              activeTab === 'viewer3d'
                ? 'border-[#36CFFF] text-[#F4F7FB]'
                : 'border-transparent text-[#94B8D8] hover:text-[#F4F7FB]'
            }`}
          >
            {t('Visão 3D')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tickets')}
            className={`whitespace-nowrap shrink-0 border-b-2 py-4 transition-colors ${
              activeTab === 'tickets'
                ? 'border-[#36CFFF] text-[#F4F7FB]'
                : 'border-transparent text-[#94B8D8] hover:text-[#F4F7FB]'
            }`}
          >
            {t('Tickets de Viagem')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('gps')}
            className={`whitespace-nowrap shrink-0 border-b-2 py-4 transition-colors ${
              activeTab === 'gps'
                ? 'border-[#36CFFF] text-[#F4F7FB]'
                : 'border-transparent text-[#94B8D8] hover:text-[#F4F7FB]'
            }`}
          >
            {t('GPS & Rotas')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('portaria')}
            className={`whitespace-nowrap shrink-0 border-b-2 py-4 transition-colors ${
              activeTab === 'portaria'
                ? 'border-[#36CFFF] text-[#F4F7FB]'
                : 'border-transparent text-[#94B8D8] hover:text-[#F4F7FB]'
            }`}
          >
            {t('Portaria')}
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('risco');
              if (authToken) void loadRiskOverview(authToken);
            }}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border-b-2 py-4 transition-colors ${
              activeTab === 'risco'
                ? 'border-[#36CFFF] text-[#F4F7FB]'
                : 'border-transparent text-[#94B8D8] hover:text-[#F4F7FB]'
            }`}
          >
            <span>{t('Gerenc. Risco')}</span>
            {gateEntries.filter((g) => g.status === 'em_analise_gr').length > 0 && (
              <span className="rounded-md bg-[#6D28D9] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#F4F7FB]">
                {gateEntries.filter((g) => g.status === 'em_analise_gr').length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sectors')}
            className={`whitespace-nowrap shrink-0 border-b-2 py-4 transition-colors ${
              activeTab === 'sectors'
                ? 'border-[#36CFFF] text-[#F4F7FB]'
                : 'border-transparent text-[#94B8D8] hover:text-[#F4F7FB]'
            }`}
          >
            {t('Setores & Docas')}
          </button>
        </nav>

        {/* Zone 3: Primary Action + Sign Out */}
        <div className="flex shrink-0 items-center gap-3">
          <LanguagePicker />
          <span className="hidden text-xs text-[#94B8D8] xl:inline whitespace-nowrap">
            {authUser.name}
          </span>
          <button
            type="button"
            onClick={handleLogout}
            aria-label={t('Sair da conta')}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-[#36CFFF]/20 bg-[#102A43] px-3 py-2 text-xs font-medium text-[#CFE0F0] hover:border-[#36CFFF]/45 hover:text-[#F4F7FB]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{t('Sair')}</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative flex-1 overflow-hidden">
        {/* Keep 3D Architectural Viewport mounted when active so center stays 100% unobstructed */}
        {activeTab === 'viewer3d' && (
          <div className="relative h-full w-full">
            <ArgosHubScene
              tickets={tickets}
              gateEntries={gateEntries}
              activePreset={activePreset}
              focusedDockId={focusedDockId}
              showRoutes={showRoutes}
              roofCutaway={roofCutaway}
              cinematicTour={cinematicTour}
              onSelectSector={handleSelectSector}
              onStopCinematicTour={() => setCinematicTour(false)}
            />

            {/* Minimal Top-Left Architectural Spec Overlay (solid dark rgba, no backdrop-filter) */}
            <div className="pointer-events-none absolute left-5 top-4 z-20 max-w-xs rounded-xl border border-[#36CFFF]/18 bg-[#071426]/90 px-4 py-3">
              <div className="flex items-center gap-2 text-[11px] font-mono text-[#36CFFF]">
                <span>
                  {cinematicTour
                    ? t('TOUR CINEMA')
                    : (focusedDockId ?? activeSector.code)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {focusedDockId
                    ? DOCK_METADATA[focusedDockId].tempRange
                    : activeSector.thermalRange}
                </span>
              </div>
              <div className="mt-0.5 font-display text-sm font-semibold text-[#F4F7FB]">
                {cinematicTour
                  ? t('Apresentação Cinematográfica Contínua')
                  : focusedDockId
                    ? `${focusedDockId} — ${t(DOCK_METADATA[focusedDockId].operationLabel)}`
                    : t(activeSector.name)}
              </div>
              <div className="mt-1 text-[11px] text-[#94B8D8]">
                {cinematicTour
                  ? t('10 Docas Refrigeradas (7 Coleta · 3 Entrega) · Arraste para assumir a câmera')
                  : focusedDockId
                  ? `${t(DOCK_METADATA[focusedDockId].sectorLabel)} · ${t('Clique em outro setor ou arraste para orbitar')}`
                  : `${activeSector.areaSqm.toLocaleString('pt-BR')} m² · ${t('7 Coleta + 3 Entrega Refrigeradas')}`}
              </div>
            </div>

            {/* Slide-Over Tickets Drawer (only visible when toggled open) */}
            <TicketsDrawer
              open={drawerOpen}
              tickets={tickets}
              selectedTicketId={selectedTicketId}
              busyTicketId={busyTicketId}
              onClose={() => setDrawerOpen(false)}
              onSelectTicket={(t) => setSelectedTicketId(t.id)}
              onAdvanceStatus={handleAdvanceStatus}
              onFocusDock={(dock) => {
                setCinematicTour(false);
                setActivePreset(
                  DOCK_METADATA[dock].operation === 'coleta' ? 'cold_docks' : 'sorting',
                );
                setFocusedDockId(dock);
              }}
            />

            {/* Collapsible Unified Bottom Control Dock (Zero Mid-Screen Occlusion) */}
            <div className="pointer-events-none fixed bottom-5 left-1/2 z-30 flex w-[min(1080px,95vw)] -translate-x-1/2 flex-col items-center">
              <button
                type="button"
                onClick={() => setDockCollapsed((prev) => !prev)}
                aria-expanded={!dockCollapsed}
                className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-t-xl border border-b-0 border-[#36CFFF]/22 bg-[#071426]/95 px-3.5 py-1 text-[11px] font-medium text-[#CFE0F0] hover:text-[#36CFFF]"
              >
                {dockCollapsed ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('Mostrar Controles 3D')}</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('Ocultar Controles')}</span>
                  </>
                )}
              </button>

              {!dockCollapsed && (
                <div className="pointer-events-auto flex w-full flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#36CFFF]/22 bg-[#071426]/95 px-4 py-2.5 shadow-2xl">
                  {/* Camera Presets */}
                  <div
                    className="flex flex-wrap items-center gap-1"
                    role="group"
                    aria-label={t('Câmeras arquitetônicas')}
                  >
                    {ARCHITECTURAL_SECTORS.map((sector) => {
                      const active =
                        !cinematicTour &&
                        activePreset === sector.presetId &&
                        focusedDockId === null;
                      return (
                        <button
                          key={sector.presetId}
                          type="button"
                          onClick={() => {
                            setCinematicTour(false);
                            setActivePreset(sector.presetId);
                            setFocusedDockId(null);
                          }}
                          className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                            active
                              ? 'bg-[#1677FF] text-[#F4F7FB]'
                              : 'text-[#94B8D8] hover:bg-[#102A43] hover:text-[#F4F7FB]'
                          }`}
                        >
                          {sector.shortName}
                        </button>
                      );
                    })}
                  </div>

                  {/* Architectural Display Toggles + Tour Cinema + Tickets Drawer Trigger */}
                  <div className="flex flex-wrap items-center gap-2 border-l border-[#36CFFF]/15 pl-3">
                    <button
                      type="button"
                      aria-pressed={cinematicTour}
                      onClick={() => {
                        setFocusedDockId(null);
                        setCinematicTour((prev) => !prev);
                      }}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        cinematicTour
                          ? 'border-[#36CFFF]/70 bg-[#1677FF] text-[#F4F7FB]'
                          : 'border-[#36CFFF]/25 bg-[#102A43] text-[#36CFFF] hover:border-[#36CFFF]/55'
                      }`}
                    >
                      <Film className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('Tour Cinema')}</span>
                    </button>

                    <button
                      type="button"
                      aria-pressed={showRoutes}
                      onClick={() => setShowRoutes((prev) => !prev)}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        showRoutes
                          ? 'border-[#36CFFF]/50 bg-[#102A43] text-[#36CFFF]'
                          : 'border-[#36CFFF]/15 bg-transparent text-[#94B8D8] hover:text-[#F4F7FB]'
                      }`}
                    >
                      <Route className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('Rotas')}</span>
                    </button>

                    <button
                      type="button"
                      aria-pressed={roofCutaway}
                      onClick={() => setRoofCutaway((prev) => !prev)}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        roofCutaway
                          ? 'border-[#36CFFF]/50 bg-[#102A43] text-[#36CFFF]'
                          : 'border-[#36CFFF]/15 bg-transparent text-[#94B8D8] hover:text-[#F4F7FB]'
                      }`}
                    >
                      <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('Corte Telhado')}</span>
                    </button>

                    <button
                      type="button"
                      aria-expanded={drawerOpen}
                      onClick={() => setDrawerOpen((prev) => !prev)}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        drawerOpen
                          ? 'border-[#1677FF] bg-[#1677FF] text-[#F4F7FB]'
                          : 'border-[#36CFFF]/30 bg-[#102A43] text-[#F4F7FB] hover:border-[#36CFFF]/60'
                      }`}
                    >
                      <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('Tickets')} ({tickets.length})</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'tickets' && (
          <TicketsBoard
            tickets={tickets}
            authToken={authToken}
            riskNotifications={riskNotifications}
            loading={loadingTickets}
            error={ticketsError}
            noteAllocationError={noteAllocationError}
            noteAllocationNotice={noteAllocationNotice}
            currentUser={authUser}
            busyTicketId={busyTicketId}
            onRefresh={async () => {
              await synchronizeTransportNotes(authToken);
              await loadTickets(authToken);
              await loadGatehouse(authToken);
              await loadRiskOverview(authToken);
            }}
            onAdvanceStatus={handleAdvanceStatus}
            onDeleteTicket={handleDeleteTicket}
            onFocusDockIn3D={handleFocusDockIn3D}
            onAcknowledgeRiskNotification={handleAcknowledgeRiskNotification}
            onOpenRiskManagement={() => setActiveTab('risco')}
          />
        )}

        {activeTab === 'gps' && (
          <GpsTrackingMap
            tickets={tickets}
            authToken={authToken}
            initialFocusPlate={gpsFocusPlate}
            onRefreshTickets={() => void loadTickets(authToken)}
            onFocusDockIn3D={handleFocusDockIn3D}
          />
        )}

        {activeTab === 'portaria' && (
          <PortariaBoard
            authToken={authToken}
            entries={gateEntries}
            tickets={tickets}
            loading={loadingGate}
            error={gateError}
            busyEntryId={busyGateId}
            onRefresh={() => {
              void loadGatehouse(authToken);
              void loadTickets(authToken);
            }}
            onRegisterArrival={handleGateArrival}
            onCompleteWhatsApp={handleCompleteWhatsApp}
            onAssignDock={handleAssignGateDock}
            onConfirmDock={handleConfirmGateDock}
            onReleaseEntry={handleReleaseGateEntry}
            onFocusGateIn3D={() => {
              setCinematicTour(false);
              setActiveTab('viewer3d');
              setActivePreset('yard');
              setFocusedDockId(null);
            }}
            onFocusDockIn3D={(dockId) => handleFocusDockIn3D(dockId)}
            onOpenRiskManagement={() => {
              setActiveTab('risco');
              void loadRiskOverview(authToken);
            }}
          />
        )}

        {activeTab === 'risco' && (
          <RiskManagementBoard
            gateEntries={gateEntries}
            notifications={riskNotifications}
            occurrences={riskOccurrences}
            inRouteVehicles={riskInRouteVehicles}
            loading={loadingRisk}
            error={riskError}
            busyEntryId={busyGateId}
            onRefresh={() => void loadRiskOverview(authToken)}
            onDecideGateRisk={handleDecideGateRisk}
            onAcknowledgeNotification={handleAcknowledgeRiskNotification}
            onCreateOccurrence={handleCreateRiskOccurrence}
            onResolveOccurrence={handleResolveRiskOccurrence}
            onTrackVehicleInGps={handleTrackVehicleInGps}
            onGoToPortaria={() => setActiveTab('portaria')}
          />
        )}

        {activeTab === 'sectors' && (
          <SectorsOverview
            tickets={tickets}
            onInspectSectorIn3D={(presetId, dockId) => {
              setCinematicTour(false);
              setActiveTab('viewer3d');
              setActivePreset(presetId);
              setFocusedDockId(dockId ?? null);
            }}
          />
        )}
      </main>

    </div>
  );
}
