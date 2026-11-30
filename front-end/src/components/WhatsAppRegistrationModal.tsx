import { useEffect, useState, type FormEvent } from 'react';
import { CheckCheck, MessageCircle, Send, X } from 'lucide-react';
import { CARGO_CATEGORIES, PRIORITY_LABELS } from '../utils/ticketsLogic.ts';
import { validateWhatsAppRegistration } from '../utils/gatehouseLogic.ts';
import type {
  CargoCategory,
  GateEntry,
  TicketPriority,
  TransportPanelNote,
  WhatsAppCompletePayload,
} from '../types/logistics.ts';
import { useLanguage } from '../i18n.tsx';

interface WhatsAppRegistrationModalProps {
  entry: GateEntry | null;
  triageNotes: TransportPanelNote[];
  triageNotesLoading: boolean;
  triageNotesError: string | null;
  submitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onSubmit: (entryId: string, payload: WhatsAppCompletePayload) => Promise<void>;
}

export function WhatsAppRegistrationModal({
  entry,
  triageNotes,
  triageNotesLoading,
  triageNotesError,
  submitting,
  serverError,
  onClose,
  onSubmit,
}: WhatsAppRegistrationModalProps) {
  const { t, language } = useLanguage();
  const [driverName, setDriverName] = useState('');
  const [driverDocument, setDriverDocument] = useState('');
  const [productName, setProductName] = useState('');
  const [cargoCategory, setCargoCategory] = useState<CargoCategory>('folhosas');
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('Hub Argos Holambra (SP)');
  const [estimatedWeightKg, setEstimatedWeightKg] = useState('6400');
  const [targetTempC, setTargetTempC] = useState('2.5');
  const [priority, setPriority] = useState<TicketPriority>('alta');
  const [triageNoteId, setTriageNoteId] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!entry) return;
    setDriverName(entry.driverName);
    setDriverDocument(entry.driverDocument || 'CNH 05819283741');
    setProductName(entry.productName || '');
    setCargoCategory(entry.cargoCategory || 'folhosas');
    setOrigin(entry.origin || '');
    setDestination(entry.destination || 'Hub Argos Holambra (SP)');
    setEstimatedWeightKg(String(entry.estimatedWeightKg || 6400));
    setTargetTempC(String(entry.targetTempC || 2.5));
    setPriority(entry.priority || 'alta');
    setTriageNoteId('');
    setFieldErrors({});
  }, [entry]);

  if (!entry) return null;

  const selectTriageNote = (note: TransportPanelNote) => {
    setTriageNoteId(note.id);
    const products = note.itens
      .map((item) => item?.descricao?.trim() ?? '')
      .filter(Boolean)
      .join(' + ')
      .slice(0, 80);
    if (products) setProductName(products);

    const weight = Number(note.pesoBrutoKg);
    if (Number.isFinite(weight) && weight > 0) {
      setEstimatedWeightKg(String(Math.round(weight)));
    }

    const destination = [note.clienteOuDestino.trim(), note.ufDestino.trim()]
      .filter(Boolean)
      .join(' - ');
    if (destination) setDestination(destination);
    setFieldErrors({});
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const payload: WhatsAppCompletePayload = {
      triageNoteId,
      driverName,
      driverDocument,
      productName,
      cargoCategory,
      origin,
      destination,
      estimatedWeightKg: Number(estimatedWeightKg),
      targetTempC: Number(targetTempC),
      priority,
    };

    const result = validateWhatsAppRegistration(payload);
    if (!result.valid) {
      setFieldErrors(result.errors);
      return;
    }

    setFieldErrors({});
    await onSubmit(entry.id, payload);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#030A14]/82 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-modal-title"
    >
      <div className="argos-scrollbar max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#36CFFF]/25 bg-[#102A43] p-6">
        <div className="flex items-start justify-between gap-4 border-b border-[#36CFFF]/15 pb-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/35 bg-[#071426] text-emerald-400">
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="wa-modal-title"
                className="font-display text-lg font-semibold text-[#F4F7FB]"
              >
                {t('Auto-Cadastro do Condutor via WhatsApp')}
              </h2>
              <p className="mt-0.5 text-xs text-[#94B8D8]">
                <span className="font-mono text-[#36CFFF]">{entry.vehiclePlate}</span> ·{' '}
                <span>{entry.driverPhone}</span> · {t('Protocolo')}{' '}
                <span className="font-mono">{entry.protocol}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Fechar janela de cadastro WhatsApp')}
            className="rounded-lg border border-[#36CFFF]/20 bg-[#071426] p-2 text-[#94B8D8] hover:text-[#F4F7FB]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* WhatsApp Message Preview Thread */}
        <div className="mt-4 rounded-xl border border-emerald-500/20 bg-[#071426] p-4">
          <div className="mb-2.5 flex items-center justify-between text-[11px] text-[#94B8D8]">
            <span>{t('Canal Oficial WhatsApp · Portaria ARGOS')}</span>
            <span className="font-mono text-emerald-400">{entry.driverPhone}</span>
          </div>
          <div className="space-y-2">
            {entry.whatsappLogs.map((msg) => (
              <div
                key={msg.id}
                className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  msg.direction === 'enviada'
                    ? 'bg-[#102A43] text-[#E2ECF5]'
                    : 'ml-auto bg-emerald-950/80 text-emerald-100'
                }`}
              >
                <p>{msg.text}</p>
                <div className="mt-1 flex items-center justify-end gap-1 font-mono text-[10px] text-[#8AA7C2]">
                  <span>
                    {new Date(msg.timestamp).toLocaleTimeString(language, {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  <CheckCheck className="h-3 w-3 text-[#36CFFF]" aria-hidden="true" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 space-y-2">
          <span className="text-xs text-[#94B8D8]">
            {t('Selecione uma nota ativa da Triagem para associar a este condutor:')}
          </span>
          <p className="text-[11px] text-[#7898B4]">
            {t('Notas já associadas à placa aparecem primeiro. Você também pode associar a mesma nota a outros condutores.')}
          </p>
          {triageNotesLoading ? (
            <p className="text-xs text-[#94B8D8]">{t('Carregando notas da Triagem...')}</p>
          ) : triageNotesError ? (
            <p role="alert" className="text-xs text-amber-300">
              {t(triageNotesError)}
            </p>
          ) : triageNotes.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {triageNotes.map((note) => {
                const product = note.itens
                  .map((item) => item?.descricao?.trim() ?? '')
                  .find(Boolean);
                const selected = triageNoteId === note.id;
                const notePlate = note.placaVeiculo
                  ? t('Placa: {plate}', { plate: note.placaVeiculo })
                  : t('Sem placa associada');
                return (
                  <button
                    key={note.id}
                    type="button"
                    aria-pressed={selected}
                    title={`${note.clienteOuDestino} · ${note.pesoBrutoKg} kg · ${notePlate}`}
                    onClick={() => selectTriageNote(note)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs ${
                      selected
                        ? 'border-[#36CFFF] bg-[#1677FF]/25 text-[#F4F7FB]'
                        : 'border-[#36CFFF]/20 bg-[#071426] text-[#CFE0F0] hover:border-[#36CFFF]/55 hover:text-[#36CFFF]'
                    }`}
                  >
                    NF {note.numeroNota} (Série {note.serie}) ·{' '}
                    {product || note.clienteOuDestino} · {notePlate}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-amber-300">
              {t('Nenhuma nota ativa da Triagem está disponível para associar a este condutor.')}
            </p>
          )}
          {fieldErrors.triageNoteId && (
            <p className="text-xs text-amber-300">{t(fieldErrors.triageNoteId)}</p>
          )}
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
              <label htmlFor="wa-driver" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                {t('Nome do Condutor')} *
              </label>
              <input
                id="wa-driver"
                type="text"
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2 text-sm text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
              />
              {fieldErrors.driverName && (
                <p className="mt-1 text-xs text-amber-300">{t(fieldErrors.driverName)}</p>
              )}
            </div>

            <div>
              <label htmlFor="wa-doc" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                {t('CNH / Documento')} *
              </label>
              <input
                id="wa-doc"
                type="text"
                value={driverDocument}
                onChange={(e) => setDriverDocument(e.target.value)}
                placeholder={t('CNH 05819283741')}
                className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2 font-mono text-sm text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
              />
              {fieldErrors.driverDocument && (
                <p className="mt-1 text-xs text-amber-300">{t(fieldErrors.driverDocument)}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="wa-product" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                {t('Produto Hortigranjeiro')} *
              </label>
              <input
                id="wa-product"
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder={t('Ex.: Morango Orgânico de Atibaia')}
                className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2 text-sm text-[#F4F7FB] placeholder:text-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
              />
              {fieldErrors.productName && (
                <p className="mt-1 text-xs text-amber-300">{t(fieldErrors.productName)}</p>
              )}
            </div>

            <div>
              <label htmlFor="wa-cat" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                {t('Categoria')} *
              </label>
              <select
                id="wa-cat"
                value={cargoCategory}
                onChange={(e) => {
                  const next = e.target.value as CargoCategory;
                  setCargoCategory(next);
                  const found = CARGO_CATEGORIES.find((c) => c.value === next);
                  if (found) setTargetTempC(String(found.defaultTempC));
                }}
                className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2 text-sm text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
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
              <label htmlFor="wa-origin" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                {t('Origem da Carga')} *
              </label>
              <input
                id="wa-origin"
                type="text"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                placeholder={t('Ex.: Atibaia (SP)')}
                className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2 text-sm text-[#F4F7FB] placeholder:text-[#5F7E9B] focus:border-[#36CFFF] focus:outline-none"
              />
              {fieldErrors.origin && (
                <p className="mt-1 text-xs text-amber-300">{t(fieldErrors.origin)}</p>
              )}
            </div>

            <div>
              <label htmlFor="wa-dest" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                {t('Destino / Operação')} *
              </label>
              <input
                id="wa-dest"
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2 text-sm text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
              />
              {fieldErrors.destination && (
                <p className="mt-1 text-xs text-amber-300">{t(fieldErrors.destination)}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="wa-weight" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                {t('Peso Estimado (kg)')} *
              </label>
              <input
                id="wa-weight"
                type="number"
                min={100}
                max={45000}
                value={estimatedWeightKg}
                onChange={(e) => setEstimatedWeightKg(e.target.value)}
                className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2 font-mono text-sm tabular-nums text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
              />
              {fieldErrors.estimatedWeightKg && (
                <p className="mt-1 text-xs text-amber-300">{t(fieldErrors.estimatedWeightKg)}</p>
              )}
            </div>

            <div>
              <label htmlFor="wa-temp" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                {t('Temperatura do Baú (°C)')} *
              </label>
              <input
                id="wa-temp"
                type="number"
                step="0.5"
                min={-25}
                max={25}
                value={targetTempC}
                onChange={(e) => setTargetTempC(e.target.value)}
                className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2 font-mono text-sm tabular-nums text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
              />
              {fieldErrors.targetTempC && (
                <p className="mt-1 text-xs text-amber-300">{t(fieldErrors.targetTempC)}</p>
              )}
            </div>

            <div>
              <label htmlFor="wa-priority" className="mb-1 block text-xs font-medium text-[#CFE0F0]">
                {t('Prioridade Perecível')} *
              </label>
              <select
                id="wa-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className="w-full rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-3.5 py-2 text-sm text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
              >
                {(['normal', 'alta', 'urgente'] as TicketPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {t(PRIORITY_LABELS[p])}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[#36CFFF]/15 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#36CFFF]/20 bg-[#071426] px-4 py-2 text-xs font-medium text-[#CFE0F0] hover:text-[#F4F7FB]"
            >
              {t('Cancelar')}
            </button>
            <button
              type="submit"
              disabled={submitting || triageNotesLoading || triageNotes.length === 0}
              className="argos-btn-glow inline-flex items-center gap-2 rounded-xl bg-[#1677FF] px-5 py-2.5 text-xs font-semibold text-[#F4F7FB] transition-all hover:bg-[#2382ff] disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {submitting ? t('Confirmando...') : t('Concluir Cadastro e Entrar na Fila')}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
