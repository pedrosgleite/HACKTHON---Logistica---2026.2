import {
  Clock,
  Crosshair,
  Loader2,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Save,
  Trash2,
} from 'lucide-react';
import {
  formatDrivingDuration,
  ROUTE_COLOR_PALETTE,
} from '../utils/routesAndClientsLogic.ts';
import { HUB_ARGOS_COORDS, HUB_ARGOS_LABEL } from '../utils/gpsLogic.ts';
import type {
  CalculatedRouteResponse,
  MapClient,
  SavedRoute,
} from '../types/logistics.ts';
import { useLanguage } from '../i18n.tsx';

export interface RouteDraftState {
  name: string;
  startPreset: string; // 'hub' | 'custom' | clientId
  startLabel: string;
  startLat: string;
  startLng: string;
  endPreset: string; // 'hub' | 'custom' | clientId
  endLabel: string;
  endLat: string;
  endLng: string;
  color: string;
}

interface RoutesSidebarPanelProps {
  clients: MapClient[];
  savedRoutes: SavedRoute[];
  activeRouteId: string | null;
  draft: RouteDraftState;
  previewRoute: CalculatedRouteResponse | null;
  calculating: boolean;
  saving: boolean;
  error: string | null;
  mapPickMode: null | 'client' | 'route_start' | 'route_end';
  onChangeDraft: (next: RouteDraftState) => void;
  onStartMapPick: (mode: 'route_start' | 'route_end') => void;
  onPreviewRoute: () => void;
  onSaveRoute: () => void;
  onSelectSavedRoute: (route: SavedRoute) => void;
  onDeleteSavedRoute: (id: string) => void;
}

