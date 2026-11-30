import assert from 'node:assert/strict';
import test from 'node:test';
import { argosApi } from './api.ts';

test('solicita al servidor a alocação automática de notas nos tickets', async () => {
  const originalFetch = globalThis.fetch;
  const resultPayload = {
    notesLinked: 2,
    ticketsUpdated: 1,
    allocations: [
      {
        ticketId: 'ticket-1',
        ticketCode: 'ARG-2026-101',
        vehiclePlate: 'ABC-1234',
        noteNumbers: [21, 22],
      },
    ],
  };
  let requestUrl = '';
  let requestMethod = '';
  let authorization = '';

  globalThis.fetch = async (input, init) => {
    requestUrl = String(input);
    requestMethod = init?.method ?? '';
    authorization = new Headers(init?.headers).get('authorization') ?? '';
    return new Response(JSON.stringify(resultPayload), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  try {
    const result = await argosApi.reconcileTransportNotes('session-token');
    assert.equal(requestUrl, '/api/tickets/reconcile-notes');
    assert.equal(requestMethod, 'POST');
    assert.equal(authorization, 'Bearer session-token');
    assert.deepEqual(result, resultPayload);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('retorna o aviso se a confirmação de doca não conseguiu consultar a Triagem', async () => {
  const originalFetch = globalThis.fetch;
  const responsePayload = {
    entry: { id: 'gate-1' },
    ticket: { id: 'ticket-1' },
    allocationWarning: 'A sincronização será repetida automaticamente.',
  };
  let requestUrl = '';

  globalThis.fetch = async (input) => {
    requestUrl = String(input);
    return new Response(JSON.stringify(responsePayload), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  try {
    const result = await argosApi.confirmGateDock('session-token', 'gate-1');
    assert.equal(requestUrl, '/api/gatehouse/gate-1/confirm-dock');
    assert.equal(result.allocationWarning, responsePayload.allocationWarning);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
