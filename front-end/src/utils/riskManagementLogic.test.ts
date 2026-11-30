import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPostGrSmsWhatsappMessage,
  computeRiskKpis,
  computeRiskScore,
  evaluateRoutePreventiveRisk,
  validateRiskDecisionPayload,
  validateRiskOccurrencePayload,
} from './riskManagementLogic.ts';
import type { GpsVehicleState, RouteRiskOccurrence } from '../types/logistics.ts';

test('computes deterministic compliance scores for simple and cavalo+carreta sets', () => {
  assert.equal(
    computeRiskScore(
      {
        cavaloOk: true,
        carretaOk: true,
        condutorOk: true,
        rntrcValid: true,
        rastreadorAtivo: true,
      },
      true,
    ),
    100,
  );

  assert.equal(
    computeRiskScore(
      {
        cavaloOk: true,
        carretaOk: false,
        condutorOk: true,
        rntrcValid: true,
        rastreadorAtivo: true,
      },
      true,
    ),
    80,
  );

  assert.equal(
    computeRiskScore(
      {
        cavaloOk: true,
        carretaOk: false,
        condutorOk: true,
        rntrcValid: true,
        rastreadorAtivo: true,
      },
      false,
    ),
    100,
  );
});

test('validates GR decision payloads enforcing trailer check on approval and reason on rejection', () => {
  const missingTrailer = validateRiskDecisionPayload(
    {
      decision: 'aprovado',
      checklist: {
        cavaloOk: true,
        carretaOk: false,
        condutorOk: true,
        rntrcValid: true,
        rastreadorAtivo: true,
      },
    },
    true,
  );
  assert.equal(missingTrailer.valid, false);
  assert.ok(missingTrailer.errors.checklist);

  const missingRejectReason = validateRiskDecisionPayload(
    {
      decision: 'reprovado',
      checklist: {
        cavaloOk: true,
        carretaOk: true,
        condutorOk: false,
        rntrcValid: true,
        rastreadorAtivo: true,
      },
      reason: 'erro',
    },
    true,
  );
  assert.equal(missingRejectReason.valid, false);
  assert.ok(missingRejectReason.errors.reason);

  const validReject = validateRiskDecisionPayload(
    {
      decision: 'reprovado',
      checklist: {
        cavaloOk: true,
        carretaOk: true,
        condutorOk: false,
        rntrcValid: true,
        rastreadorAtivo: false,
      },
      reason: 'CNH vencida na base de gerenciamento de risco e rastreador offline.',
    },
    true,
  );
  assert.equal(validReject.valid, true);
});

test('evaluates preventive in-route risk and validates occurrence logs', () => {
  const baseVehicle: GpsVehicleState = {
    ticketId: 'tkt-1',
    code: 'GPS-ARG-101',
    vehiclePlate: 'ARG-9C41',
    driverName: 'Marcos Prado',
    productName: 'Morango Orgânico',
    dockId: 'DOCA-08',
    status: 'em_rota',
    priority: 'alta',
    origin: 'Hub Argos Holambra (SP)',
    destination: 'CEAGESP São Paulo (SP)',
    highway: 'Rod. Anhanguera',
    currentLat: -23.04,
    currentLng: -47.0,
    headingDeg: 145,
    speedKmh: 80,
    progress: 0.45,
    totalDistanceKm: 111,
    remainingDistanceKm: 61,
    departureTime: '06:00',
    estimatedArrival: '08:45',
    currentTempC: 2.1,
    targetTempC: 2.0,
    weightKg: 6400,
    waypoints: [
      [-22.6331, -47.0561],
      [-23.5356, -46.7366],
    ],
    lastPingIso: new Date().toISOString(),
  };

  assert.equal(evaluateRoutePreventiveRisk(baseVehicle, []).level, 'baixo');

  const hotAlertVehicle: GpsVehicleState = {
    ...baseVehicle,
    status: 'alerta',
    currentTempC: 6.2,
  };
  assert.equal(evaluateRoutePreventiveRisk(hotAlertVehicle, []).level, 'critico');

  const openOcc: RouteRiskOccurrence[] = [
    {
      id: 'occ-1',
      ticketId: 'tkt-1',
      ticketCode: 'GPS-ARG-101',
      vehiclePlate: 'ARG-9C41',
      driverName: 'Marcos Prado',
      level: 'moderado',
      category: 'parada_nao_programada',
      summary: 'Parada não prevista em posto KM 84.',
      actionTaken: 'Contato via rádio com condutor.',
      createdBy: 'Analista GR',
      createdAt: new Date().toISOString(),
      resolved: false,
    },
  ];
  assert.equal(evaluateRoutePreventiveRisk(baseVehicle, openOcc).level, 'moderado');

  const invalidOcc = validateRiskOccurrencePayload({
    ticketId: '',
    level: 'critico',
    category: 'desvio_rota',
    summary: 'curto',
  });
  assert.equal(invalidOcc.valid, false);

  const msg = buildPostGrSmsWhatsappMessage({
    driverName: 'Aline Santos',
    vehiclePlate: 'HGR-5A20',
    trailerPlate: 'CRT-4J18',
    protocol: 'PRT-2026-102',
    releaseCode: 'GR-LIB-2026-501',
  });
  assert.ok(msg.includes('GR-LIB-2026-501'));
  assert.ok(msg.includes('CRT-4J18'));

  const kpis = computeRiskKpis([], [], [baseVehicle, hotAlertVehicle], openOcc);
  assert.equal(kpis.monitoredInRoute, 2);
  assert.equal(kpis.criticalRouteRisks, 1);
});
