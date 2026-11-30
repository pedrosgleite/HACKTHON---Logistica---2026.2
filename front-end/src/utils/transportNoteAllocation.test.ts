import assert from 'node:assert/strict';
import test from 'node:test';
import type {
  GateEntry,
  TransportPanelNote,
  TripTicket,
} from '../types/logistics.ts';
import {
  enrichTicketWithTransportNotes,
  findActiveTransportNotesForPlate,
  formatTransportNoteReferences,
  getActiveTransportNotes,
  planTransportNoteAllocations,
} from './transportNoteAllocation.ts';

function makeNote(overrides: Partial<TransportPanelNote> = {}): TransportPanelNote {
  return {
    id: 'note-1',
    chaveAcesso: '1'.repeat(44),
    erpOrigem: 'ERP_PLANNER',
    numeroNota: 1,
    serie: 1,
    categoriaTransporte: 'ENTREGA',
    tipoFrota: 'PROPRIA',
    tipoOperacao: 'DISTRIBUICAO',
    placaVeiculo: 'ABC-1234',
    cnpjTransportadora: null,
    nomeTransportadora: null,
    clienteOuDestino: 'Destino',
    ufDestino: 'SP',
    valorTotal: 100,
    pesoBrutoKg: 500,
    quantidadeVolumes: 4,
    itens: [
      {
        codigo: 'P01',
        descricao: 'Produto da NF-e',
        quantidade: 1,
        unidade: 'UN',
        valorTotal: 100,
      },
    ],
    itensExtraidosEm: '2026-11-29T12:00:00.000Z',
    statusNota: 'TRIADA_PENDENTE',
    dataEmissaoNota: '2026-11-29T11:00:00.000Z',
    triadoEm: '2026-11-29T11:30:00.000Z',
    atualizadoEm: '2026-11-29T11:30:00.000Z',
    ...overrides,
  };
}

function makeEntry(overrides: Partial<GateEntry> = {}): GateEntry {
  return {
    id: 'gate-1',
    vehiclePlate: 'ABC 1234',
    status: 'encostado',
    assignedDockId: 'DOCA-01',
    linkedTicketId: 'ticket-1',
    ...overrides,
  } as GateEntry;
}

function makeTicket(id = 'ticket-1'): TripTicket {
  return {
    id,
    productName: 'Produto informado na Portaria',
    weightKg: 7000,
    cargoCategory: 'frutas',
    targetTempC: 10,
    updatedAt: '2026-11-29T11:00:00.000Z',
  } as TripTicket;
}

test('combines multiple notes with the exact normalized plate into the docked vehicle ticket', () => {
  const first = makeNote();
  const second = makeNote({
    id: 'note-2',
    chaveAcesso: '2'.repeat(44),
    numeroNota: 2,
  });

  const allocations = planTransportNoteAllocations(
    [first, second],
    [makeEntry()],
    [makeTicket()],
    [],
  );

  assert.equal(allocations.length, 1);
  assert.equal(allocations[0].ticketId, 'ticket-1');
  assert.deepEqual(allocations[0].notes, [first, second]);
});

test('finds active triage notes for the vehicle plate and formats their real numbers', () => {
  const second = makeNote({
    id: 'note-2',
    chaveAcesso: '2'.repeat(44),
    numeroNota: 24,
    serie: 2,
    placaVeiculo: 'FRT 6B83',
  });
  const first = makeNote({
    id: 'note-3',
    chaveAcesso: '3'.repeat(44),
    numeroNota: 18,
    placaVeiculo: 'FRT-6B83',
  });
  const otherPlate = makeNote({
    id: 'note-4',
    chaveAcesso: '4'.repeat(44),
    numeroNota: 15,
    placaVeiculo: 'HGR-5A20',
  });
  const canceled = makeNote({
    id: 'note-5',
    chaveAcesso: '5'.repeat(44),
    numeroNota: 16,
    placaVeiculo: 'FRT-6B83',
    statusNota: 'CANCELADA',
  });
  const completed = makeNote({
    id: 'note-6',
    chaveAcesso: '6'.repeat(44),
    numeroNota: 17,
    placaVeiculo: 'FRT-6B83',
    statusNota: 'CONCLUIDA',
  });

  const matched = findActiveTransportNotesForPlate(
    [second, otherPlate, canceled, first, completed],
    'frt6b83',
  );

  assert.deepEqual(matched, [first, second]);
  assert.equal(
    formatTransportNoteReferences(matched),
    'NF 18 (série 1), NF 24 (série 2)',
  );
  assert.deepEqual(findActiveTransportNotesForPlate([otherPlate], 'FRT-6B83'), []);
});

