import { ArrowRight, Crosshair, X } from 'lucide-react';
import {
  evaluateColdChainRisk,
  NEXT_PRIMARY_STATUS,
  TICKET_STATUS_META,
} from '../utils/ticketsLogic.ts';
import type { DockId, TicketStatus, TripTicket } from '../types/logistics.ts';
import { useLanguage } from '../i18n.tsx';

interface TicketsDrawerProps {
  open: boolean;
  tickets: TripTicket[];
  selectedTicketId: string | null;
  busyTicketId: string | null;
  onClose: () => void;
  onSelectTicket: (ticket: TripTicket) => void;
  onAdvanceStatus: (ticket: TripTicket, nextStatus: TicketStatus) => Promise<void>;
  onFocusDock: (dockId: DockId) => void;
}

export function TicketsDrawer({
  open,
  tickets,
  selectedTicketId,
  busyTicketId,
  onClose,
  onSelectTicket,
  onAdvanceStatus,
  onFocusDock,
}: TicketsDrawerProps) {
  const { t } = useLanguage();
  if (!open) return null;

  return (
    <aside
      aria-label={t('Painel rápido de tickets de viagem')}
      className="fixed bottom-4 right-4 top-[68px] z-30 flex w-[352px] max-w-[calc(100vw-2rem)] flex-col rounded-2xl border border-[#36CFFF]/22 bg-[#071426]/95 shadow-2xl"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#36CFFF]/15 px-4 py-3.5">
        <div>
          <h2 className="font-display text-sm font-semibold text-[#F4F7FB]">
            {t('Tickets de Viagem')} ({tickets.length})
          </h2>
          <p className="text-[11px] text-[#94B8D8]">
            {t('Clique em um ticket para focar a doca no 3D')}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Fechar painel de tickets')}
            className="rounded-lg border border-[#36CFFF]/20 bg-[#102A43] p-1.5 text-[#94B8D8] hover:text-[#F4F7FB]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="argos-scrollbar flex-1 divide-y divide-[#36CFFF]/10 overflow-y-auto px-3 py-2">
        {tickets.map((ticket) => {
          const isSelected = ticket.id === selectedTicketId;
          const nextStatus = NEXT_PRIMARY_STATUS[ticket.status];
          const thermal = evaluateColdChainRisk(ticket.currentTempC, ticket.targetTempC);
          const isBusy = busyTicketId === ticket.id;

          return (
            <div
              key={ticket.id}
              className={`rounded-xl px-3 py-3 transition-colors ${
                isSelected ? 'bg-[#102A43]' : 'hover:bg-[#0C1E35]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSelectTicket(ticket);
                    onFocusDock(ticket.dockId);
                  }}
                  className="text-left"
                >
                  <div className="text-xs font-semibold text-[#F4F7FB]">
                    {ticket.productName}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#94B8D8]">
                    <span className="font-mono text-[#36CFFF]">{ticket.code}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{ticket.dockId}</span>
                  </div>
                </button>
                <span
                  className={`shrink-0 text-[11px] font-medium ${TICKET_STATUS_META[ticket.status].colorClass}`}
                >
                  {TICKET_STATUS_META[ticket.status].label}
                </span>
              </div>

              <div className="mt-2 flex items-center justify-between text-[11px] text-[#B7CCE0]">
                <span className="truncate">{ticket.destination}</span>
                <span
                  className={`ml-2 shrink-0 font-mono tabular-nums ${
                    thermal === 'critico'
                      ? 'text-rose-400'
                      : thermal === 'alerta'
                        ? 'text-amber-300'
                        : 'text-[#36CFFF]'
                  }`}
                >
                  {ticket.currentTempC.toFixed(1)}°C
                </span>
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSelectTicket(ticket);
                    onFocusDock(ticket.dockId);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#36CFFF] hover:underline"
                >
                  <Crosshair className="h-3 w-3" aria-hidden="true" />
                  <span>{t('Focar')} {ticket.dockId}</span>
                </button>

                {nextStatus && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onAdvanceStatus(ticket, nextStatus)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#36CFFF]/25 bg-[#071426] px-2 py-1 text-[11px] font-medium text-[#F4F7FB] hover:border-[#36CFFF]/60 disabled:opacity-50"
                  >
                    <span>{t('Avançar')}</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
