import type {
  GateEntry,
  TransportNoteTicketLink,
  TransportPanelNote,
  TripTicket,
} from '../types/logistics.ts';

export interface TransportNoteAllocation {
  ticketId: string | null;
  gateEntryId: string;
  notes: TransportPanelNote[];
}

export function enrichTicketWithTransportNotes(
  ticket: TripTicket,
  notes: TransportPanelNote[],
  updatedAt: string,
): TripTicket {
  const descriptions = [
    ...new Set(
      notes.flatMap((note) =>
        (Array.isArray(note.itens) ? note.itens : [])
          .map((item) => item?.descricao?.trim() ?? '')
          .filter(Boolean),
      ),
    ),
  ];
  const totalGrossWeight = notes.reduce((sum, note) => {
    const weight = Number(note.pesoBrutoKg);
    return sum + (Number.isFinite(weight) && weight > 0 ? weight : 0);
  }, 0);
  const destinations = [
    ...new Set(
      notes
        .map((note) =>
          [note.clienteOuDestino.trim(), note.ufDestino.trim()]
            .filter(Boolean)
            .join(' - '),
        )
        .filter(Boolean),
    ),
  ];
  const noteNumbers = [
    ...new Set([
      ...(ticket.transportNoteNumbers ?? []),
      ...notes.map((note) => note.numeroNota),
    ]),
  ];

  return {
    ...ticket,
    productName: descriptions.join(' + ').slice(0, 240) || ticket.productName,
    destination: destinations.join(' + ').slice(0, 180) || ticket.destination,
    weightKg: totalGrossWeight > 0 ? Math.round(totalGrossWeight) : ticket.weightKg,
    transportNoteNumbers: noteNumbers,
    updatedAt,
  };
}

function normalizePlate(value: string | null | undefined): string {
  return (value ?? '').replace(/[^a-z0-9]/gi, '').toUpperCase();
}

export function getActiveTransportNotes(
  notes: TransportPanelNote[],
): TransportPanelNote[] {
  return notes
    .filter(
      (note) =>
        Number.isInteger(note.numeroNota) &&
        note.numeroNota > 0 &&
        note.statusNota !== 'CANCELADA' &&
        note.statusNota !== 'CONCLUIDA',
    )
    .sort((a, b) => a.numeroNota - b.numeroNota || a.serie - b.serie);
}

export function findActiveTransportNotesForPlate(
  notes: TransportPanelNote[],
  vehiclePlate: string,
): TransportPanelNote[] {
  const plate = normalizePlate(vehiclePlate);
  if (!plate) return [];

  return getActiveTransportNotes(notes).filter(
    (note) => normalizePlate(note.placaVeiculo) === plate,
  );
}

export function formatTransportNoteReferences(
  notes: TransportPanelNote[],
): string {
  return notes
    .map((note) => `NF ${note.numeroNota} (série ${note.serie})`)
    .join(', ');
}

export function planTransportNoteAllocations(
  notes: TransportPanelNote[],
  gateEntries: GateEntry[],
  tickets: TripTicket[],
  existingLinks: TransportNoteTicketLink[],
): TransportNoteAllocation[] {
  const ticketIds = new Set(tickets.map((ticket) => ticket.id));
  const entriesByPlate = new Map<string, GateEntry[]>();
  const entriesByNoteId = new Map<string, GateEntry[]>();
  const dockedEntryIds = new Set<string>();

  for (const entry of gateEntries) {
    for (const noteId of entry.triageNoteIds ?? []) {
      const entries = entriesByNoteId.get(noteId) ?? [];
      entries.push(entry);
      entriesByNoteId.set(noteId, entries);
    }

    if (entry.status !== 'encostado' || !entry.assignedDockId) {
      continue;
    }
    dockedEntryIds.add(entry.id);

    const plate = normalizePlate(entry.vehiclePlate);
    if (!plate) continue;
    const entries = entriesByPlate.get(plate) ?? [];
    entries.push(entry);
    entriesByPlate.set(plate, entries);
  }

  const linkedTicketByNote = new Map(
    existingLinks.map((link) => [link.chaveAcesso, link.ticketId] as const),
  );
  const allocationsByEntry = new Map<string, TransportNoteAllocation>();
  const visitedNoteKeys = new Set<string>();

  for (const note of notes) {
    const explicitlyAssociatedEntries = entriesByNoteId.get(note.id) ?? [];
    if (
      visitedNoteKeys.has(note.chaveAcesso) ||
      (!note.placaVeiculo && explicitlyAssociatedEntries.length === 0) ||
      !note.itensExtraidosEm ||
      !note.itens.some((item) => item?.descricao?.trim()) ||
      note.statusNota === 'CANCELADA' ||
      note.statusNota === 'CONCLUIDA'
    ) {
      continue;
    }
    visitedNoteKeys.add(note.chaveAcesso);

    const matches =
      explicitlyAssociatedEntries.length > 0
        ? explicitlyAssociatedEntries.filter((entry) => dockedEntryIds.has(entry.id))
        : (entriesByPlate.get(normalizePlate(note.placaVeiculo)) ?? []);
    if (matches.length !== 1) continue;

    const gateEntry = matches[0];
    const gateTicketId =
      gateEntry.linkedTicketId && ticketIds.has(gateEntry.linkedTicketId)
        ? gateEntry.linkedTicketId
        : null;
    const noteTicketId = linkedTicketByNote.get(note.chaveAcesso);
    const linkedTicketId =
      noteTicketId && ticketIds.has(noteTicketId) ? noteTicketId : null;
    if (gateTicketId && linkedTicketId && linkedTicketId !== gateTicketId) continue;
    if (noteTicketId) {
      const ticketOwner = gateEntries.find(
        (entry) => entry.linkedTicketId === noteTicketId,
      );
      if (!ticketOwner || ticketOwner.id !== gateEntry.id) continue;
    }
    const ticketId = gateTicketId ?? linkedTicketId;

    let allocation = allocationsByEntry.get(gateEntry.id);
    if (!allocation) {
      allocation = {
        ticketId,
        gateEntryId: gateEntry.id,
        notes: [],
      };
      allocationsByEntry.set(gateEntry.id, allocation);
    } else if (allocation.ticketId && ticketId && allocation.ticketId !== ticketId) {
      continue;
    } else if (!allocation.ticketId && ticketId) {
      allocation.ticketId = ticketId;
    }
    allocation.notes.push(note);
  }

  return [...allocationsByEntry.values()];
}