test('lists reusable active notes for multiple driver associations', () => {
  const note = makeNote({ placaVeiculo: null, statusNota: 'EM_PROCESSAMENTO' });
  const canceled = makeNote({
    id: 'note-canceled',
    chaveAcesso: '2'.repeat(44),
    numeroNota: 2,
    statusNota: 'CANCELADA',
  });

  assert.deepEqual(getActiveTransportNotes([canceled, note]), [note]);
});

test('waits for a matching docked vehicle and complete product extraction', () => {
  const note = makeNote();

  assert.deepEqual(planTransportNoteAllocations([note], [], [makeTicket()], []), []);
  assert.deepEqual(
    planTransportNoteAllocations(
      [makeNote({ itensExtraidosEm: null })],
      [makeEntry()],
      [makeTicket()],
      [],
    ),
    [],
  );
  assert.deepEqual(
    planTransportNoteAllocations(
      [makeNote({ itens: [] })],
      [makeEntry()],
      [makeTicket()],
      [],
    ),
    [],
  );
});

test('creates an allocation for a docked vehicle even before it has a ticket', () => {
  const note = makeNote();
  const entry = makeEntry({ linkedTicketId: null });

  const allocations = planTransportNoteAllocations([note], [entry], [], []);

  assert.equal(allocations.length, 1);
  assert.equal(allocations[0].ticketId, null);
  assert.equal(allocations[0].gateEntryId, entry.id);
  assert.deepEqual(allocations[0].notes, [note]);
});

test('allocates a WhatsApp-associated note without relying on its single plate field', () => {
  const note = makeNote({ placaVeiculo: null });
  const entry = makeEntry({
    vehiclePlate: 'FRT-6B83',
    triageNoteIds: [note.id],
  });

  const allocations = planTransportNoteAllocations(
    [note],
    [entry],
    [],
    [],
  );

  assert.equal(allocations.length, 1);
  assert.equal(allocations[0].gateEntryId, entry.id);
  assert.deepEqual(allocations[0].notes, [note]);
});

test('does not create another ticket when the same note is linked to multiple drivers', () => {
  const note = makeNote({ placaVeiculo: null });
  const originalEntry = makeEntry({
    id: 'gate-original',
    status: 'liberado',
    assignedDockId: null,
    linkedTicketId: 'ticket-1',
    triageNoteIds: [note.id],
  });
  const secondEntry = makeEntry({
    id: 'gate-second',
    vehiclePlate: 'FRT-6B83',
    triageNoteIds: [note.id],
  });
  const link = {
    chaveAcesso: note.chaveAcesso,
    ticketId: 'ticket-1',
    linkedBy: 'Usuário',
    linkedAt: '2026-11-29T12:00:00.000Z',
  };

  assert.deepEqual(
    planTransportNoteAllocations(
      [note],
      [originalEntry, secondEntry],
      [makeTicket()],
      [link],
    ),
    [],
  );
});

test('does not reassign a linked note or guess when duplicate vehicle entries are active', () => {
  const note = makeNote();
  const duplicateEntry = makeEntry({ id: 'gate-2', linkedTicketId: 'ticket-2' });

  assert.deepEqual(
    planTransportNoteAllocations(
      [note],
      [makeEntry(), duplicateEntry],
      [makeTicket(), makeTicket('ticket-2')],
      [],
    ),
    [],
  );
  assert.deepEqual(
    planTransportNoteAllocations(
      [note],
      [makeEntry()],
      [makeTicket(), makeTicket('another-ticket')],
      [{
        chaveAcesso: note.chaveAcesso,
        ticketId: 'another-ticket',
        linkedBy: 'Usuário',
        linkedAt: '2026-11-29T12:00:00.000Z',
      }],
    ),
    [],
  );
});

test('copies note products and gross weight while preserving Portaria category and temperature', () => {
  const first = makeNote({
    itens: [
      {
        codigo: 'M01',
        descricao: 'Manga Palmer',
        quantidade: 12,
        unidade: 'KG',
        valorTotal: 60,
      },
    ],
  });
  const second = makeNote({
    id: 'note-2',
    chaveAcesso: '2'.repeat(44),
    numeroNota: 2,
    pesoBrutoKg: 450,
    itens: [
      {
        codigo: 'A01',
        descricao: 'Abacaxi Pérola',
        quantidade: 8,
        unidade: 'UN',
        valorTotal: 80,
      },
    ],
  });

  const result = enrichTicketWithTransportNotes(
    makeTicket(),
    [first, second],
    '2026-11-29T12:00:00.000Z',
  );

  assert.equal(result.productName, 'Manga Palmer + Abacaxi Pérola');
  assert.equal(result.destination, 'Destino - SP');
  assert.equal(result.weightKg, 950);
  assert.equal(result.cargoCategory, 'frutas');
  assert.equal(result.targetTempC, 10);
  assert.deepEqual(result.transportNoteNumbers, [1, 2]);
});
