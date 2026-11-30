import {
  Building2,
  Crosshair,
  Loader2,
  MapPin,
  Plus,
  Route as RouteIcon,
  Search,
  Trash2,
} from 'lucide-react';
import {
  CLIENT_CATEGORY_LABELS,
  formatCepDisplay,
} from '../utils/routesAndClientsLogic.ts';
import type {
  ClientCategory,
  ClientLocationMode,
  MapClient,
} from '../types/logistics.ts';
import { useLanguage } from '../i18n.tsx';

export interface LocalizedStatusMessage {
  source: string;
  values?: Record<string, string | number>;
}

export interface ClientDraftState {
  name: string;
  category: ClientCategory;
  locationMode: ClientLocationMode;
  cep: string;
  address: string;
  cityState: string;
  lat: string;
  lng: string;
  phone: string;
  notes: string;
}

interface ClientsSidebarPanelProps {
  clients: MapClient[];
  draft: ClientDraftState;
  lookingUpCep: boolean;
  cepStatusMsg: LocalizedStatusMessage | null;
  saving: boolean;
  error: string | null;
  mapPickMode: null | 'client' | 'route_start' | 'route_end';
  onChangeDraft: (next: ClientDraftState) => void;
  onLookupCep: () => void;
  onStartMapPick: () => void;
  onSaveClient: () => void;
  onFocusClient: (client: MapClient) => void;
  onCreateRouteToClient: (client: MapClient) => void;
  onDeleteClient: (id: string) => void;
}

