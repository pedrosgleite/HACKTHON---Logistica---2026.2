import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canTransitionStatus,
  computeLogisticsKpis,
  evaluateColdChainRisk,
  filterTickets,
  formatPlateDisplay,
  isValidBrazilianPlate,
  validateTicketPayload,
} from './ticketsLogic';
import type { TripTicket } from '../types/logistics';

const sampleTickets: TripTicket[] = [
  {
    id: 't1',
    code: 'ARG-2026-101',
    productName: 'Tomate Italiano Extra',
    cargoCategory: 'legumes',
    origin: 'Hub Argos Holambra (SP)',
    destination: 'CEAGESP São Paulo (SP)',
    driverName: 'Carlos Henrique Silva',
    vehiclePlate: 'ARG-4E28',
    dockId: 'DOCA-01',
    weightKg: 14500,
    targetTempC: 8.0,
    currentTempC: 8.2,
    status: 'em_rota',
    priority: 'alta',
    departureTime: '06:30',
    estimatedArrival: '09:15',
    routeProgress: 0.65,
    notes: 'Carga paletizada',
    createdById: 'sys',
    createdByName: 'Central Argos',
    createdAt: '2026-11-28T09:00:00.000Z',
    updatedAt: '2026-11-28T09:30:00.000Z',
  },
  {
    id: 't2',
    code: 'ARG-2026-102',
    productName: 'Morango Orgânico Premium',
    cargoCategory: 'organicos',
    origin: 'Hub Argos Holambra (SP)',
    destination: 'Rede Zona Sul (RJ)',
    driverName: 'Fernanda Costa',
    vehiclePlate: 'FLR-9A12',
    dockId: 'DOCA-03',
    weightKg: 6200,
    targetTempC: 2.0,
    currentTempC: 5.4,
    status: 'alerta',
    priority: 'urgente',
    departureTime: '07:00',
    estimatedArrival: '13:30',
    routeProgress: 0.25,
    notes: 'Oscilação térmica detectada',
    createdById: 'sys',
    createdByName: 'Central Argos',
    createdAt: '2026-11-28T09:10:00.000Z',
    updatedAt: '2026-11-28T09:40:00.000Z',
  },
  {
    id: 't3',
    code: 'ARG-2026-103',
    productName: 'Alface Hidropônica Crespa',
    cargoCategory: 'folhosas',
    origin: 'Estufa Setor D',
    destination: 'Distribuidora Campinas (SP)',
    driverName: 'Rafael Moura',
    vehiclePlate: 'HGR-2240',
    dockId: 'DOCA-02',
    weightKg: 4300,
    targetTempC: 2.5,
    currentTempC: 2.6,
    status: 'carregando',
    priority: 'normal',
    departureTime: '10:00',
    estimatedArrival: '11:20',
    routeProgress: 0.05,
    notes: 'Resfriamento rápido concluído',
    createdById: 'sys',
    createdByName: 'Central Argos',
    createdAt: '2026-11-28T09:20:00.000Z',
    updatedAt: '2026-11-28T09:45:00.000Z',
  },
];

test('validates Brazilian license plates (Mercosul and standard)', () => {
  assert.equal(isValidBrazilianPlate('ARG4E28'), true);
  assert.equal(isValidBrazilianPlate('abc-1234'), true);
  assert.equal(isValidBrazilianPlate('123-ABCD'), false);
  assert.equal(isValidBrazilianPlate('AB12'), false);
  assert.equal(formatPlateDisplay('arg4e28'), 'ARG-4E28');
});

test('evaluates cold-chain thermal risk accurately', () => {
  assert.equal(evaluateColdChainRisk(2.2, 2.0), 'nominal');
  assert.equal(evaluateColdChainRisk(3.7, 2.0), 'alerta');
  assert.equal(evaluateColdChainRisk(5.4, 2.0), 'critico');
});

test('validates ticket creation payload and catches missing or out-of-range fields', () => {
  const invalidResult = validateTicketPayload({
    productName: 'A',
    cargoCategory: 'frutas',
    origin: '',
    destination: '',
    driverName: '',
    vehiclePlate: '123',
    dockId: 'DOCA-01',
    weightKg: 20,
    targetTempC: 45,
    priority: 'normal',
    departureTime: '',
    estimatedArrival: '',
  });
  assert.equal(invalidResult.valid, false);
  assert.ok(invalidResult.errors.productName);
  assert.ok(invalidResult.errors.origin);
  assert.ok(invalidResult.errors.vehiclePlate);
  assert.ok(invalidResult.errors.weightKg);
  assert.ok(invalidResult.errors.targetTempC);

  const validResult = validateTicketPayload({
    productName: 'Maçã Gala Selecionada',
    cargoCategory: 'frutas',
    origin: 'Hub Argos Holambra (SP)',
    destination: 'Mercado Municipal Curitiba (PR)',
    driverName: 'Marcelo Tavares',
    vehiclePlate: 'ARG7B19',
    dockId: 'DOCA-04',
    weightKg: 12000,
    targetTempC: 3.5,
    priority: 'alta',
    departureTime: '14:00',
    estimatedArrival: '20:30',
  });
  assert.equal(validResult.valid, true);
  assert.deepEqual(validResult.errors, {});
});

test('enforces allowed status transitions', () => {
  assert.equal(canTransitionStatus('agendado', 'carregando'), true);
  assert.equal(canTransitionStatus('carregando', 'em_rota'), true);
  assert.equal(canTransitionStatus('em_rota', 'entregue'), true);
  assert.equal(canTransitionStatus('entregue', 'agendado'), false);
});

test('filters tickets by status, dock, and search query', () => {
  const byStatus = filterTickets(sampleTickets, {
    status: 'em_rota',
    dockId: 'todas',
    search: '',
  });
  assert.equal(byStatus.length, 1);
  assert.equal(byStatus[0].code, 'ARG-2026-101');

  const bySearch = filterTickets(sampleTickets, {
    status: 'todos',
    dockId: 'todas',
    search: 'morango',
  });
  assert.equal(bySearch.length, 1);
  assert.equal(bySearch[0].dockId, 'DOCA-03');
});

test('computes operational logistics KPIs accurately', () => {
  const kpis = computeLogisticsKpis(sampleTickets);
  assert.equal(kpis.totalTickets, 3);
  assert.equal(kpis.activeTrips, 1);
  assert.equal(kpis.loadingCount, 1);
  assert.equal(kpis.alertCount, 1);
  assert.equal(kpis.totalWeightTons, 25);
  assert.equal(kpis.occupiedDocksCount, 1);
});
