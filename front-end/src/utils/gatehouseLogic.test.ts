import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppDockCallMessage,
  buildWhatsAppInviteMessage,
  computeDockAvailability,
  formatPhoneDisplay,
  getAvailableDocks,
  isValidBrazilianPhone,
  lookupFleetByPlate,
  lookupPortariaLprContact,
  sortWaitingQueue,
  validateGateArrivalPayload,
  validateWhatsAppRegistration,
} from './gatehouseLogic';
import type { GateEntry, TripTicket } from '../types/logistics';

test('looks up known fleet driver contact from LPR vehicle plate', () => {
  const found = lookupFleetByPlate('arg9c41');
  assert.ok(found);
  assert.equal(found.driverName, 'Marcos Vinícius Prado');
  assert.equal(found.driverPhone, '(19) 99812-4410');

  assert.equal(lookupFleetByPlate('ZZZ0000'), null);
});

test('note assignment uses the same four Portaria LPR plates', () => {
  assert.equal(lookupPortariaLprContact('ARG9C41')?.driverName, 'Marcos Vinícius Prado');
  assert.equal(lookupPortariaLprContact('HGR5A20')?.driverName, 'Aline Ferreira Santos');
  assert.equal(lookupPortariaLprContact('FRT6B83')?.driverName, 'Diego Rocha Nogueira');
  assert.equal(lookupPortariaLprContact('VRD1D55')?.driverName, 'Tatiane Gomes Lima');
  assert.equal(lookupPortariaLprContact('LGT8E19'), null);
});

test('validates and formats Brazilian WhatsApp phone numbers', () => {
  assert.equal(isValidBrazilianPhone('(19) 99812-4410'), true);
  assert.equal(isValidBrazilianPhone('5511987442901'), true);
  assert.equal(isValidBrazilianPhone('12345'), false);
  assert.equal(formatPhoneDisplay('19998124410'), '(19) 99812-4410');
});

test('validates gate arrival and WhatsApp self-registration payloads', () => {
  const invalidArrival = validateGateArrivalPayload({
    vehiclePlate: '123',
    driverName: '',
    driverPhone: '111',
  });
  assert.equal(invalidArrival.valid, false);
  assert.ok(invalidArrival.errors.vehiclePlate);
  assert.ok(invalidArrival.errors.driverPhone);

  const autoMatchedArrival = validateGateArrivalPayload({
    vehiclePlate: 'ARG-9C41',
  });
  assert.equal(autoMatchedArrival.valid, true);

  const missingTrailer = validateGateArrivalPayload({
    vehiclePlate: 'HGR-5A20',
    vehicleCombination: 'cavalo_carreta',
    trailerPlate: '',
  });
  assert.equal(missingTrailer.valid, false);
  assert.ok(missingTrailer.errors.trailerPlate);

  const validTrailer = validateGateArrivalPayload({
    vehiclePlate: 'HGR-5A20',
    vehicleCombination: 'cavalo_carreta',
    trailerPlate: 'CRT-4J18',
  });
  assert.equal(validTrailer.valid, true);

  const invalidWa = validateWhatsAppRegistration({
    driverName: 'A',
    driverDocument: '12',
    productName: '',
    cargoCategory: 'folhosas',
    origin: '',
    destination: '',
    estimatedWeightKg: 10,
    targetTempC: 99,
    priority: 'alta',
  });
  assert.equal(invalidWa.valid, false);
  assert.ok(invalidWa.errors.triageNoteId);
  assert.ok(invalidWa.errors.driverDocument);
  assert.ok(invalidWa.errors.productName);
  assert.ok(invalidWa.errors.targetTempC);
});

