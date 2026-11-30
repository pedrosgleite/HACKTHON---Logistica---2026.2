import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Building2,
  Compass,
  Crosshair,
  Eye,
  Gauge,
  Layers,
  MapPin,
  Navigation,
  Pause,
  Play,
  RefreshCw,
  Route as RouteIcon,
  Search,
  Thermometer,
  Truck,
  X,
} from 'lucide-react';
import { ApiError, argosApi } from '../services/api.ts';
import {
  buildGpsFleetSnapshot,
  FLEET_500_TARGET,
  HUB_ARGOS_COORDS,
  HUB_ARGOS_LABEL,
  splitRouteAtProgress,
} from '../utils/gpsLogic.ts';
import {
  CLIENT_CATEGORY_LABELS,
  formatDrivingDuration,
  isValidBrazilianCep,
  isValidCoordinatePair,
  normalizeBrazilianCep,
  ROUTE_COLOR_PALETTE,
  validateCreateRoutePayload,
  validateMapClientPayload,
} from '../utils/routesAndClientsLogic.ts';
import {
  DOCK_METADATA,
  evaluateColdChainRisk,
  TICKET_STATUS_META,
} from '../utils/ticketsLogic.ts';
import {
  ClientsSidebarPanel,
  type ClientDraftState,
  type LocalizedStatusMessage,
} from './ClientsSidebarPanel.tsx';
import {
  RoutesSidebarPanel,
  type RouteDraftState,
} from './RoutesSidebarPanel.tsx';
import type {
  CalculatedRouteResponse,
  DockId,
  GpsPoint,
  GpsVehicleState,
  MapClient,
  SavedRoute,
  TripTicket,
} from '../types/logistics.ts';
import { useLanguage } from '../i18n.tsx';

interface GpsTrackingMapProps {
  tickets: TripTicket[];
  authToken: string;
  initialFocusPlate?: string | null;
  onRefreshTickets: () => void;
  onFocusDockIn3D: (dockId: DockId, ticketId?: string) => void;
}

type GpsFilter = 'todos' | 'em_rota' | 'alerta' | 'hub';
type SidebarTab = 'frota' | 'rotas' | 'clientes';
type MapLayerId = 'noturno' | 'rodoviario' | 'satelite' | 'topografico';
type MapPickMode = null | 'client' | 'route_start' | 'route_end';

interface MapLayerSpec {
  id: MapLayerId;
  label: string;
  layers: { url: string; attribution: string; maxZoom?: number; opacity?: number }[];
}

const MAP_LAYER_OPTIONS: MapLayerSpec[] = [
  {
    id: 'noturno',
    label: 'Noturno',
    layers: [
      {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        attribution: 'Tiles &copy; Esri · Leaflet',
        maxZoom: 16,
      },
      {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
        attribution: 'Tiles &copy; Esri',
        maxZoom: 16,
        opacity: 0.92,
      },
    ],
  },
  {
    id: 'rodoviario',
    label: 'Rodoviário',
    layers: [
      {
        url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '&copy; OpenStreetMap contributors · Leaflet',
        maxZoom: 19,
      },
    ],
  },
  {
    id: 'satelite',
    label: 'Satélite',
    layers: [
      {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        attribution: 'Imagery &copy; Esri · Leaflet',
        maxZoom: 18,
      },
      {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        attribution: 'Labels &copy; Esri',
        maxZoom: 18,
        opacity: 0.95,
      },
    ],
  },
  {
    id: 'topografico',
    label: 'Relevo',
    layers: [
      {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
        attribution: 'Topo &copy; Esri · Leaflet',
        maxZoom: 18,
      },
    ],
  },
];

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getStatusAccent(status: GpsVehicleState['status']): string {
  if (status === 'em_rota') return '#22C55E';
  if (status === 'alerta') return '#F59E0B';
  if (status === 'carregando') return '#36CFFF';
  if (status === 'entregue') return '#60A5FA';
  return '#94B8D8';
}

function createHubIcon(): L.DivIcon {
  return L.divIcon({
    className: 'argos-hub-pin',
    iconSize: [168, 36],
    iconAnchor: [18, 18],
    html: `
      <div style="display:flex;align-items:center;gap:8px;pointer-events:auto;">
        <div style="width:34px;height:34px;border-radius:10px;background:#071426;border:2px solid #36CFFF;display:flex;align-items:center;justify-content:center;box-shadow:0 0 20px rgba(54,207,255,0.55);">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#36CFFF" stroke-width="2.2">
            <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/>
            <circle cx="12" cy="12" r="3" fill="#36CFFF"/>
          </svg>
        </div>
        <div style="background:rgba(7,20,38,0.94);border:1px solid rgba(54,207,255,0.45);border-radius:8px;padding:3px 9px;color:#F4F7FB;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,0.5);">
          NOSSA FILIAL · ARGOS
        </div>
      </div>
    `,
  });
}

