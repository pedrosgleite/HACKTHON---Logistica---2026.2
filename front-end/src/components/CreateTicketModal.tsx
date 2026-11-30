import { useState, type FormEvent } from 'react';
import { X, Plus } from 'lucide-react';
import {
  CARGO_CATEGORIES,
  DOCK_IDS,
  DOCK_METADATA,
  PRIORITY_LABELS,
  validateTicketPayload,
} from '../utils/ticketsLogic.ts';
import type {
  CargoCategory,
  CreateTicketPayload,
  DockId,
  TicketPriority,
} from '../types/logistics.ts';
import { useLanguage } from '../i18n.tsx';

interface CreateTicketModalProps {
  open: boolean;
  submitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onSubmit: (payload: CreateTicketPayload) => Promise<void>;
}

const QUICK_PRODUCE_PRESETS: {
  label: string;
  productName: string;
  cargoCategory: CargoCategory;
  targetTempC: number;
  weightKg: number;
}[] = [
  {
    label: 'Morango Orgânico',
    productName: 'Morango Orgânico Selecionado',
    cargoCategory: 'organicos',
    targetTempC: 2.0,
    weightKg: 5800,
  },
  {
    label: 'Alface Hidropônica',
    productName: 'Alface Hidropônica Americana',
    cargoCategory: 'folhosas',
    targetTempC: 2.5,
    weightKg: 4200,
  },
  {
    label: 'Tomate Italiano',
    productName: 'Tomate Italiano Classe A',
    cargoCategory: 'legumes',
    targetTempC: 8.0,
    weightKg: 13500,
  },
  {
    label: 'Manga Palmer',
    productName: 'Manga Palmer Exportação',
    cargoCategory: 'frutas',
    targetTempC: 10.0,
    weightKg: 16200,
  },
];