test('computes free docks accurately from active tickets and gatehouse reservations', () => {
  const tickets: TripTicket[] = [
    {
      id: 't1',
      code: 'ARG-2026-402',
      productName: 'Alface Hidropônica',
      cargoCategory: 'folhosas',
      origin: 'Holambra',
      destination: 'Campinas',
      driverName: 'Mariana',
      vehiclePlate: 'HGR-8B14',
      dockId: 'DOCA-02',
      weightKg: 5400,
      targetTempC: 2.5,
      currentTempC: 2.6,
      status: 'carregando',
      priority: 'alta',
      departureTime: '08:00',
      estimatedArrival: '09:30',
      routeProgress: 0.1,
      notes: '',
      createdById: 'sys',
      createdByName: 'API',
      createdAt: '2026-11-28T08:00:00Z',
      updatedAt: '2026-11-28T08:00:00Z',
    },
    {
      id: 't2',
      code: 'ARG-2026-406',
      productName: 'Ervas Frescas',
      cargoCategory: 'flores_ervas',
      origin: 'Holambra',
      destination: 'SP',
      driverName: 'Lucas',
      vehiclePlate: 'ERV-5F10',
      dockId: 'DOCA-06',
      weightKg: 3200,
      targetTempC: 4.5,
      currentTempC: 4.5,
      status: 'entregue',
      priority: 'normal',
      departureTime: '04:00',
      estimatedArrival: '06:00',
      routeProgress: 1,
      notes: '',
      createdById: 'sys',
      createdByName: 'API',
      createdAt: '2026-11-28T04:00:00Z',
      updatedAt: '2026-11-28T06:00:00Z',
    },
  ];

  const gateEntries: GateEntry[] = [
    {
      id: 'g1',
      protocol: 'PRT-2026-01',
      vehiclePlate: 'FRT-6B83',
      fleetType: 'terceirizada',
      vehicleCombination: 'cavalo_carreta',
      trailerPlate: 'RBG-7D44',
      cameraId: 'CAM-LPR-01',
      cameraConfidence: 99.1,
      driverName: 'Diego',
      driverPhone: '(19) 99105-7732',
      carrierName: 'AgroRota',
      driverDocument: 'CNH 123456',
      productName: 'Manga Palmer',
      cargoCategory: 'frutas',
      origin: 'Petrolina',
      destination: 'Hub Argos',
      estimatedWeightKg: 14000,
      targetTempC: 8,
      priority: 'alta',
      status: 'chamado_doca',
      assignedDockId: 'DOCA-03',
      linkedTicketId: null,
      arrivedAt: '2026-11-28T09:00:00Z',
      registeredAt: '2026-11-28T09:05:00Z',
      calledAt: '2026-11-28T09:10:00Z',
      dockedAt: null,
      riskAssessment: {
        status: 'aprovado',
        releaseCode: 'GR-LIB-2026-501',
        score: 100,
        checklist: {
          cavaloOk: true,
          carretaOk: true,
          condutorOk: true,
          rntrcValid: true,
          rastreadorAtivo: true,
        },
        reason: 'OK',
        analystName: 'Central GR',
        decidedAt: '2026-11-28T09:01:00Z',
        smsDispatchedAt: '2026-11-28T09:01:00Z',
      },
      whatsappLogs: [],
    },
  ];

  const available = getAvailableDocks(tickets, gateEntries);
  assert.deepEqual(available, [
    'DOCA-01',
    'DOCA-04',
    'DOCA-05',
    'DOCA-06',
    'DOCA-07',
    'DOCA-08',
    'DOCA-09',
    'DOCA-10',
  ]);

  const map = computeDockAvailability(tickets, gateEntries);
  assert.equal(map.find((d) => d.dockId === 'DOCA-02')?.available, false);
  assert.equal(map.find((d) => d.dockId === 'DOCA-03')?.source, 'portaria');
  assert.equal(map.find((d) => d.dockId === 'DOCA-06')?.available, true);
  assert.equal(map.find((d) => d.dockId === 'DOCA-10')?.available, true);
});

test('orders waiting queue by priority and arrival timestamp and builds WhatsApp messages', () => {
  const base: GateEntry = {
    id: 'g1',
    protocol: 'PRT-2026-01',
    vehiclePlate: 'ARG-9C41',
    fleetType: 'propria',
    vehicleCombination: 'simples',
    trailerPlate: null,
    cameraId: 'CAM-LPR-01',
    cameraConfidence: 98.7,
    driverName: 'Marcos',
    driverPhone: '(19) 99812-4410',
    carrierName: 'TransFrio',
    driverDocument: 'CNH 04829173620',
    productName: 'Morango Orgânico',
    cargoCategory: 'organicos',
    origin: 'Atibaia',
    destination: 'CEAGESP',
    estimatedWeightKg: 6000,
    targetTempC: 2,
    priority: 'normal',
    status: 'fila_espera',
    assignedDockId: null,
    linkedTicketId: null,
    arrivedAt: '2026-11-28T09:00:00Z',
    registeredAt: '2026-11-28T09:03:00Z',
    calledAt: null,
    dockedAt: null,
    riskAssessment: {
      status: 'aprovado',
      releaseCode: 'FROTA-PROPRIA-AUTO',
      score: 100,
      checklist: {
        cavaloOk: true,
        carretaOk: true,
        condutorOk: true,
        rntrcValid: true,
        rastreadorAtivo: true,
      },
      reason: 'Frota própria',
      analystName: 'Cerca Eletrônica',
      decidedAt: '2026-11-28T09:00:00Z',
      smsDispatchedAt: null,
    },
    whatsappLogs: [],
  };

  const urgentEntry: GateEntry = {
    ...base,
    id: 'g2',
    protocol: 'PRT-2026-02',
    priority: 'urgente',
    arrivedAt: '2026-11-28T09:15:00Z',
  };

  const sorted = sortWaitingQueue([base, urgentEntry]);
  assert.equal(sorted[0].id, 'g2');
  assert.equal(sorted[1].id, 'g1');

  const invite = buildWhatsAppInviteMessage(base);
  assert.match(invite, /ARG-9C41/);
  assert.match(invite, /WhatsApp/);

  const callMsg = buildWhatsAppDockCallMessage(base, 'DOCA-06');
  assert.match(callMsg, /DOCA-06/);
});
