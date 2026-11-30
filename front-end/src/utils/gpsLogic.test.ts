import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGpsFleetSnapshot,
  computePolylineKm,
  FLEET_500_TARGET,
  generateFleet500Tickets,
  GPS_ROUTE_CORRIDORS,
  haversineKm,
  HUB_ARGOS_COORDS,
  interpolateAlongRoute,
  resolveRouteForTicket,
  splitRouteAtProgress,
} from './gpsLogic.ts';
import type { TripTicket } from '../types/logistics.ts';

test('pins Filial ARGOS at exact user coordinates and computes highway corridor distances', () => {
  assert.equal(HUB_ARGOS_COORDS[0], -22.262175695202565);
  assert.equal(HUB_ARGOS_COORDS[1], -42.787230540069636);

  const rjCorridor = GPS_ROUTE_CORRIDORS.find((c) => c.id === 'ceasa-rj')!;
  const dist = computePolylineKm(rjCorridor.waypoints);
  assert.ok(dist > 80 && dist < 170, `Expected ~90–140 km to CEASA RJ, got ${dist}`);

  const direct = haversineKm(HUB_ARGOS_COORDS, rjCorridor.waypoints[rjCorridor.waypoints.length - 1]);
  assert.ok(dist >= direct);
});

test('interpolates GPS coordinates and splits route cleanly at any progress', () => {
  const rjCorridor = GPS_ROUTE_CORRIDORS.find((c) => c.id === 'ceasa-rj')!;
  const start = interpolateAlongRoute(rjCorridor.waypoints, 0);
  const mid = interpolateAlongRoute(rjCorridor.waypoints, 0.5);
  const end = interpolateAlongRoute(rjCorridor.waypoints, 1);

  assert.ok(Math.abs(start.lat - HUB_ARGOS_COORDS[0]) < 1e-4);
  assert.ok(mid.lat < start.lat && mid.lat > end.lat);

  const split = splitRouteAtProgress(rjCorridor.waypoints, 0.45);
  assert.ok(split.completed.length >= 2);
  assert.ok(split.remaining.length >= 2);
});

test('generates 500 distinct fleet vehicles on highway corridors and advances moving trucks', () => {
  const fleet500 = generateFleet500Tickets(FLEET_500_TARGET);
  assert.equal(fleet500.length, 500);
  const uniquePlates = new Set(fleet500.map((v) => v.vehiclePlate));
  assert.equal(uniquePlates.size, 500);

  const sampleTicket: TripTicket = {
    id: 't-rj',
    code: 'ARG-2026-901',
    productName: 'Alface Serrana',
    cargoCategory: 'folhosas',
    origin: 'Filial ARGOS · Serrana (RJ)',
    destination: 'CEASA Rio de Janeiro — Irajá (RJ)',
    driverName: 'Carlos Silva',
    vehiclePlate: 'RJX-9C41',
    dockId: 'DOCA-08',
    weightKg: 6000,
    targetTempC: 2.5,
    currentTempC: 2.6,
    status: 'em_rota',
    priority: 'alta',
    departureTime: '06:00',
    estimatedArrival: '09:00',
    routeProgress: 0.3,
    notes: '',
    createdById: 'u1',
    createdByName: 'Operador',
    createdAt: '2026-11-28T06:00:00Z',
    updatedAt: '2026-11-28T06:00:00Z',
  };

  const corridor = resolveRouteForTicket(sampleTicket);
  assert.equal(corridor.id, 'ceasa-rj');

  const snap500 = buildGpsFleetSnapshot([sampleTicket], 0, '2026-11-28T07:00:00Z', true, 500);
  assert.equal(snap500.length, 500);

  const t0 = buildGpsFleetSnapshot([sampleTicket], 0, '2026-11-28T07:00:00Z', false);
  const t1 = buildGpsFleetSnapshot([sampleTicket], 60, '2026-11-28T07:01:00Z', false);
  assert.ok(t1[0].progress > t0[0].progress);
  assert.ok(t0[0].speedKmh >= 60);
});
