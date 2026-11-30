import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Truck } from 'lucide-react';
import { ApiError, argosApi } from '../services/api.ts';
import type { TransportPanelNote } from '../types/logistics.ts';
import { PORTARIA_LPR_CONTACTS } from '../utils/gatehouseLogic.ts';
import { normalizeBrazilianPlate } from '../utils/ticketsLogic.ts';
import { useLanguage } from '../i18n.tsx';

interface TransportNotePlateAssignmentProps {
  authToken: string;
  onAssigned: () => void;
}

export function TransportNotePlateAssignment({
  authToken,
  onAssigned,
}: TransportNotePlateAssignmentProps) {
  const { t } = useLanguage();
  const [notes, setNotes] = useState<TransportPanelNote[]>([]);
  const [selectedPlates, setSelectedPlates] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyNoteId, setBusyNoteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const availableVehicles = PORTARIA_LPR_CONTACTS;

  const loadNotes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await argosApi.getTransportNotes(authToken);
      setNotes(result.notes);
      setSelectedPlates((current) => {
        const next = { ...current };
        for (const note of result.notes) {
          const currentSelection = availableVehicles.find(
            (entry) =>
              normalizeBrazilianPlate(entry.plate) ===
              normalizeBrazilianPlate(next[note.id] ?? ''),
          );
          if (currentSelection) continue;

          const xmlPlateMatch = availableVehicles.find(
            (entry) =>
              normalizeBrazilianPlate(entry.plate) ===
              normalizeBrazilianPlate(note.placaVeiculo ?? ''),
          );
          if (xmlPlateMatch) next[note.id] = xmlPlateMatch.plate;
          else delete next[note.id];
        }
        return next;
      });
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : t('Falha ao carregar as notas pendentes da Triagem.'),
      );
    } finally {
      setLoading(false);
    }
  }, [authToken, availableVehicles, t]);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  const assignPlate = async (note: TransportPanelNote) => {
    const vehiclePlate = selectedPlates[note.id];
    if (!vehiclePlate) return;

    setBusyNoteId(note.id);
    setError(null);
    setNotice(null);
    try {
      await argosApi.assignTransportNotePlate(authToken, note.id, vehiclePlate);
      setNotice(t('Placa {plate} associada à NF {note}.', {
        plate: vehiclePlate,
        note: note.numeroNota,
      }));
      await onAssigned();
      await loadNotes();
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : t('Falha ao associar a placa à nota.'),
      );
    } finally {
      setBusyNoteId(null);
    }
  };

  return (
    <details className="rounded-2xl border border-[#36CFFF]/15 bg-[#0B1D31]">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-5 py-4">
        <span className="flex items-center gap-2 font-semibold text-[#F4F7FB]">
          <Truck className="h-4 w-4 text-[#36CFFF]" aria-hidden="true" />
          {t('Associar placas da Portaria às notas')}
        </span>
        <span className="text-xs text-[#94B8D8]">
          {loading ? t('Carregando...') : `${notes.length} ${t('nota(s) pendente(s)')}`}
        </span>
      </summary>

      <div className="space-y-3 border-t border-[#36CFFF]/10 px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-3xl text-xs leading-relaxed text-[#94B8D8]">
            {t('Selecione um veículo cadastrado na Portaria para cada nota. A placa fica registrada como dado da Triagem; o XML fiscal original não é alterado.')}
          </p>
          <button
            type="button"
            onClick={() => void loadNotes()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-[#36CFFF]/20 px-3 py-2 text-xs text-[#CFE0F0] hover:border-[#36CFFF]/45 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {t('Atualizar notas')}
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-rose-400/25 bg-rose-950/20 px-3 py-2 text-xs text-rose-200"
          >
            {t(error)}
          </div>
        )}
        {notice && (
          <div
            role="status"
            className="rounded-lg border border-emerald-400/25 bg-emerald-950/20 px-3 py-2 text-xs text-emerald-200"
          >
            {t(notice)}
          </div>
        )}

        {!loading && notes.length === 0 && !error && (
          <p className="rounded-lg bg-[#102A43] px-3 py-4 text-center text-xs text-[#94B8D8]">
            {t('Não há notas pendentes sem vínculo com tickets.')}
          </p>
        )}

        {notes.length > 0 && (
          <div className="max-h-[28rem] space-y-2 overflow-y-auto pr-1">
            {notes.map((note) => {
              const productNames = note.itens
                .map((item) => item.descricao.trim())
                .filter(Boolean)
                .slice(0, 3)
                .join(', ');

              return (
                <div
                  key={note.id}
                  className="grid gap-3 rounded-xl border border-[#36CFFF]/10 bg-[#071426]/70 p-3 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,0.8fr)_auto] lg:items-center"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#F4F7FB]">
                      NF {note.numeroNota} · {note.clienteOuDestino}
                    </p>
                    <p className="mt-1 truncate text-xs text-[#94B8D8]">
                      {productNames || t('Aguardando extração dos produtos')}
                    </p>
                    <p className="mt-1 text-[11px] text-[#7695B3]">
                      {note.placaVeiculo
                        ? t('Placa atual na Triagem: {plate}', { plate: note.placaVeiculo })
                        : t('A nota ainda não possui placa')}
                    </p>
                  </div>

                  <label className="block">
                    <span className="sr-only">{t('Veículo da Portaria para NF {note}', { note: note.numeroNota })}</span>
                    <select
                      value={selectedPlates[note.id] ?? ''}
                      onChange={(event) =>
                        setSelectedPlates((current) => ({
                          ...current,
                          [note.id]: event.target.value,
                        }))
                      }
                      disabled={busyNoteId === note.id}
                      className="w-full rounded-lg border border-[#36CFFF]/20 bg-[#102A43] px-3 py-2 text-xs text-[#F4F7FB] outline-none focus:border-[#36CFFF]/60 disabled:opacity-50"
                    >
                      <option value="">{t('Selecione placa da Portaria')}</option>
                      {availableVehicles.map((entry) => (
                        <option key={entry.plate} value={entry.plate}>
                          {entry.plate} · {entry.driverName}
                        </option>
                      ))}
                    </select>
                  </label>

                  <button
                    type="button"
                    onClick={() => void assignPlate(note)}
                    disabled={
                      !selectedPlates[note.id] ||
                      busyNoteId === note.id
                    }
                    className="rounded-lg bg-[#36CFFF] px-3 py-2 text-xs font-semibold text-[#071426] transition-colors hover:bg-[#7AE2FF] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {busyNoteId === note.id ? t('Salvando...') : t('Associar placa')}
                  </button>
                </div>
              );
            })}
          </div>
        )}

      </div>
    </details>
  );
}
