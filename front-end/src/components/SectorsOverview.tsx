import { Eye } from 'lucide-react';
import {
  ARCHITECTURAL_SECTORS,
  DOCK_IDS,
  DOCK_METADATA,
  TICKET_STATUS_META,
} from '../utils/ticketsLogic.ts';
import type { CameraPresetId, DockId, TripTicket } from '../types/logistics.ts';
import { useLanguage } from '../i18n.tsx';

interface SectorsOverviewProps {
  tickets: TripTicket[];
  onInspectSectorIn3D: (presetId: CameraPresetId, dockId?: DockId) => void;
}

export function SectorsOverview({
  tickets,
  onInspectSectorIn3D,
}: SectorsOverviewProps) {
  const { t, language } = useLanguage();
  const sectors = ARCHITECTURAL_SECTORS.filter((s) => s.presetId !== 'overview');

  return (
    <div className="h-full overflow-y-auto bg-[#071426] px-6 py-6 lg:px-10">
      <div className="mx-auto max-w-[1380px] space-y-8">
        <div className="border-b border-[#36CFFF]/15 pb-5">
          <p className="text-xs font-medium text-[#36CFFF]">
            {t('Modelo 3D do Centro Logístico ARGOS')}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#F4F7FB]">
            {t('Setores Arquitetônicos & Docas Refrigeradas')}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#94B8D8]">
            {t('Selecione qualquer edificação ou doca operacional para posicionar a câmera do modelo Three.js diretamente sobre a estrutura.')}
          </p>
        </div>

        {/* Architectural Buildings Grid */}
        <section aria-label={t('Setores arquitetônicos do complexo')}>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {sectors.map((sector) => (
              <article
                key={sector.id}
                className="flex flex-col justify-between rounded-2xl border border-[#36CFFF]/18 bg-[#102A43] p-5"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-[#94B8D8]">
                    <span className="font-mono text-[#36CFFF]">{sector.code}</span>
                    <span className="font-mono tabular-nums">
                      {sector.areaSqm.toLocaleString(language)} m² · {sector.elevationM} m
                    </span>
                  </div>
                  <h2 className="mt-2 font-display text-base font-semibold text-[#F4F7FB]">
                    {t(sector.name)}
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-[#B7CCE0]">
                    {t(sector.description)}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#36CFFF]/12 pt-4">
                  <div className="text-xs text-[#94B8D8]">
                    {t('Faixa térmica:')}{' '}
                    <span className="font-mono text-[#F4F7FB]">{sector.thermalRange}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectSectorIn3D(sector.presetId)}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1677FF] px-3 py-1.5 text-xs font-medium text-[#F4F7FB] hover:bg-[#2382ff]"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('Inspecionar 3D')}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Cold Storage Dock Matrix */}
        <section aria-label={t('Mapa de ocupação das 10 docas refrigeradas')}>
          <h2 className="font-display text-lg font-semibold text-[#F4F7FB]">
            {t('Ocupação das 10 Docas Refrigeradas — 7 Coleta (Galpão) · 3 Entrega (Fábrica)')}
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {DOCK_IDS.map((dockId) => {
              const assigned = tickets.find(
                (t) => t.dockId === dockId && t.status !== 'entregue',
              );
              const meta = DOCK_METADATA[dockId];
              const isColeta = meta.operation === 'coleta';
              const targetPreset = isColeta ? 'cold_docks' : 'sorting';

              return (
                <div
                  key={dockId}
                  className="flex items-center justify-between gap-4 rounded-xl border border-[#36CFFF]/15 bg-[#0B1C33] px-4 py-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#F4F7FB]">{dockId}</span>
                      <span
                        className={`font-medium ${
                          isColeta ? 'text-[#36CFFF]' : 'text-emerald-400'
                        }`}
                      >
                        {t(meta.operationLabel)}
                      </span>
                      <span aria-hidden="true" className="text-[#5F7E9B]">
                        ·
                      </span>
                      <span
                        className={
                          assigned
                            ? TICKET_STATUS_META[assigned.status].colorClass
                            : 'text-[#8AA7C2]'
                        }
                      >
                        {assigned ? t(TICKET_STATUS_META[assigned.status].label) : t('Disponível')}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-xs text-[#F4F7FB]">
                      {assigned
                        ? `${assigned.productName} (${assigned.vehiclePlate})`
                        : `${t(meta.sectorLabel)} · ${meta.tempRange}`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectSectorIn3D(targetPreset, dockId)}
                    aria-label={t('Focar {dock} no visualizador 3D', { dock: dockId })}
                    className="shrink-0 rounded-lg border border-[#36CFFF]/25 bg-[#071426] px-2.5 py-1.5 text-xs font-medium text-[#36CFFF] hover:border-[#36CFFF]/60"
                  >
                    {t('Focar')}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