function createSelectedTruckIcon(vehicle: GpsVehicleState): L.DivIcon {
  const accent = getStatusAccent(vehicle.status);
  const safePlate = escapeHtml(vehicle.vehiclePlate);

  return L.divIcon({
    className: 'argos-truck-pin',
    iconSize: [112, 46],
    iconAnchor: [56, 23],
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;gap:3px;">
        <div style="width:30px;height:30px;border-radius:999px;background:#071426;border:2px solid #36CFFF;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 4px rgba(54,207,255,0.35), 0 8px 20px rgba(0,0,0,0.65);">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="${accent}" style="transform:rotate(${vehicle.headingDeg}deg);">
            <path d="M12 2L19 20L12 16L5 20L12 2Z"/>
          </svg>
        </div>
        <div style="background:rgba(7,20,38,0.96);border:1px solid #36CFFF;border-radius:6px;padding:1px 7px;color:#F4F7FB;font-family:JetBrains Mono,monospace;font-size:10px;font-weight:700;letter-spacing:0.03em;white-space:nowrap;">
          ${safePlate}
        </div>
      </div>
    `,
  });
}

function createClientPinIcon(client: MapClient): L.DivIcon {
  const safeName = escapeHtml(
    client.name.length > 26 ? `${client.name.slice(0, 25)}…` : client.name,
  );
  return L.divIcon({
    className: 'argos-client-pin',
    iconSize: [170, 28],
    iconAnchor: [12, 14],
    html: `
      <div style="display:flex;align-items:center;gap:6px;pointer-events:auto;">
        <div style="width:22px;height:22px;border-radius:7px;background:#071426;border:2px solid #F59E0B;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,0.5);">
          <div style="width:7px;height:7px;border-radius:999px;background:#F59E0B;"></div>
        </div>
        <div style="background:rgba(7,20,38,0.92);border:1px solid rgba(245,158,11,0.45);border-radius:6px;padding:2px 7px;color:#FEF3C7;font-size:10px;font-weight:600;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.45);">
          ${safeName}
        </div>
      </div>
    `,
  });
}

function createRouteEndpointIcon(badge: 'A' | 'B', label: string, color: string): L.DivIcon {
  const safeLabel = escapeHtml(label.length > 24 ? `${label.slice(0, 23)}…` : label);
  return L.divIcon({
    className: 'argos-route-end-pin',
    iconSize: [180, 28],
    iconAnchor: [12, 14],
    html: `
      <div style="display:flex;align-items:center;gap:6px;">
        <div style="width:22px;height:22px;border-radius:999px;background:${color};border:2px solid #071426;color:#071426;font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(0,0,0,0.55);">
          ${badge}
        </div>
        <div style="background:rgba(7,20,38,0.94);border:1px solid ${color};border-radius:6px;padding:2px 7px;color:#F4F7FB;font-size:10px;font-weight:600;white-space:nowrap;">
          ${safeLabel}
        </div>
      </div>
    `,
  });
}

const INITIAL_CLIENT_DRAFT: ClientDraftState = {
  name: '',
  category: 'supermercado',
  locationMode: 'cep',
  cep: '',
  address: '',
  cityState: '',
  lat: '',
  lng: '',
  phone: '',
  notes: '',
};

const INITIAL_ROUTE_DRAFT: RouteDraftState = {
  name: '',
  startPreset: 'hub',
  startLabel: HUB_ARGOS_LABEL,
  startLat: HUB_ARGOS_COORDS[0].toFixed(6),
  startLng: HUB_ARGOS_COORDS[1].toFixed(6),
  endPreset: 'custom',
  endLabel: 'CEASA Rio de Janeiro',
  endLat: '-22.833100',
  endLng: '-43.321200',
  color: ROUTE_COLOR_PALETTE[0],
};

export function GpsTrackingMap({
  tickets,
  authToken,
  initialFocusPlate,
  onRefreshTickets,
  onFocusDockIn3D,
}: GpsTrackingMapProps) {
  const { t } = useLanguage();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const canvasRendererRef = useRef<L.Canvas | null>(null);
  const baseLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const fleetCanvasLayerRef = useRef<L.LayerGroup | null>(null);
  const vehicleMarkersRef = useRef<Map<string, L.CircleMarker>>(new Map());
  const selectedLayerRef = useRef<L.LayerGroup | null>(null);
  const clientsLayerRef = useRef<L.LayerGroup | null>(null);
  const savedRoutesLayerRef = useRef<L.LayerGroup | null>(null);

  // Fleet & Map state
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('frota');
  const [filter, setFilter] = useState<GpsFilter>('todos');
  const [fleetSearch, setFleetSearch] = useState('');
  const [visibleFleetCount, setVisibleFleetCount] = useState(30);
  const [liveTracking, setLiveTracking] = useState(true);
  const [mapLayerId, setMapLayerId] = useState<MapLayerId>('noturno');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [syncingApi, setSyncingApi] = useState(false);
  const [corridorGeometries, setCorridorGeometries] = useState<Record<string, GpsPoint[]>>({});
  const [serverFleet, setServerFleet] = useState<GpsVehicleState[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showTelemetryCard, setShowTelemetryCard] = useState(true);

  // Clients state
  const [clients, setClients] = useState<MapClient[]>([]);
  const [clientDraft, setClientDraft] = useState<ClientDraftState>(INITIAL_CLIENT_DRAFT);
  const [lookingUpCep, setLookingUpCep] = useState(false);
  const [cepStatusMsg, setCepStatusMsg] = useState<LocalizedStatusMessage | null>(null);
  const [savingClient, setSavingClient] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);

  // Named Road-Following Routes state
  const [savedRoutes, setSavedRoutes] = useState<SavedRoute[]>([]);
  const [activeRouteId, setActiveRouteId] = useState<string | null>(null);
  const [routeDraft, setRouteDraft] = useState<RouteDraftState>(INITIAL_ROUTE_DRAFT);
  const [previewRoute, setPreviewRoute] = useState<CalculatedRouteResponse | null>(null);
  const [calculatingRoute, setCalculatingRoute] = useState(false);
  const [savingRoute, setSavingRoute] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  // Map Click-to-Pick state
  const [mapPickMode, setMapPickMode] = useState<MapPickMode>(null);
  const mapPickModeRef = useRef<MapPickMode>(null);
  useEffect(() => {
    mapPickModeRef.current = mapPickMode;
    const map = mapInstanceRef.current;
    if (map) {
      map.getContainer().style.cursor = mapPickMode ? 'crosshair' : '';
    }
  }, [mapPickMode]);

  // Sync live 500-vehicle fleet, clients, and saved routes from API
  const fetchAllGeoData = useCallback(async () => {
    setSyncingApi(true);
    try {
      const [fleetRes, clientsRes, routesRes] = await Promise.all([
        argosApi.getGpsFleet(authToken),
        argosApi.getClients(authToken),
        argosApi.getSavedRoutes(authToken),
      ]);
      setServerFleet(fleetRes.vehicles);
      if (fleetRes.corridorGeometries) {
        setCorridorGeometries(fleetRes.corridorGeometries);
      }
      setClients(clientsRes.clients);
      setSavedRoutes(routesRes.routes);
      setElapsedSec(0);

      // Default route endpoint to first registered client if custom was untouched
      if (clientsRes.clients.length > 0) {
        const first = clientsRes.clients[0];
        setRouteDraft((prev) =>
          prev.endPreset === 'custom' && prev.name === ''
            ? {
                ...prev,
                endPreset: first.id,
                endLabel: first.name,
                endLat: first.lat.toFixed(6),
                endLng: first.lng.toFixed(6),
              }
            : prev,
        );
      }
    } catch {
      // Fall back smoothly to deterministic local 500-vehicle fleet
      setServerFleet(null);
    } finally {
      setSyncingApi(false);
    }
  }, [authToken]);

  useEffect(() => {
    void fetchAllGeoData();
  }, [fetchAllGeoData, tickets]);

  // Re-poll once after 3.5s so background-hydrated OSRM highway geometries snap all 500 vehicles to roads
  useEffect(() => {
    const t = window.setTimeout(() => {
      void argosApi
        .getGpsFleet(authToken)
        .then((res) => {
          if (res.corridorGeometries && Object.keys(res.corridorGeometries).length > 0) {
            setCorridorGeometries(res.corridorGeometries);
          }
        })
        .catch(() => undefined);
    }, 3500);
    return () => window.clearTimeout(t);
  }, [authToken]);

  // Smooth live GPS ticker (updates all 500 vehicles smoothly on Leaflet Canvas)
  useEffect(() => {
    if (!liveTracking) return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1.5);
    }, 1500);
    return () => window.clearInterval(timer);
  }, [liveTracking]);

  const vehicles = useMemo(() => {
    if (serverFleet && elapsedSec === 0) {
      return serverFleet;
    }
    return buildGpsFleetSnapshot(
      tickets,
      elapsedSec,
      new Date().toISOString(),
      true,
      FLEET_500_TARGET,
      corridorGeometries,
    );
  }, [tickets, serverFleet, elapsedSec, corridorGeometries]);

  // Honor focus jump from Gerenciamento de Risco (Raia 5)
  useEffect(() => {
    if (!initialFocusPlate || vehicles.length === 0) return;
    const target = vehicles.find((v) => v.vehiclePlate === initialFocusPlate);
    if (target) {
      setSelectedId(target.ticketId);
      setShowTelemetryCard(true);
      setSidebarTab('frota');
      const map = mapInstanceRef.current;
      if (map) {
        map.flyTo([target.currentLat, target.currentLng], 10, { duration: 0.8 });
      }
    }
  }, [initialFocusPlate, vehicles]);

  // Auto-select first active on-road truck once
  useEffect(() => {
    if (selectedId && vehicles.some((v) => v.ticketId === selectedId)) {
      return;
    }
    const firstActive =
      vehicles.find((v) => v.status === 'em_rota') ??
      vehicles.find((v) => v.status === 'alerta') ??
      vehicles[0] ??
      null;
    setSelectedId(firstActive ? firstActive.ticketId : null);
  }, [vehicles, selectedId]);

  const filteredVehicles = useMemo(() => {
    const q = fleetSearch.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (filter === 'em_rota' && v.status !== 'em_rota') return false;
      if (filter === 'alerta' && v.status !== 'alerta') return false;
      if (filter === 'hub' && v.status !== 'agendado' && v.status !== 'carregando') {
        return false;
      }
      if (q) {
        const hay = `${v.vehiclePlate} ${v.code} ${v.driverName} ${v.destination} ${v.highway} ${v.productName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [vehicles, filter, fleetSearch]);

  const visibleVehicles = useMemo(
    () => filteredVehicles.slice(0, visibleFleetCount),
    [filteredVehicles, visibleFleetCount],
  );

  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.ticketId === selectedId) ?? null,
    [vehicles, selectedId],
  );

  // Initialize Leaflet Map ONCE with high-performance Canvas renderer for 500 vehicles
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapInstanceRef.current) return;

    const map = L.map(container, {
      center: HUB_ARGOS_COORDS,
      zoom: 9,
      minZoom: 5,
      maxZoom: 18,
      zoomControl: false,
      preferCanvas: true,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);

    const canvasRenderer = L.canvas({ padding: 0.5 });
    const baseLayerGroup = L.layerGroup().addTo(map);
    const savedRoutesLayer = L.layerGroup().addTo(map);
    const fleetCanvasLayer = L.layerGroup().addTo(map);
    const clientsLayer = L.layerGroup().addTo(map);
    const selectedLayer = L.layerGroup().addTo(map);

    // Pin Nossa Filial ARGOS (-22.262175695202565, -42.787230540069636)
    const hubMarker = L.marker(HUB_ARGOS_COORDS, {
      icon: createHubIcon(),
      zIndexOffset: 900,
    }).addTo(map);
    hubMarker.bindTooltip(
      `<strong>${HUB_ARGOS_LABEL}</strong><br/>Lat: ${HUB_ARGOS_COORDS[0].toFixed(6)} · Lng: ${HUB_ARGOS_COORDS[1].toFixed(6)}`,
      { direction: 'top', offset: [0, -16] },
    );

    // Click handler for coordinate picking on map (Clients / Routes)
    map.on('click', (e: L.LeafletMouseEvent) => {
      const mode = mapPickModeRef.current;
      if (!mode) return;
      const latStr = e.latlng.lat.toFixed(6);
      const lngStr = e.latlng.lng.toFixed(6);

      if (mode === 'client') {
        setClientDraft((prev) => ({
          ...prev,
          locationMode: 'latlng',
          lat: latStr,
          lng: lngStr,
        }));
        setClientError(null);
      } else if (mode === 'route_start') {
        setRouteDraft((prev) => ({
          ...prev,
          startPreset: 'custom',
          startLabel: `Ponto Mapa (${e.latlng.lat.toFixed(3)}, ${e.latlng.lng.toFixed(3)})`,
          startLat: latStr,
          startLng: lngStr,
        }));
        setPreviewRoute(null);
        setRouteError(null);
      } else if (mode === 'route_end') {
        setRouteDraft((prev) => ({
          ...prev,
          endPreset: 'custom',
          endLabel: `Destino Mapa (${e.latlng.lat.toFixed(3)}, ${e.latlng.lng.toFixed(3)})`,
          endLat: latStr,
          endLng: lngStr,
        }));
        setPreviewRoute(null);
        setRouteError(null);
      }

      setMapPickMode(null);
    });

    mapInstanceRef.current = map;
    canvasRendererRef.current = canvasRenderer;
    baseLayerGroupRef.current = baseLayerGroup;
    savedRoutesLayerRef.current = savedRoutesLayer;
    fleetCanvasLayerRef.current = fleetCanvasLayer;
    clientsLayerRef.current = clientsLayer;
    selectedLayerRef.current = selectedLayer;

    const ro = new ResizeObserver(() => {
      map.invalidateSize();
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      vehicleMarkersRef.current.clear();
      map.remove();
      mapInstanceRef.current = null;
      canvasRendererRef.current = null;
      baseLayerGroupRef.current = null;
      savedRoutesLayerRef.current = null;
      fleetCanvasLayerRef.current = null;
      clientsLayerRef.current = null;
      selectedLayerRef.current = null;
    };
  }, []);

  // Swap native Leaflet basemap tile layers cleanly (NEVER touch mapContainerRef className!)
  useEffect(() => {
    const map = mapInstanceRef.current;
    const baseGroup = baseLayerGroupRef.current;
    if (!map || !baseGroup) return;

    baseGroup.clearLayers();
    const spec =
      MAP_LAYER_OPTIONS.find((opt) => opt.id === mapLayerId) ?? MAP_LAYER_OPTIONS[0];

    spec.layers.forEach((layerCfg) => {
      L.tileLayer(layerCfg.url, {
        maxZoom: layerCfg.maxZoom ?? 18,
        opacity: layerCfg.opacity ?? 1,
        attribution: layerCfg.attribution,
      }).addTo(baseGroup);
    });

    const maxNativeZoom = spec.layers[0]?.maxZoom ?? 18;
    if (map.getZoom() > maxNativeZoom) {
      map.setZoom(maxNativeZoom);
    }
  }, [mapLayerId]);

  // High-performance 60fps in-place Canvas update for ALL 500 vehicles
  useEffect(() => {
    const fleetLayer = fleetCanvasLayerRef.current;
    const renderer = canvasRendererRef.current;
    const map = mapInstanceRef.current;
    if (!fleetLayer || !renderer || !map) return;

    const markerMap = vehicleMarkersRef.current;
    const activeIds = new Set<string>();

    for (const v of vehicles) {
      activeIds.add(v.ticketId);
      const accent = getStatusAccent(v.status);
      const isAlert = v.status === 'alerta';
      const existing = markerMap.get(v.ticketId);

      if (existing) {
        existing.setLatLng([v.currentLat, v.currentLng]);
      } else {
        const cm = L.circleMarker([v.currentLat, v.currentLng], {
          renderer,
          radius: isAlert ? 5.5 : 4.2,
          color: '#071426',
          weight: 1.2,
          fillColor: accent,
          fillOpacity: 0.92,
        });

        cm.bindTooltip(
          `<strong>${escapeHtml(v.vehiclePlate)}</strong> · ${escapeHtml(v.driverName)}<br/>${escapeHtml(t('Destino:'))} ${escapeHtml(v.destination)} · ${v.speedKmh} km/h`,
          { direction: 'top', offset: [0, -6] },
        );

        cm.on('click', () => {
          if (mapPickModeRef.current) return;
          setSelectedId(v.ticketId);
          setShowTelemetryCard(true);
          map.flyTo([v.currentLat, v.currentLng], Math.max(map.getZoom(), 10), {
            duration: 0.65,
          });
        });

        cm.addTo(fleetLayer);
        markerMap.set(v.ticketId, cm);
      }
    }

    // Prune any removed vehicles cleanly
    for (const [id, marker] of markerMap.entries()) {
      if (!activeIds.has(id)) {
        fleetLayer.removeLayer(marker);
        markerMap.delete(id);
      }
    }
  }, [vehicles, t]);

  // Render Selected Vehicle DOM directional marker + split highway route
  useEffect(() => {
    const selectedLayer = selectedLayerRef.current;
    if (!selectedLayer) return;

    selectedLayer.clearLayers();

    if (selectedVehicle && sidebarTab === 'frota') {
      if (selectedVehicle.waypoints.length >= 2) {
        const { completed, remaining } = splitRouteAtProgress(
          selectedVehicle.waypoints,
          selectedVehicle.progress,
        );
        if (completed.length >= 2) {
          L.polyline(completed, {
            color: selectedVehicle.status === 'alerta' ? '#F59E0B' : '#36CFFF',
            weight: 4,
            opacity: 0.92,
          }).addTo(selectedLayer);
        }
        if (remaining.length >= 2) {
          L.polyline(remaining, {
            color: '#1677FF',
            weight: 3,
            opacity: 0.8,
            dashArray: '7 7',
          }).addTo(selectedLayer);
        }
      }

      L.marker([selectedVehicle.currentLat, selectedVehicle.currentLng], {
        icon: createSelectedTruckIcon(selectedVehicle),
        zIndexOffset: 1100,
      }).addTo(selectedLayer);
    }
  }, [selectedVehicle, sidebarTab]);

  // Render Registered Map Clients Layer
  useEffect(() => {
    const clientsLayer = clientsLayerRef.current;
    const map = mapInstanceRef.current;
    if (!clientsLayer || !map) return;

    clientsLayer.clearLayers();

    clients.forEach((client) => {
      const marker = L.marker([client.lat, client.lng], {
        icon: createClientPinIcon(client),
        zIndexOffset: 700,
      });
      marker.bindTooltip(
        `<strong>${escapeHtml(client.name)}</strong><br/>${escapeHtml(t(CLIENT_CATEGORY_LABELS[client.category]))}${client.cep ? ` · CEP ${escapeHtml(client.cep)}` : ''}<br/>${escapeHtml(client.address)}`,
        { direction: 'top', offset: [0, -14] },
      );
      marker.on('click', () => {
        if (mapPickModeRef.current) return;
        map.flyTo([client.lat, client.lng], Math.max(map.getZoom(), 11), {
          duration: 0.7,
        });
      });
      marker.addTo(clientsLayer);
    });
  }, [clients, t]);

  // Render Saved Road-Following Routes + Active OSRM Preview Route
  useEffect(() => {
    const routesLayer = savedRoutesLayerRef.current;
    if (!routesLayer) return;

    routesLayer.clearLayers();

    savedRoutes.forEach((route) => {
      const isFocused = route.id === activeRouteId;
      if (route.geometry.length >= 2) {
        // Subtle dark casing so highway path stands out on any basemap (Dark, OSM, Satellite, Topo)
        L.polyline(route.geometry, {
          color: '#071426',
          weight: isFocused ? 8 : 5,
          opacity: isFocused ? 0.85 : 0.45,
        }).addTo(routesLayer);

        const poly = L.polyline(route.geometry, {
          color: route.color,
          weight: isFocused ? 5 : 3,
          opacity: isFocused ? 0.98 : 0.72,
        }).addTo(routesLayer);

        poly.bindTooltip(
          `<strong>${escapeHtml(route.name)}</strong><br/>${route.distanceKm} km · ${formatDrivingDuration(route.durationMin)}<br/>${escapeHtml(route.highwaySummary)}`,
          { sticky: true },
        );
        poly.on('click', () => {
          setActiveRouteId(route.id);
          setSidebarTab('rotas');
        });
      }

      if (isFocused) {
        L.marker([route.start.lat, route.start.lng], {
          icon: createRouteEndpointIcon('A', route.start.label, '#22C55E'),
          zIndexOffset: 980,
        }).addTo(routesLayer);

        L.marker([route.end.lat, route.end.lng], {
          icon: createRouteEndpointIcon('B', route.end.label, route.color),
          zIndexOffset: 980,
        }).addTo(routesLayer);
      }
    });

    // Live OSRM road preview before saving
    if (previewRoute && previewRoute.geometry.length >= 2) {
      L.polyline(previewRoute.geometry, {
        color: '#071426',
        weight: 8,
        opacity: 0.85,
      }).addTo(routesLayer);

      L.polyline(previewRoute.geometry, {
        color: routeDraft.color,
        weight: 5,
        opacity: 0.95,
        dashArray: '10 6',
      }).addTo(routesLayer);

      const startPt = previewRoute.geometry[0];
      const endPt = previewRoute.geometry[previewRoute.geometry.length - 1];
      L.marker(startPt, {
        icon: createRouteEndpointIcon(
          'A',
          t(routeDraft.startLabel || 'Início'),
          '#22C55E',
        ),
        zIndexOffset: 1020,
      }).addTo(routesLayer);
      L.marker(endPt, {
        icon: createRouteEndpointIcon('B', routeDraft.endLabel || 'Fim', routeDraft.color),
        zIndexOffset: 1020,
      }).addTo(routesLayer);
    }
  }, [savedRoutes, activeRouteId, previewRoute, routeDraft.color, routeDraft.startLabel, routeDraft.endLabel, t]);

  // --- Handlers ---
  const handleSelectVehicle = (v: GpsVehicleState) => {
    setSelectedId(v.ticketId);
    setShowTelemetryCard(true);
    const map = mapInstanceRef.current;
    if (map) {
      map.flyTo([v.currentLat, v.currentLng], 10, { duration: 0.75 });
    }
  };

  const handleFitAllFleet = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const pts: L.LatLngExpression[] = [HUB_ARGOS_COORDS];
    // Sample every 10th vehicle + clients so fitBounds is instantaneous
    for (let i = 0; i < vehicles.length; i += 10) {
      pts.push([vehicles[i].currentLat, vehicles[i].currentLng]);
    }
    clients.forEach((c) => pts.push([c.lat, c.lng]));
    map.fitBounds(L.latLngBounds(pts), { padding: [50, 50], maxZoom: 10 });
  };

  const handleCenterFilial = () => {
    const map = mapInstanceRef.current;
    if (map) {
      map.flyTo(HUB_ARGOS_COORDS, 12, { duration: 0.8 });
    }
  };

  // --- CEP Lookup & Client CRUD Handlers ---
  const handleLookupCep = async () => {
    setClientError(null);
    setCepStatusMsg(null);
    if (!isValidBrazilianCep(clientDraft.cep)) {
      setClientError('Informe um CEP brasileiro válido com 8 dígitos (ex.: 25953-000).');
      return;
    }

    setLookingUpCep(true);
    try {
      const { result } = await argosApi.lookupCep(
        authToken,
        normalizeBrazilianCep(clientDraft.cep),
      );
      setClientDraft((prev) => ({
        ...prev,
        cep: result.cep,
        address: result.address || prev.address,
        cityState: result.cityState || prev.cityState,
        lat: result.lat !== null ? result.lat.toFixed(6) : prev.lat,
        lng: result.lng !== null ? result.lng.toFixed(6) : prev.lng,
      }));
      if (result.lat !== null && result.lng !== null) {
        setCepStatusMsg({
          source: 'Localizado via {source}: {city}',
          values: { source: result.source, city: result.cityState },
        });
        const map = mapInstanceRef.current;
        if (map) {
          map.flyTo([result.lat, result.lng], 13, { duration: 0.8 });
        }
      } else {
        setCepStatusMsg({
          source: 'Endereço localizado ({city}). Clique no mapa para ajustar o pino.',
          values: { city: result.cityState },
        });
      }
    } catch (err) {
      setClientError(
        err instanceof ApiError ? err.message : 'Erro ao consultar o CEP informado.',
      );
    } finally {
      setLookingUpCep(false);
    }
  };

  const handleSaveClient = async () => {
    setClientError(null);
    const lat = Number(clientDraft.lat.replace(',', '.'));
    const lng = Number(clientDraft.lng.replace(',', '.'));

    const payload = {
      name: clientDraft.name,
      category: clientDraft.category,
      locationMode: clientDraft.locationMode,
      cep: clientDraft.cep || undefined,
      address: clientDraft.address || undefined,
      cityState: clientDraft.cityState || undefined,
      lat,
      lng,
      phone: clientDraft.phone || undefined,
      notes: clientDraft.notes || undefined,
    };

    const validation = validateMapClientPayload(payload);
    if (!validation.valid) {
      setClientError(Object.values(validation.errors)[0]);
      return;
    }

    setSavingClient(true);
    try {
      const { client } = await argosApi.createClient(authToken, payload);
      setClients((prev) => [client, ...prev]);
      setClientDraft({ ...INITIAL_CLIENT_DRAFT, locationMode: clientDraft.locationMode });
      setCepStatusMsg(null);
      const map = mapInstanceRef.current;
      if (map) {
        map.flyTo([client.lat, client.lng], 12, { duration: 0.8 });
      }
    } catch (err) {
      setClientError(
        err instanceof ApiError ? err.message : 'Não foi possível cadastrar o cliente.',
      );
    } finally {
      setSavingClient(false);
    }
  };

  const handleDeleteClient = async (id: string) => {
    try {
      await argosApi.deleteClient(authToken, id);
      setClients((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setClientError(
        err instanceof ApiError ? err.message : 'Erro ao remover cliente.',
      );
    }
  };

  const handleFocusClient = (client: MapClient) => {
    const map = mapInstanceRef.current;
    if (map) {
      map.flyTo([client.lat, client.lng], 13, { duration: 0.8 });
    }
  };

  const handleCreateRouteToClient = (client: MapClient) => {
    setRouteDraft({
      name: `Filial → ${client.name.slice(0, 36)}`,
      startPreset: 'hub',
      startLabel: HUB_ARGOS_LABEL,
      startLat: HUB_ARGOS_COORDS[0].toFixed(6),
      startLng: HUB_ARGOS_COORDS[1].toFixed(6),
      endPreset: client.id,
      endLabel: client.name,
      endLat: client.lat.toFixed(6),
      endLng: client.lng.toFixed(6),
      color: ROUTE_COLOR_PALETTE[savedRoutes.length % ROUTE_COLOR_PALETTE.length],
    });
    setPreviewRoute(null);
    setRouteError(null);
    setSidebarTab('rotas');
  };

  // --- Road-Following Routes Handlers ---
  const handlePreviewRoadRoute = async () => {
    setRouteError(null);
    const startLat = Number(routeDraft.startLat.replace(',', '.'));
    const startLng = Number(routeDraft.startLng.replace(',', '.'));
    const endLat = Number(routeDraft.endLat.replace(',', '.'));
    const endLng = Number(routeDraft.endLng.replace(',', '.'));

    if (!isValidCoordinatePair(startLat, startLng) || !isValidCoordinatePair(endLat, endLng)) {
      setRouteError('Informe coordenadas válidas para o Ponto Inicial e Ponto Final.');
      return;
    }

    setCalculatingRoute(true);
    try {
      const { route } = await argosApi.calculateRoadRoute(authToken, {
        startLat,
        startLng,
        endLat,
        endLng,
      });
      setPreviewRoute(route);
      setActiveRouteId(null);
      const map = mapInstanceRef.current;
      if (map && route.geometry.length >= 2) {
        map.fitBounds(L.latLngBounds(route.geometry), { padding: [70, 70], maxZoom: 12 });
      }
    } catch (err) {
      setRouteError(
        err instanceof ApiError ? err.message : 'Erro ao traçar rota rodoviária.',
      );
    } finally {
      setCalculatingRoute(false);
    }
  };

  const handleSaveNamedRoute = async () => {
    setRouteError(null);
    const startLat = Number(routeDraft.startLat.replace(',', '.'));
    const startLng = Number(routeDraft.startLng.replace(',', '.'));
    const endLat = Number(routeDraft.endLat.replace(',', '.'));
    const endLng = Number(routeDraft.endLng.replace(',', '.'));

    const payload = {
      name: routeDraft.name,
      start: {
        label: routeDraft.startLabel || HUB_ARGOS_LABEL,
        lat: startLat,
        lng: startLng,
        clientId:
          routeDraft.startPreset !== 'hub' && routeDraft.startPreset !== 'custom'
            ? routeDraft.startPreset
            : null,
      },
      end: {
        label: routeDraft.endLabel || 'Destino',
        lat: endLat,
        lng: endLng,
        clientId:
          routeDraft.endPreset !== 'hub' && routeDraft.endPreset !== 'custom'
            ? routeDraft.endPreset
            : null,
      },
      color: routeDraft.color,
    };

    const validation = validateCreateRoutePayload(payload);
    if (!validation.valid) {
      setRouteError(Object.values(validation.errors)[0]);
      return;
    }

    setSavingRoute(true);
    try {
      const { route } = await argosApi.createSavedRoute(authToken, payload);
      setSavedRoutes((prev) => [route, ...prev]);
      setActiveRouteId(route.id);
      setPreviewRoute(null);
      setRouteDraft((prev) => ({
        ...prev,
        name: '',
        color: ROUTE_COLOR_PALETTE[(savedRoutes.length + 1) % ROUTE_COLOR_PALETTE.length],
      }));
      const map = mapInstanceRef.current;
      if (map && route.geometry.length >= 2) {
        map.fitBounds(L.latLngBounds(route.geometry), { padding: [70, 70], maxZoom: 12 });
      }
    } catch (err) {
      setRouteError(
        err instanceof ApiError ? err.message : 'Erro ao salvar rota rodoviária.',
      );
    } finally {
      setSavingRoute(false);
    }
  };

  const handleSelectSavedRoute = (route: SavedRoute) => {
    setActiveRouteId(route.id);
    setPreviewRoute(null);
    const map = mapInstanceRef.current;
    if (map && route.geometry.length >= 2) {
      map.fitBounds(L.latLngBounds(route.geometry), { padding: [70, 70], maxZoom: 12 });
    }
  };

  const handleDeleteSavedRoute = async (id: string) => {
    try {
      await argosApi.deleteSavedRoute(authToken, id);
      setSavedRoutes((prev) => prev.filter((r) => r.id !== id));
      if (activeRouteId === id) setActiveRouteId(null);
    } catch (err) {
      setRouteError(
        err instanceof ApiError ? err.message : 'Não foi possível excluir a rota.',
      );
    }
  };

  const onRoadCount = useMemo(
    () => vehicles.filter((v) => v.status === 'em_rota').length,
    [vehicles],
  );
  const alertCount = useMemo(
    () => vehicles.filter((v) => v.status === 'alerta').length,
    [vehicles],
  );
  const atHubCount = useMemo(
    () => vehicles.filter((v) => v.status === 'agendado' || v.status === 'carregando').length,
    [vehicles],
  );

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#071426] lg:flex-row">
      {/* Left/Center Full-Bleed Leaflet GPS Map */}
      <div className="relative flex-1 min-h-[420px]">
        {/* IMPORTANT: Keep className static so React never wipes Leaflet's .leaflet-container classes */}
        <div
          ref={mapContainerRef}
          data-testid="argos-gps-leaflet-map"
          className="argos-leaflet-map h-full w-full"
          aria-label={t('Mapa interativo Leaflet de monitoramento GPS, rotas rodoviárias e clientes Argos')}
        />

        {/* Map Pick Mode Floating Banner */}
        {mapPickMode && (
          <div className="pointer-events-auto absolute left-1/2 top-16 z-[470] flex -translate-x-1/2 items-center gap-3 rounded-xl border border-[#36CFFF] bg-[#071426]/95 px-4 py-2 text-xs text-[#F4F7FB] shadow-2xl">
            <Crosshair className="h-4 w-4 text-[#36CFFF]" aria-hidden="true" />
            <span>
              {t('Clique em qualquer ponto do mapa para definir')}{' '}
              <strong>
                {mapPickMode === 'client'
                  ? t('a localização do cliente')
                  : mapPickMode === 'route_start'
                    ? t('o Ponto Inicial da rota')
                    : t('o Ponto Final da rota')}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => setMapPickMode(null)}
              className="rounded-md border border-[#36CFFF]/30 px-2 py-0.5 text-[11px] text-[#94B8D8] hover:text-[#F4F7FB]"
            >
              {t('Cancelar')}
            </button>
          </div>
        )}

        {/* Top-Left Floating Map Control Bar */}
        <div className="pointer-events-none absolute left-4 top-4 z-[450] flex flex-wrap items-center gap-2 pr-14">
          <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-[#36CFFF]/25 bg-[#071426]/92 px-3.5 py-2 shadow-xl">
            <Navigation className="h-3.5 w-3.5 text-[#36CFFF]" aria-hidden="true" />
            <span className="font-display text-xs font-semibold text-[#F4F7FB]">
              GPS &amp; Rotas · Leaflet
            </span>
            <span className="font-mono text-[11px] text-[#36CFFF]" data-testid="gps-total-vehicles">
              {vehicles.length} {t('veículos')}
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-[#36CFFF]/20 bg-[#071426]/92 p-1 shadow-xl">
            <button
              type="button"
              onClick={() => setLiveTracking((prev) => !prev)}
              aria-pressed={liveTracking}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                liveTracking
                  ? 'bg-[#1677FF] text-[#F4F7FB]'
                  : 'text-[#94B8D8] hover:bg-[#102A43] hover:text-[#F4F7FB]'
              }`}
            >
              {liveTracking ? (
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{liveTracking ? t('Ao Vivo') : t('Pausado')}</span>
            </button>

            <button
              type="button"
              onClick={handleFitAllFleet}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#CFE0F0] hover:bg-[#102A43] hover:text-[#36CFFF]"
            >
              <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('Enquadrar Frota')}</span>
            </button>

            <button
              type="button"
              onClick={handleCenterFilial}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#CFE0F0] hover:bg-[#102A43] hover:text-[#36CFFF]"
            >
              <MapPin className="h-3.5 w-3.5 text-[#36CFFF]" aria-hidden="true" />
              <span>{t('Nossa Filial')}</span>
            </button>

            <button
              type="button"
              disabled={syncingApi}
              onClick={() => {
                onRefreshTickets();
                void fetchAllGeoData();
              }}
              aria-label={t('Sincronizar frota, rotas e clientes')}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-[#94B8D8] hover:bg-[#102A43] hover:text-[#36CFFF] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncingApi ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>

          {/* Native Multi-Map Style Selector (Noturno, Rodoviário, Satélite, Relevo) */}
          <div
            role="group"
            aria-label={t('Selecionar estilo do mapa Leaflet')}
            className="pointer-events-auto flex items-center gap-1 rounded-xl border border-[#36CFFF]/22 bg-[#071426]/92 p-1 shadow-xl"
          >
            <span className="inline-flex items-center gap-1 pl-2 pr-1 text-[11px] font-medium text-[#94B8D8]">
              <Layers className="h-3.5 w-3.5 text-[#36CFFF]" aria-hidden="true" />
              <span className="hidden xl:inline">{t('Mapa:')}</span>
            </span>
            {MAP_LAYER_OPTIONS.map((layer) => {
              const active = mapLayerId === layer.id;
              return (
                <button
                  key={layer.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMapLayerId(layer.id)}
                  className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#1677FF] text-[#F4F7FB]'
                      : 'text-[#CFE0F0] hover:bg-[#102A43] hover:text-[#36CFFF]'
                  }`}
                >
                  {t(layer.label)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom-Left Selected Vehicle Live Telemetry Card */}
        {selectedVehicle && showTelemetryCard && sidebarTab === 'frota' && (
          <div className="pointer-events-auto absolute bottom-4 left-4 right-4 z-[450] max-w-2xl rounded-2xl border border-[#36CFFF]/25 bg-[#071426]/95 p-4 shadow-2xl">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono text-sm font-bold text-[#F4F7FB]">
                    {selectedVehicle.vehiclePlate}
                  </span>
                  <span className="font-mono text-[#36CFFF]">{selectedVehicle.code}</span>
                  <span aria-hidden="true" className="text-[#5F7E9B]">
                    ·
                  </span>
                  <span
                    className={`font-semibold ${TICKET_STATUS_META[selectedVehicle.status].colorClass}`}
                  >
                    {t(TICKET_STATUS_META[selectedVehicle.status].label)}
                  </span>
                  <span aria-hidden="true" className="text-[#5F7E9B]">
                    ·
                  </span>
                  <span className="font-mono text-[#94B8D8]">
                    {selectedVehicle.dockId} ({t(DOCK_METADATA[selectedVehicle.dockId].shortTag)})
                  </span>
                </div>
                <div className="mt-1 text-xs text-[#CFE0F0]">
                  {selectedVehicle.productName} · {t('Motorista:')}{' '}
                  <span className="font-medium text-[#F4F7FB]">
                    {selectedVehicle.driverName}
                  </span>{' '}
                  · {selectedVehicle.highway}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onFocusDockIn3D(selectedVehicle.dockId, selectedVehicle.ticketId)
                  }
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#36CFFF]/30 bg-[#102A43] px-3 py-1.5 text-xs font-medium text-[#36CFFF] hover:border-[#36CFFF]/60"
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('Ver {dock} no 3D', { dock: selectedVehicle.dockId })}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowTelemetryCard(false)}
                  aria-label={t('Minimizar telemetria do veículo')}
                  className="rounded-lg p-1.5 text-[#7F9EB8] hover:bg-[#102A43] hover:text-[#F4F7FB]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 border-t border-[#36CFFF]/15 pt-3 text-xs sm:grid-cols-4">
              <div>
                <div className="flex items-center gap-1 text-[11px] text-[#94B8D8]">
                  <Compass className="h-3 w-3 text-[#36CFFF]" aria-hidden="true" />
                  <span>{t('Coordenadas GPS')}</span>
                </div>
                <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#F4F7FB]">
                  {selectedVehicle.currentLat.toFixed(4)}, {selectedVehicle.currentLng.toFixed(4)}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1 text-[11px] text-[#94B8D8]">
                  <Gauge className="h-3 w-3 text-[#36CFFF]" aria-hidden="true" />
                  <span>{t('Velocidade / Rumo')}</span>
                </div>
                <div className="mt-0.5 font-mono text-xs tabular-nums text-[#F4F7FB]">
                  {selectedVehicle.speedKmh} km/h · {selectedVehicle.headingDeg}°
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1 text-[11px] text-[#94B8D8]">
                  <Truck className="h-3 w-3 text-[#36CFFF]" aria-hidden="true" />
                  <span>{t('Distância Restante')}</span>
                </div>
                <div className="mt-0.5 font-mono text-xs tabular-nums text-[#F4F7FB]">
                  {selectedVehicle.remainingDistanceKm} km / {selectedVehicle.totalDistanceKm} km
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1 text-[11px] text-[#94B8D8]">
                  <Thermometer className="h-3 w-3 text-[#36CFFF]" aria-hidden="true" />
                  <span>{t('Cadeia Fria Baú')}</span>
                </div>
                <div
                  className={`mt-0.5 font-mono text-xs tabular-nums ${
                    evaluateColdChainRisk(
                      selectedVehicle.currentTempC,
                      selectedVehicle.targetTempC,
                    ) === 'critico'
                      ? 'text-rose-400'
                      : evaluateColdChainRisk(
                            selectedVehicle.currentTempC,
                            selectedVehicle.targetTempC,
                          ) === 'alerta'
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                  }`}
                >
                  {selectedVehicle.currentTempC.toFixed(1)}°C ({t('alvo')}{' '}
                  {selectedVehicle.targetTempC.toFixed(1)}°C)
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right Multi-Module Sidebar: Frota (500) · Rotas Rodoviárias · Clientes no Mapa */}
      <aside
        aria-label={t('Painel de Frota, Rotas Rodoviárias e Clientes no Mapa')}
        className="flex h-[360px] w-full shrink-0 flex-col border-t border-[#36CFFF]/15 bg-[#0B1C33] lg:h-full lg:w-[410px] lg:border-l lg:border-t-0"
      >
        {/* Sidebar Header + 3 Module Tabs */}
        <div className="border-b border-[#36CFFF]/15 px-4 pt-4 pb-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-mono text-[10px] text-[#36CFFF]">
                FILIAL {HUB_ARGOS_COORDS[0].toFixed(4)}, {HUB_ARGOS_COORDS[1].toFixed(4)}
              </div>
              <h1 className="mt-0.5 font-display text-base font-bold text-[#F4F7FB]">
                {t('Central GPS, Rotas & Clientes')}
              </h1>
            </div>
          </div>

          {/* 3 Primary Sidebar Module Tabs */}
          <div
            role="tablist"
            aria-label={t('Módulos do mapa logístico')}
            className="mt-3 grid grid-cols-3 gap-1 rounded-xl border border-[#36CFFF]/18 bg-[#071426] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={sidebarTab === 'frota'}
              onClick={() => {
                setSidebarTab('frota');
                setMapPickMode(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors ${
                sidebarTab === 'frota'
                  ? 'bg-[#1677FF] text-[#F4F7FB]'
                  : 'text-[#94B8D8] hover:text-[#F4F7FB]'
              }`}
            >
              <Truck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('Frota')} ({vehicles.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={sidebarTab === 'rotas'}
              onClick={() => {
                setSidebarTab('rotas');
                setMapPickMode(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors ${
                sidebarTab === 'rotas'
                  ? 'bg-[#1677FF] text-[#F4F7FB]'
                  : 'text-[#94B8D8] hover:text-[#F4F7FB]'
              }`}
            >
              <RouteIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('Rotas')} ({savedRoutes.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={sidebarTab === 'clientes'}
              onClick={() => {
                setSidebarTab('clientes');
                setMapPickMode(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors ${
                sidebarTab === 'clientes'
                  ? 'bg-[#1677FF] text-[#F4F7FB]'
                  : 'text-[#94B8D8] hover:text-[#F4F7FB]'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('Clientes')} ({clients.length})</span>
            </button>
          </div>
        </div>

        {/* TAB 1: Frota (500 veículos) */}
        {sidebarTab === 'frota' && (
          <>
            <div className="border-b border-[#36CFFF]/12 px-4 py-3">
              {/* Compact Fleet Counters */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <div className="text-[11px] text-[#94B8D8]">{t('Em Rota')}</div>
                  <div className="font-mono text-base font-semibold tabular-nums text-emerald-400">
                    {onRoadCount}
                  </div>
                </div>
                <div className="border-l border-[#36CFFF]/12 pl-3">
                  <div className="text-[11px] text-[#94B8D8]">{t('Alertas')}</div>
                  <div className="font-mono text-base font-semibold tabular-nums text-amber-300">
                    {alertCount}
                  </div>
                </div>
                <div className="border-l border-[#36CFFF]/12 pl-3">
                  <div className="text-[11px] text-[#94B8D8]">{t('Na Filial')}</div>
                  <div className="font-mono text-base font-semibold tabular-nums text-[#36CFFF]">
                    {atHubCount}
                  </div>
                </div>
              </div>

              {/* Search across all 500 vehicles */}
              <div className="relative mt-2.5">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7F9EB8]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={fleetSearch}
                  onChange={(e) => {
                    setFleetSearch(e.target.value);
                    setVisibleFleetCount(30);
                  }}
                  placeholder={t('Buscar placa, motorista, destino ou rodovia...')}
                  aria-label={t('Buscar nos 500 veículos')}
                  className="w-full rounded-lg border border-[#36CFFF]/18 bg-[#071426] py-1.5 pl-8 pr-3 text-xs text-[#F4F7FB] placeholder-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
                />
              </div>

              {/* Status Filter Tabs */}
              <div
                className="mt-2.5 flex gap-1 rounded-lg border border-[#36CFFF]/14 bg-[#071426] p-1"
                role="tablist"
                aria-label={t('Filtrar frota no mapa GPS')}
              >
                {(
                  [
                    { value: 'todos', label: t('Todos') },
                    { value: 'em_rota', label: t('Em Rota') },
                    { value: 'alerta', label: t('Alertas') },
                    { value: 'hub', label: t('Filial') },
                  ] as { value: GpsFilter; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={filter === tab.value}
                    onClick={() => {
                      setFilter(tab.value);
                      setVisibleFleetCount(30);
                    }}
                    className={`flex-1 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                      filter === tab.value
                        ? 'bg-[#1677FF] text-[#F4F7FB]'
                        : 'text-[#94B8D8] hover:text-[#F4F7FB]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Paginated Vehicle List (keeps DOM fast while all 500 render on Canvas) */}
            <div className="argos-scrollbar flex-1 space-y-2 overflow-y-auto p-4">
              {visibleVehicles.length === 0 ? (
                <div className="rounded-xl border border-[#36CFFF]/15 bg-[#071426] px-4 py-8 text-center text-xs text-[#94B8D8]">
                  {t('Nenhum veículo encontrado neste filtro.')}
                </div>
              ) : (
                <>
                  {visibleVehicles.map((v) => {
                    const isSelected = v.ticketId === selectedId;
                    const pct = Math.round(v.progress * 100);
                    const meta = DOCK_METADATA[v.dockId];

                    return (
                      <button
                        key={v.ticketId}
                        type="button"
                        onClick={() => handleSelectVehicle(v)}
                        className={`w-full rounded-xl border p-3 text-left transition-colors ${
                          isSelected
                            ? 'border-[#36CFFF]/65 bg-[#102A43]'
                            : 'border-[#36CFFF]/12 bg-[#071426] hover:border-[#36CFFF]/35'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#F4F7FB]">
                              {v.vehiclePlate}
                            </span>
                            <span className="font-mono text-[10px] text-[#36CFFF]">
                              {v.code}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] tabular-nums text-[#CFE0F0]">
                            {v.speedKmh > 0 ? `${v.speedKmh} km/h` : t('Parado')}
                          </span>
                        </div>

                        <div className="mt-1 truncate text-xs font-medium text-[#E2ECF5]">
                          {v.productName}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-[#94B8D8]">
                          {v.destination} · {v.driverName}
                        </div>

                        <div className="mt-1.5 flex items-center justify-between text-[11px]">
                          <span className={TICKET_STATUS_META[v.status].colorClass}>
                            {t(TICKET_STATUS_META[v.status].label)}
                          </span>
                          <span className="font-mono text-[#94B8D8]">
                            {v.dockId} ·{' '}
                            <span
                              className={
                                meta.operation === 'coleta'
                                  ? 'text-[#36CFFF]'
                                  : 'text-emerald-400'
                              }
                            >
                              {t(meta.shortTag)}
                            </span>
                          </span>
                        </div>

                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#0B1C33]">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${Math.max(4, pct)}%`,
                              backgroundColor: getStatusAccent(v.status),
                            }}
                          />
                        </div>

                        <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-[#7F9EB8]">
                          <span>{pct}% {t('concluído')}</span>
                          <span>
                            {v.remainingDistanceKm} km · {t('Prev.')} {v.estimatedArrival}
                          </span>
                        </div>
                      </button>
                    );
                  })}

                  {visibleFleetCount < filteredVehicles.length && (
                    <button
                      type="button"
                      onClick={() => setVisibleFleetCount((prev) => prev + 30)}
                      className="w-full rounded-xl border border-[#36CFFF]/25 bg-[#071426] py-2.5 text-xs font-medium text-[#36CFFF] hover:border-[#36CFFF]/55 hover:bg-[#102A43]"
                    >
                      {t('Mostrar mais veículos ({visible} de {total})', { visible: visibleFleetCount, total: filteredVehicles.length })}
                    </button>
                  )}
                </>
              )}
            </div>
          </>
        )}

        {/* TAB 2: Módulo de Rotas Rodoviárias */}
        {sidebarTab === 'rotas' && (
          <RoutesSidebarPanel
            clients={clients}
            savedRoutes={savedRoutes}
            activeRouteId={activeRouteId}
            draft={routeDraft}
            previewRoute={previewRoute}
            calculating={calculatingRoute}
            saving={savingRoute}
            error={routeError}
            mapPickMode={mapPickMode}
            onChangeDraft={(next) => {
              setRouteDraft(next);
              setPreviewRoute(null);
            }}
            onStartMapPick={(mode) =>
              setMapPickMode((prev) => (prev === mode ? null : mode))
            }
            onPreviewRoute={() => void handlePreviewRoadRoute()}
            onSaveRoute={() => void handleSaveNamedRoute()}
            onSelectSavedRoute={handleSelectSavedRoute}
            onDeleteSavedRoute={(id) => void handleDeleteSavedRoute(id)}
          />
        )}

        {/* TAB 3: Cadastro de Clientes no Mapa (CEP ou Lat/Lng) */}
        {sidebarTab === 'clientes' && (
          <ClientsSidebarPanel
            clients={clients}
            draft={clientDraft}
            lookingUpCep={lookingUpCep}
            cepStatusMsg={cepStatusMsg}
            saving={savingClient}
            error={clientError}
            mapPickMode={mapPickMode}
            onChangeDraft={(next) => {
              setClientDraft(next);
              setClientError(null);
            }}
            onLookupCep={() => void handleLookupCep()}
            onStartMapPick={() =>
              setMapPickMode((prev) => (prev === 'client' ? null : 'client'))
            }
            onSaveClient={() => void handleSaveClient()}
            onFocusClient={handleFocusClient}
            onCreateRouteToClient={handleCreateRouteToClient}
            onDeleteClient={(id) => void handleDeleteClient(id)}
          />
        )}
      </aside>
    </div>
  );
}