export function CreateTicketModal({
  open,
  submitting,
  serverError,
  onClose,
  onSubmit,
}: CreateTicketModalProps) {
  const { t } = useLanguage();
  const [productName, setProductName] = useState('');
  const [cargoCategory, setCargoCategory] = useState<CargoCategory>('folhosas');
  const [origin, setOrigin] = useState('Hub Argos Holambra (SP)');
  const [destination, setDestination] = useState('');
  const [driverName, setDriverName] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [dockId, setDockId] = useState<DockId>('DOCA-01');
  const [weightKg, setWeightKg] = useState('6500');
  const [targetTempC, setTargetTempC] = useState('2.5');
  const [priority, setPriority] = useState<TicketPriority>('alta');
  const [departureTime, setDepartureTime] = useState('14:00');
  const [estimatedArrival, setEstimatedArrival] = useState('18:30');
  const [notes, setNotes] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  if (!open) return null;

  const applyPreset = (preset: (typeof QUICK_PRODUCE_PRESETS)[number]) => {
    setProductName(preset.productName);
    setCargoCategory(preset.cargoCategory);
    setTargetTempC(String(preset.targetTempC));
    setWeightKg(String(preset.weightKg));
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.productName;
      delete next.targetTempC;
      delete next.weightKg;
      return next;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const payload: CreateTicketPayload = {
      productName,
      cargoCategory,
      origin,
      destination,
      driverName,
      vehiclePlate,
      dockId,
      weightKg: Number(weightKg),
      targetTempC: Number(targetTempC),
      priority,
      departureTime,
      estimatedArrival,
      notes,
    };

    const result = validateTicketPayload(payload);
    if (!result.valid) {
      setFieldErrors(result.errors);
      return;
    }

    setFieldErrors({});
    await onSubmit(payload);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#030A14]/82 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-ticket-title"
    >
      <div className="argos-scrollbar max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#36CFFF]/25 bg-[#102A43] p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-[#36CFFF]/15 pb-4">
          <div>
            <h2
              id="create-ticket-title"
              className="font-display text-lg font-semibold text-[#F4F7FB]"
            >
              {t('Emitir Novo Ticket de Viagem')}
            </h2>
            <p className="mt-1 text-xs text-[#94B8D8]">
              {t('O ticket será registrado na API Argos e sincronizado com a doca no modelo 3D.')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Fechar janela de novo ticket')}
            className="rounded-lg border border-[#36CFFF]/20 bg-[#071426] p-2 text-[#94B8D8] hover:text-[#F4F7FB]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Quick Produce Presets */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#94B8D8]">{t('Atalhos de carga:')}</span>
          {QUICK_PRODUCE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyPreset(preset)}
              className="whitespace-nowrap rounded-lg border border-[#36CFFF]/20 bg-[#071426] px-2.5 py-1 text-xs text-[#CFE0F0] transition-colors hover:border-[#36CFFF]/50 hover:text-[#36CFFF]"
            >
              {t(preset.label)}
            </button>
          ))}
        </div>

        {serverError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-amber-400/35 bg-[#071426] px-4 py-3 text-xs text-amber-300"
          >
            {t(serverError)}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tkt-product" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                {t('Produto Hortigranjeiro')} *
              </label>
              <input
                id="tkt-product"
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder={t('Ex.: Morango Orgânico Premium')}
                className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2.5 text-sm text-[#F4F7FB] placeholder:text-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
              />
              {fieldErrors.productName && (
                <p className="mt-1 text-xs text-amber-300">{t(fieldErrors.productName)}</p>
              )}
            </div>

            <div>
              <label htmlFor="tkt-category" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                {t('Categoria da Carga')} *
              </label>
              <select
                id="tkt-category"
                value={cargoCategory}
                onChange={(e) => {
                  const cat = e.target.value as CargoCategory;
                  setCargoCategory(cat);
                  const found = CARGO_CATEGORIES.find((c) => c.value === cat);
                  if (found) setTargetTempC(String(found.defaultTempC));
                }}
                className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2.5 text-sm text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
              >
                {CARGO_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {t(c.label)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tkt-origin" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                {t('Origem')} *
              </label>
              <input
                id="tkt-origin"
                type="text"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                placeholder={t('Ex.: Hub Argos Holambra (SP)')}
                className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2.5 text-sm text-[#F4F7FB] placeholder:text-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
              />
              {fieldErrors.origin && (
                <p className="mt-1 text-xs text-amber-300">{t(fieldErrors.origin)}</p>
              )}
            </div>

            <div>
              <label htmlFor="tkt-destination" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                {t('Destino')} *
              </label>
              <input
                id="tkt-destination"
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder={t('Ex.: CEAGESP São Paulo (SP)')}
                className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2.5 text-sm text-[#F4F7FB] placeholder:text-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
              />
              {fieldErrors.destination && (
                <p className="mt-1 text-xs text-amber-300">{t(fieldErrors.destination)}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="tkt-driver" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                {t('Motorista')} *
              </label>
              <input
                id="tkt-driver"
                type="text"
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                placeholder={t('Ex.: João Vitor Mendes')}
                className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2.5 text-sm text-[#F4F7FB] placeholder:text-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
              />
              {fieldErrors.driverName && (
                <p className="mt-1 text-xs text-amber-300">{t(fieldErrors.driverName)}</p>
              )}
            </div>

            <div>
              <label htmlFor="tkt-plate" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                {t('Placa do Veículo')} *
              </label>
              <input
                id="tkt-plate"
                type="text"
                value={vehiclePlate}
                onChange={(e) => setVehiclePlate(e.target.value.toUpperCase())}
                placeholder="ARG4E28"
                className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2.5 font-mono text-sm uppercase text-[#F4F7FB] placeholder:text-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
              />
              {fieldErrors.vehiclePlate && (
                <p className="mt-1 text-xs text-amber-300">{t(fieldErrors.vehiclePlate)}</p>
              )}
            </div>

            <div>
              <label htmlFor="tkt-dock" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                {t('Doca de Embarque')} *
              </label>
              <select
                id="tkt-dock"
                value={dockId}
                onChange={(e) => setDockId(e.target.value as DockId)}
                className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2.5 font-mono text-sm text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
              >
                {DOCK_IDS.map((d) => (
                  <option key={d} value={d}>
                    {d} · {t(DOCK_METADATA[d].operationLabel)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label htmlFor="tkt-weight" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                {t('Peso (kg)')} *
              </label>
              <input
                id="tkt-weight"
                type="number"
                min={100}
                max={45000}
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2.5 font-mono text-sm tabular-nums text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
              />
              {fieldErrors.weightKg && (
                <p className="mt-1 text-xs text-amber-300">{t(fieldErrors.weightKg)}</p>
              )}
            </div>

            <div>
              <label htmlFor="tkt-temp" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                {t('Temp. Alvo (°C)')} *
              </label>
              <input
                id="tkt-temp"
                type="number"
                step="0.5"
                min={-25}
                max={25}
                value={targetTempC}
                onChange={(e) => setTargetTempC(e.target.value)}
                className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2.5 font-mono text-sm tabular-nums text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
              />
              {fieldErrors.targetTempC && (
                <p className="mt-1 text-xs text-amber-300">{t(fieldErrors.targetTempC)}</p>
              )}
            </div>

            <div>
              <label htmlFor="tkt-dep" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                {t('Saída')} *
              </label>
              <input
                id="tkt-dep"
                type="time"
                value={departureTime}
                onChange={(e) => setDepartureTime(e.target.value)}
                className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3 py-2.5 font-mono text-sm tabular-nums text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="tkt-eta" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                {t('Previsão Chegada')} *
              </label>
              <input
                id="tkt-eta"
                type="time"
                value={estimatedArrival}
                onChange={(e) => setEstimatedArrival(e.target.value)}
                className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3 py-2.5 font-mono text-sm tabular-nums text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="tkt-priority" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                {t('Prioridade')}
              </label>
              <select
                id="tkt-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2.5 text-sm text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
              >
                {(['normal', 'alta', 'urgente'] as TicketPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {t(PRIORITY_LABELS[p])}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="tkt-notes" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                {t('Observações Operacionais')}
              </label>
              <input
                id="tkt-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('Lacre térmico, exigência de pré-resfriamento, janela de descarga...')}
                className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2.5 text-sm text-[#F4F7FB] placeholder:text-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[#36CFFF]/15 pt-5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-4 py-2.5 text-xs font-medium text-[#CFE0F0] hover:text-[#F4F7FB]"
            >
              {t('Cancelar')}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="argos-btn-glow inline-flex items-center gap-2 rounded-xl bg-[#1677FF] px-5 py-2.5 text-xs font-semibold text-[#F4F7FB] transition-all hover:bg-[#2382ff] disabled:opacity-60"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? t('Salvando na API...') : t('Criar Ticket de Viagem')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