export function RoutesSidebarPanel({
  clients,
  savedRoutes,
  activeRouteId,
  draft,
  previewRoute,
  calculating,
  saving,
  error,
  mapPickMode,
  onChangeDraft,
  onStartMapPick,
  onPreviewRoute,
  onSaveRoute,
  onSelectSavedRoute,
  onDeleteSavedRoute,
}: RoutesSidebarPanelProps) {
  const { t } = useLanguage();
  const applyEndpointPreset = (side: 'start' | 'end', presetValue: string) => {
    if (presetValue === 'hub') {
      if (side === 'start') {
        onChangeDraft({
          ...draft,
          startPreset: 'hub',
          startLabel: HUB_ARGOS_LABEL,
          startLat: HUB_ARGOS_COORDS[0].toFixed(6),
          startLng: HUB_ARGOS_COORDS[1].toFixed(6),
        });
      } else {
        onChangeDraft({
          ...draft,
          endPreset: 'hub',
          endLabel: HUB_ARGOS_LABEL,
          endLat: HUB_ARGOS_COORDS[0].toFixed(6),
          endLng: HUB_ARGOS_COORDS[1].toFixed(6),
        });
      }
      return;
    }

    if (presetValue === 'custom') {
      if (side === 'start') {
        onChangeDraft({ ...draft, startPreset: 'custom' });
      } else {
        onChangeDraft({ ...draft, endPreset: 'custom' });
      }
      return;
    }

    const client = clients.find((c) => c.id === presetValue);
    if (!client) return;

    if (side === 'start') {
      onChangeDraft({
        ...draft,
        startPreset: client.id,
        startLabel: client.name,
        startLat: client.lat.toFixed(6),
        startLng: client.lng.toFixed(6),
      });
    } else {
      onChangeDraft({
        ...draft,
        endPreset: client.id,
        endLabel: client.name,
        endLat: client.lat.toFixed(6),
        endLng: client.lng.toFixed(6),
      });
    }
  };

  return (
    <div className="argos-scrollbar flex-1 space-y-4 overflow-y-auto p-4">
      {/* Create Named Road-Following Route Form */}
      <div className="rounded-xl border border-[#36CFFF]/20 bg-[#071426] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <RouteIcon className="h-4 w-4 text-[#36CFFF]" aria-hidden="true" />
            <h2 className="font-display text-sm font-semibold text-[#F4F7FB]">
              {t('Criar Rota Rodoviária')}
            </h2>
          </div>
          <span className="font-mono text-[10px] text-emerald-400">
            OSRM · Rodovia Real
          </span>
        </div>

        <div className="mt-3 space-y-3">
          {/* Route Name */}
          <div>
            <label
              htmlFor="route-name-input"
              className="block text-[11px] font-medium text-[#94B8D8]"
            >
              {t('Nome da Rota')}
            </label>
            <input
              id="route-name-input"
              type="text"
              value={draft.name}
              onChange={(e) => onChangeDraft({ ...draft, name: e.target.value })}
              placeholder={t('Ex.: Rota Serra → CEASA Rio (Madrugada)')}
              className="mt-1 w-full rounded-lg border border-[#36CFFF]/20 bg-[#0B1C33] px-3 py-2 text-xs text-[#F4F7FB] placeholder-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
            />
          </div>

          {/* Start Point */}
          <div className="rounded-lg border border-[#36CFFF]/14 bg-[#0B1C33]/75 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="route-start-select"
                className="text-[11px] font-semibold text-emerald-400"
              >
                {t('A · Ponto Inicial')}
              </label>
              <button
                type="button"
                onClick={() => onStartMapPick('route_start')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium transition-colors ${
                  mapPickMode === 'route_start'
                    ? 'bg-[#1677FF] text-[#F4F7FB]'
                    : 'border border-[#36CFFF]/25 text-[#36CFFF] hover:bg-[#102A43]'
                }`}
              >
                <Crosshair className="h-3 w-3" aria-hidden="true" />
                <span>{mapPickMode === 'route_start' ? t('Clique no mapa...') : t('Marcar no Mapa')}</span>
              </button>
            </div>
            <select
              id="route-start-select"
              value={draft.startPreset}
              onChange={(e) => applyEndpointPreset('start', e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#36CFFF]/18 bg-[#071426] px-2.5 py-1.5 text-xs text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
            >
              <option value="hub">{t('Nossa Filial ARGOS')} (-22.2622, -42.7872)</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {t('Cliente:')} {c.name}
                </option>
              ))}
              <option value="custom">{t('Coordenada personalizada (Lat / Lng)')}</option>
            </select>

            <div className="mt-2 grid grid-cols-2 gap-2">
              <input
                type="text"
                aria-label={t('Latitude ponto inicial')}
                value={draft.startLat}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    startPreset: 'custom',
                    startLabel: draft.startPreset === 'custom' ? draft.startLabel : t('Ponto Inicial Manual'),
                    startLat: e.target.value,
                  })
                }
                placeholder={t('Latitude')}
                className="rounded-lg border border-[#36CFFF]/15 bg-[#071426] px-2.5 py-1.5 font-mono text-[11px] text-[#E2ECF5] focus:border-[#36CFFF] focus:outline-none"
              />
              <input
                type="text"
                aria-label={t('Longitude ponto inicial')}
                value={draft.startLng}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    startPreset: 'custom',
                    startLabel: draft.startPreset === 'custom' ? draft.startLabel : t('Ponto Inicial Manual'),
                    startLng: e.target.value,
                  })
                }
                placeholder={t('Longitude')}
                className="rounded-lg border border-[#36CFFF]/15 bg-[#071426] px-2.5 py-1.5 font-mono text-[11px] text-[#E2ECF5] focus:border-[#36CFFF] focus:outline-none"
              />
            </div>
          </div>

          {/* End Point */}
          <div className="rounded-lg border border-[#36CFFF]/14 bg-[#0B1C33]/75 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="route-end-select"
                className="text-[11px] font-semibold text-[#36CFFF]"
              >
                {t('B · Ponto Final')}
              </label>
              <button
                type="button"
                onClick={() => onStartMapPick('route_end')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium transition-colors ${
                  mapPickMode === 'route_end'
                    ? 'bg-[#1677FF] text-[#F4F7FB]'
                    : 'border border-[#36CFFF]/25 text-[#36CFFF] hover:bg-[#102A43]'
                }`}
              >
                <Crosshair className="h-3 w-3" aria-hidden="true" />
                <span>{mapPickMode === 'route_end' ? t('Clique no mapa...') : t('Marcar no Mapa')}</span>
              </button>
            </div>
            <select
              id="route-end-select"
              value={draft.endPreset}
              onChange={(e) => applyEndpointPreset('end', e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#36CFFF]/18 bg-[#071426] px-2.5 py-1.5 text-xs text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {t('Cliente:')} {c.name}
                </option>
              ))}
              <option value="hub">{t('Nossa Filial ARGOS')} (-22.2622, -42.7872)</option>
              <option value="custom">{t('Coordenada personalizada (Lat / Lng)')}</option>
            </select>

            <div className="mt-2 grid grid-cols-2 gap-2">
              <input
                type="text"
                aria-label={t('Latitude ponto final')}
                value={draft.endLat}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    endPreset: 'custom',
                    endLabel: draft.endPreset === 'custom' ? draft.endLabel : t('Destino Manual'),
                    endLat: e.target.value,
                  })
                }
                placeholder={t('Latitude')}
                className="rounded-lg border border-[#36CFFF]/15 bg-[#071426] px-2.5 py-1.5 font-mono text-[11px] text-[#E2ECF5] focus:border-[#36CFFF] focus:outline-none"
              />
              <input
                type="text"
                aria-label={t('Longitude ponto final')}
                value={draft.endLng}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    endPreset: 'custom',
                    endLabel: draft.endPreset === 'custom' ? draft.endLabel : t('Destino Manual'),
                    endLng: e.target.value,
                  })
                }
                placeholder={t('Longitude')}
                className="rounded-lg border border-[#36CFFF]/15 bg-[#071426] px-2.5 py-1.5 font-mono text-[11px] text-[#E2ECF5] focus:border-[#36CFFF] focus:outline-none"
              />
            </div>
          </div>

          {/* Route Color Swatches */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[#94B8D8]">{t('Cor da Trajetória')}</span>
            <div className="flex items-center gap-1.5">
              {ROUTE_COLOR_PALETTE.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={t('Cor da rota {color}', { color: hex })}
                  onClick={() => onChangeDraft({ ...draft, color: hex })}
                  className={`h-5 w-5 rounded-full border-2 transition-transform ${
                    draft.color === hex
                      ? 'scale-110 border-[#F4F7FB]'
                      : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          {/* Live OSRM Preview Card */}
          {previewRoute && (
            <div className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 p-2.5 text-xs">
              <div className="flex items-center justify-between font-mono text-[11px] text-emerald-300">
                <span>
                  {previewRoute.followedRoads ? t('Traçado Rodoviário Confirmado') : t('Trajeto Estimado')}
                </span>
                <span>
                  {previewRoute.distanceKm} km · {formatDrivingDuration(previewRoute.durationMin)}
                </span>
              </div>
              <div className="mt-1 truncate text-[11px] text-[#CFE0F0]">
                {previewRoute.highwaySummary}
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-rose-400/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {t(error)}
            </div>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={calculating || saving}
              onClick={onPreviewRoute}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#36CFFF]/35 bg-[#102A43] px-3 py-2 text-xs font-medium text-[#36CFFF] transition-colors hover:border-[#36CFFF]/70 disabled:opacity-50"
            >
              {calculating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{t('Traçar Rodovia')}</span>
            </button>

            <button
              type="button"
              disabled={saving || calculating}
              onClick={onSaveRoute}
              className="argos-btn-glow inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1677FF] px-3 py-2 text-xs font-semibold text-[#F4F7FB] transition-colors hover:bg-[#2382ff] disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{t('Salvar Rota')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Saved Routes List */}
      <div>
        <div className="mb-2 flex items-center justify-between px-0.5">
          <h3 className="text-xs font-semibold text-[#CFE0F0]">
            {t('Rotas Salvas')} ({savedRoutes.length})
          </h3>
          <span className="font-mono text-[10px] text-[#7F9EB8]">
            {t('Clique para focar no mapa')}
          </span>
        </div>

        {savedRoutes.length === 0 ? (
          <div className="rounded-xl border border-[#36CFFF]/14 bg-[#071426] px-4 py-6 text-center text-xs text-[#94B8D8]">
            {t('Nenhuma rota personalizada salva ainda. Defina o ponto inicial, ponto final e dê um nome acima para traçar pela rodovia.')}
          </div>
        ) : (
          <div className="space-y-2">
            {savedRoutes.map((route) => {
              const isSelected = route.id === activeRouteId;
              return (
                <div
                  key={route.id}
                  className={`rounded-xl border p-3 transition-colors ${
                    isSelected
                      ? 'border-[#36CFFF]/70 bg-[#102A43]'
                      : 'border-[#36CFFF]/14 bg-[#071426] hover:border-[#36CFFF]/35'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectSavedRoute(route)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: route.color }}
                        />
                        <span className="truncate font-display text-xs font-semibold text-[#F4F7FB]">
                          {route.name}
                        </span>
                      </div>

                      <div className="mt-1.5 space-y-0.5 text-[11px] text-[#94B8D8]">
                        <div className="flex items-center gap-1 truncate">
                          <MapPin className="h-3 w-3 shrink-0 text-emerald-400" aria-hidden="true" />
                          <span className="truncate">{t(route.start.label)}</span>
                        </div>
                        <div className="flex items-center gap-1 truncate">
                          <MapPin className="h-3 w-3 shrink-0 text-[#36CFFF]" aria-hidden="true" />
                          <span className="truncate">{t(route.end.label)}</span>
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-[10px]">
                        <span className="text-[#F4F7FB]">{route.distanceKm} km</span>
                        <span className="text-[#5F7E9B]">·</span>
                        <span className="inline-flex items-center gap-1 text-[#36CFFF]">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {formatDrivingDuration(route.durationMin)}
                        </span>
                        <span className="text-[#5F7E9B]">·</span>
                        <span className={route.followedRoads ? 'text-emerald-400' : 'text-amber-300'}>
                          {route.followedRoads ? t('Via Rodovia') : t('Estimada')}
                        </span>
                      </div>
                      <div className="mt-1 truncate text-[10px] text-[#7F9EB8]">
                        {route.highwaySummary}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteSavedRoute(route.id)}
                      aria-label={t('Excluir rota {name}', { name: route.name })}
                      className="rounded-lg p-1.5 text-[#7F9EB8] hover:bg-rose-500/15 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
