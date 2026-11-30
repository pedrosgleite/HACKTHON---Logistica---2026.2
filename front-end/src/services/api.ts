import type {
  AdmRiskNotification,
  AuthStatusResponse,
  AuthUser,
  CalculatedRouteResponse,
  CalculateRoutePayload,
  CepLookupResult,
  CreateMapClientPayload,
  CreateRiskOccurrencePayload,
  CreateSavedRoutePayload,
  DockId,
  GateArrivalPayload,
  GateEntry,
  GpsPoint,
  GpsVehicleState,
  MapClient,
  RiskDecisionPayload,
  RouteRiskOccurrence,
  SavedRoute,
  TripTicket,
  TransportPanelNote,
  UpdateTicketPayload,
  WhatsAppCompletePayload,
} from '../types/logistics.ts';
import type { DockOccupancyInfo } from '../utils/gatehouseLogic.ts';

export class ApiError extends Error {
  status: number;
  fields?: Record<string, string>;

  constructor(message: string, status: number, fields?: Record<string, string>) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(
      data.error || `Erro na requisição (${res.status})`,
      res.status,
      data.fields,
    );
  }

  return data as T;
}

export const argosApi = {
  getAuthStatus(): Promise<AuthStatusResponse> {
    return requestJson<AuthStatusResponse>('/api/auth/status');
  },

  bootstrapAdmin(payload: {
    name: string;
    email: string;
    department: string;
    password: string;
  }): Promise<{ user: AuthUser; token: string }> {
    return requestJson('/api/auth/bootstrap-admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  register(payload: {
    name: string;
    email: string;
    department: string;
    password: string;
  }): Promise<{ user: AuthUser; token: string }> {
    return requestJson('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: {
    email: string;
    password: string;
  }): Promise<{ user: AuthUser; token: string }> {
    return requestJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  logout(token: string): Promise<{ ok: boolean }> {
    return requestJson('/api/auth/logout', { method: 'POST' }, token);
  },

  getTickets(token: string): Promise<{ tickets: TripTicket[]; total: number }> {
    return requestJson('/api/tickets', { method: 'GET' }, token);
  },

  reconcileTransportNotes(token: string): Promise<{
    notesLinked: number;
    ticketsUpdated: number;
    ticketsCreated: number;
    allocations: {
      ticketId: string;
      ticketCode: string;
      vehiclePlate: string;
      noteNumbers: number[];
    }[];
  }> {
    return requestJson(
      '/api/tickets/reconcile-notes',
      { method: 'POST' },
      token,
    );
  },

  getTransportNotes(
    token: string,
  ): Promise<{ notes: TransportPanelNote[] }> {
    return requestJson('/api/tickets/transport-notes', { method: 'GET' }, token);
  },

  assignTransportNotePlate(
    token: string,
    noteId: string,
    vehiclePlate: string,
  ): Promise<{ note: TransportPanelNote }> {
    return requestJson(
      `/api/tickets/transport-notes/${encodeURIComponent(noteId)}/plate`,
      {
        method: 'PATCH',
        body: JSON.stringify({ vehiclePlate }),
      },
      token,
    );
  },

  updateTicket(
    token: string,
    id: string,
    payload: UpdateTicketPayload,
  ): Promise<{ ticket: TripTicket }> {
    return requestJson(
      `/api/tickets/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      token,
    );
  },

  deleteTicket(token: string, id: string): Promise<{ ok: boolean; id: string }> {
    return requestJson(
      `/api/tickets/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token,
    );
  },

  getGatehouse(token: string): Promise<{
    entries: GateEntry[];
    availableDocks: DockId[];
    dockMap: DockOccupancyInfo[];
  }> {
    return requestJson('/api/gatehouse', { method: 'GET' }, token);
  },

  getGatehouseTransportNotes(
    token: string,
    id: string,
  ): Promise<{ notes: TransportPanelNote[] }> {
    return requestJson(
      `/api/gatehouse/${encodeURIComponent(id)}/transport-notes`,
      { method: 'GET' },
      token,
    );
  },

  registerGateArrival(
    token: string,
    payload: GateArrivalPayload,
  ): Promise<{ entry: GateEntry }> {
    return requestJson(
      '/api/gatehouse/arrive',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token,
    );
  },

  completeWhatsAppRegistration(
    token: string,
    id: string,
    payload: WhatsAppCompletePayload,
  ): Promise<{ entry: GateEntry }> {
    return requestJson(
      `/api/gatehouse/${encodeURIComponent(id)}/whatsapp-complete`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token,
    );
  },

  assignGateDock(
    token: string,
    id: string,
    dockId: DockId,
  ): Promise<{ entry: GateEntry }> {
    return requestJson(
      `/api/gatehouse/${encodeURIComponent(id)}/assign-dock`,
      {
        method: 'POST',
        body: JSON.stringify({ dockId }),
      },
      token,
    );
  },

  confirmGateDock(
    token: string,
    id: string,
  ): Promise<{
    entry: GateEntry;
    ticket: TripTicket | null;
    allocationWarning: string | null;
  }> {
    return requestJson(
      `/api/gatehouse/${encodeURIComponent(id)}/confirm-dock`,
      { method: 'POST' },
      token,
    );
  },

  releaseGateEntry(token: string, id: string): Promise<{ entry: GateEntry }> {
    return requestJson(
      `/api/gatehouse/${encodeURIComponent(id)}/release`,
      { method: 'POST' },
      token,
    );
  },

  getGpsFleet(token: string): Promise<{
    hubCoords: GpsPoint;
    hubLabel: string;
    corridorGeometries: Record<string, GpsPoint[]>;
    vehicles: GpsVehicleState[];
    totalVehicles: number;
    serverTime: string;
  }> {
    return requestJson('/api/gps/fleet', { method: 'GET' }, token);
  },

  lookupCep(token: string, cep: string): Promise<{ result: CepLookupResult }> {
    return requestJson(
      `/api/geo/cep/${encodeURIComponent(cep)}`,
      { method: 'GET' },
      token,
    );
  },

  getClients(token: string): Promise<{ clients: MapClient[] }> {
    return requestJson('/api/clients', { method: 'GET' }, token);
  },

  createClient(
    token: string,
    payload: CreateMapClientPayload,
  ): Promise<{ client: MapClient }> {
    return requestJson(
      '/api/clients',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token,
    );
  },

  deleteClient(token: string, id: string): Promise<{ ok: boolean; id: string }> {
    return requestJson(
      `/api/clients/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token,
    );
  },

  calculateRoadRoute(
    token: string,
    payload: CalculateRoutePayload,
  ): Promise<{ route: CalculatedRouteResponse }> {
    return requestJson(
      '/api/routes/calculate',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token,
    );
  },

  getSavedRoutes(token: string): Promise<{ routes: SavedRoute[] }> {
    return requestJson('/api/routes', { method: 'GET' }, token);
  },

  createSavedRoute(
    token: string,
    payload: CreateSavedRoutePayload,
  ): Promise<{ route: SavedRoute }> {
    return requestJson(
      '/api/routes',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token,
    );
  },

  deleteSavedRoute(token: string, id: string): Promise<{ ok: boolean; id: string }> {
    return requestJson(
      `/api/routes/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token,
    );
  },

  getRiskOverview(token: string): Promise<{
    gateEntries: GateEntry[];
    notifications: AdmRiskNotification[];
    occurrences: RouteRiskOccurrence[];
    inRouteVehicles: GpsVehicleState[];
  }> {
    return requestJson('/api/risk/overview', { method: 'GET' }, token);
  },

  decideGateRisk(
    token: string,
    id: string,
    payload: RiskDecisionPayload,
  ): Promise<{ entry: GateEntry; notification: AdmRiskNotification | null }> {
    return requestJson(
      `/api/risk/gate/${encodeURIComponent(id)}/decide`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token,
    );
  },

  acknowledgeRiskNotification(
    token: string,
    id: string,
  ): Promise<{ notification: AdmRiskNotification }> {
    return requestJson(
      `/api/risk/notifications/${encodeURIComponent(id)}/ack`,
      { method: 'POST' },
      token,
    );
  },

  createRiskOccurrence(
    token: string,
    payload: CreateRiskOccurrencePayload,
  ): Promise<{ occurrence: RouteRiskOccurrence }> {
    return requestJson(
      '/api/risk/occurrences',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token,
    );
  },

  resolveRiskOccurrence(
    token: string,
    id: string,
  ): Promise<{ occurrence: RouteRiskOccurrence }> {
    return requestJson(
      `/api/risk/occurrences/${encodeURIComponent(id)}/resolve`,
      { method: 'PATCH' },
      token,
    );
  },
};