export function ClientsSidebarPanel({
  clients,
  draft,
  lookingUpCep,
  cepStatusMsg,
  saving,
  error,
  mapPickMode,
  onChangeDraft,
  onLookupCep,
  onStartMapPick,
  onSaveClient,
  onFocusClient,
  onCreateRouteToClient,
  onDeleteClient,
}: ClientsSidebarPanelProps) {
  const { t } = useLanguage();
  return (
    <div className="argos-scrollbar flex-1 space-y-4 overflow-y-auto p-4">
      {/* Client Registration Form */}
      <div className="rounded-xl border border-[#36CFFF]/20 bg-[#071426] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#36CFFF]" aria-hidden="true" />
            <h2 className="font-display text-sm font-semibold text-[#F4F7FB]">
              {t('Cadastrar Cliente no Mapa')}
            </h2>
          </div>
        </div>

        {/* Mode Toggle: CEP vs Latitude/Longitude */}
        <div
          role="tablist"
          aria-label={t('Modo de localização do cliente')}
          className="mt-3 grid grid-cols-2 gap-1 rounded-lg border border-[#36CFFF]/15 bg-[#0B1C33] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={draft.locationMode === 'cep'}
            onClick={() => onChangeDraft({ ...draft, locationMode: 'cep' })}
            className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
              draft.locationMode === 'cep'
                ? 'bg-[#1677FF] text-[#F4F7FB]'
                : 'text-[#94B8D8] hover:text-[#F4F7FB]'
            }`}
          >
            {t('Por CEP')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={draft.locationMode === 'latlng'}
            onClick={() => onChangeDraft({ ...draft, locationMode: 'latlng' })}
            className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
              draft.locationMode === 'latlng'
                ? 'bg-[#1677FF] text-[#F4F7FB]'
                : 'text-[#94B8D8] hover:text-[#F4F7FB]'
            }`}
          >
            {t('Por Lat / Lng')}
          </button>
        </div>

        <div className="mt-3 space-y-2.5">
          {/* Client Name */}
          <div>
            <label
              htmlFor="client-name-input"
              className="block text-[11px] font-medium text-[#94B8D8]"
            >
              {t('Nome do Cliente / Unidade')}
            </label>
            <input
              id="client-name-input"
              type="text"
              value={draft.name}
              onChange={(e) => onChangeDraft({ ...draft, name: e.target.value })}
              placeholder={t('Ex.: Supermercado Serra Verde')}
              className="mt-1 w-full rounded-lg border border-[#36CFFF]/18 bg-[#0B1C33] px-3 py-1.5 text-xs text-[#F4F7FB] placeholder-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
            />
          </div>

          {/* Category & Phone */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="client-category-select"
                className="block text-[11px] font-medium text-[#94B8D8]"
              >
                {t('Categoria')}
              </label>
              <select
                id="client-category-select"
                value={draft.category}
                onChange={(e) =>
                  onChangeDraft({ ...draft, category: e.target.value as ClientCategory })
                }
                className="mt-1 w-full rounded-lg border border-[#36CFFF]/18 bg-[#0B1C33] px-2 py-1.5 text-xs text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
              >
                {(Object.keys(CLIENT_CATEGORY_LABELS) as ClientCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {t(CLIENT_CATEGORY_LABELS[cat])}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="client-phone-input"
                className="block text-[11px] font-medium text-[#94B8D8]"
              >
                {t('Telefone / WhatsApp')}
              </label>
              <input
                id="client-phone-input"
                type="text"
                value={draft.phone}
                onChange={(e) => onChangeDraft({ ...draft, phone: e.target.value })}
                placeholder="(21) 99999-0000"
                className="mt-1 w-full rounded-lg border border-[#36CFFF]/18 bg-[#0B1C33] px-2.5 py-1.5 text-xs text-[#F4F7FB] placeholder-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
              />
            </div>
          </div>

          {/* CEP Lookup Section */}
          {draft.locationMode === 'cep' && (
            <div className="rounded-lg border border-[#36CFFF]/16 bg-[#0B1C33]/80 p-2.5">
              <label
                htmlFor="client-cep-input"
                className="block text-[11px] font-medium text-[#36CFFF]"
              >
                {t('CEP do Cliente (Auto-localiza no Mapa)')}
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="client-cep-input"
                  type="text"
                  value={draft.cep}
                  onChange={(e) =>
                    onChangeDraft({ ...draft, cep: formatCepDisplay(e.target.value) })
                  }
                  placeholder="25953-000"
                  maxLength={9}
                  className="min-w-0 flex-1 rounded-lg border border-[#36CFFF]/20 bg-[#071426] px-2.5 py-1.5 font-mono text-xs text-[#F4F7FB] placeholder-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={lookingUpCep}
                  onClick={onLookupCep}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#102A43] px-3 py-1.5 text-xs font-medium text-[#36CFFF] border border-[#36CFFF]/35 hover:border-[#36CFFF]/70 disabled:opacity-50"
                >
                  {lookingUpCep ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Search className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{t('Buscar CEP')}</span>
                </button>
              </div>
              {cepStatusMsg && (
                <div className="mt-1.5 text-[11px] text-emerald-300">
                  {t(cepStatusMsg.source, cepStatusMsg.values)}
                </div>
              )}
            </div>
          )}

          {/* Coordinates Section (Always visible so CEP lookup coordinates are inspectable & editable) */}
          <div className="rounded-lg border border-[#36CFFF]/16 bg-[#0B1C33]/80 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#94B8D8]">
                {t('Coordenadas GPS (Lat / Lng)')}
              </span>
              <button
                type="button"
                onClick={onStartMapPick}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium transition-colors ${
                  mapPickMode === 'client'
                    ? 'bg-[#1677FF] text-[#F4F7FB]'
                    : 'border border-[#36CFFF]/25 text-[#36CFFF] hover:bg-[#102A43]'
                }`}
              >
                <Crosshair className="h-3 w-3" aria-hidden="true" />
                <span>{mapPickMode === 'client' ? t('Clique no mapa...') : t('Escolher no Mapa')}</span>
              </button>
            </div>

            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <input
                type="text"
                aria-label={t('Latitude do cliente')}
                value={draft.lat}
                onChange={(e) => onChangeDraft({ ...draft, lat: e.target.value })}
                placeholder="-22.412300"
                className="rounded-lg border border-[#36CFFF]/18 bg-[#071426] px-2.5 py-1.5 font-mono text-[11px] text-[#F4F7FB] placeholder-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
              />
              <input
                type="text"
                aria-label={t('Longitude do cliente')}
                value={draft.lng}
                onChange={(e) => onChangeDraft({ ...draft, lng: e.target.value })}
                placeholder="-42.965700"
                className="rounded-lg border border-[#36CFFF]/18 bg-[#071426] px-2.5 py-1.5 font-mono text-[11px] text-[#F4F7FB] placeholder-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
              />
            </div>
          </div>

          {/* Address & City */}
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              aria-label={t('Endereço do cliente')}
              value={draft.address}
              onChange={(e) => onChangeDraft({ ...draft, address: e.target.value })}
              placeholder={t('Endereço / Logradouro')}
              className="rounded-lg border border-[#36CFFF]/15 bg-[#0B1C33] px-2.5 py-1.5 text-xs text-[#F4F7FB] placeholder-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
            />
            <input
              type="text"
              aria-label={t('Cidade e UF do cliente')}
              value={draft.cityState}
              onChange={(e) => onChangeDraft({ ...draft, cityState: e.target.value })}
              placeholder={t('Cidade - UF')}
              className="rounded-lg border border-[#36CFFF]/15 bg-[#0B1C33] px-2.5 py-1.5 text-xs text-[#F4F7FB] placeholder-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-rose-400/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {t(error)}
            </div>
          )}

          <button
            type="button"
            disabled={saving || lookingUpCep}
            onClick={onSaveClient}
            className="argos-btn-glow inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1677FF] px-3 py-2 text-xs font-semibold text-[#F4F7FB] transition-colors hover:bg-[#2382ff] disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{t('Cadastrar Cliente no Mapa')}</span>
          </button>
        </div>
      </div>

      {/* Registered Clients List */}
      <div>
        <div className="mb-2 flex items-center justify-between px-0.5">
          <h3 className="text-xs font-semibold text-[#CFE0F0]">
            {t('Clientes Cadastrados')} ({clients.length})
          </h3>
          <span className="font-mono text-[10px] text-[#7F9EB8]">
            {t('Fixados no mapa')}
          </span>
        </div>

        <div className="space-y-2">
          {clients.map((client) => (
            <div
              key={client.id}
              className="rounded-xl border border-[#36CFFF]/14 bg-[#071426] p-3 hover:border-[#36CFFF]/35"
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onFocusClient(client)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                    <span className="truncate font-display text-xs font-semibold text-[#F4F7FB]">
                      {client.name}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#36CFFF]">
                    {t(CLIENT_CATEGORY_LABELS[client.category])}
                    {client.cep ? ` · CEP ${client.cep}` : ` · ${t('GPS Direto')}`}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-[#94B8D8]">
                    {client.address}
                    {client.cityState ? ` · ${client.cityState}` : ''}
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-[#7F9EB8]">
                    {client.lat.toFixed(5)}, {client.lng.toFixed(5)}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteClient(client.id)}
                  aria-label={t('Remover cliente {name}', { name: client.name })}
                  className="rounded-lg p-1.5 text-[#7F9EB8] hover:bg-rose-500/15 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#36CFFF]/10 pt-2">
                <button
                  type="button"
                  onClick={() => onFocusClient(client)}
                  className="text-[11px] font-medium text-[#94B8D8] hover:text-[#F4F7FB]"
                >
                  {t('Ver no mapa')}
                </button>
                <button
                  type="button"
                  onClick={() => onCreateRouteToClient(client)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#36CFFF]/30 bg-[#102A43] px-2.5 py-1 text-[11px] font-medium text-[#36CFFF] hover:border-[#36CFFF]/70"
                >
                  <RouteIcon className="h-3 w-3" aria-hidden="true" />
                  <span>{t('Criar Rota até aqui')}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
