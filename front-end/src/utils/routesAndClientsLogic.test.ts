import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCepDisplay,
  formatDrivingDuration,
  isValidBrazilianCep,
  isValidCoordinatePair,
  normalizeBrazilianCep,
  validateCreateRoutePayload,
  validateMapClientPayload,
} from './routesAndClientsLogic.ts';

test('normalizes, validates and formats Brazilian CEPs accurately', () => {
  assert.equal(normalizeBrazilianCep('25953-000'), '25953000');
  assert.equal(isValidBrazilianCep('25953-000'), true);
  assert.equal(isValidBrazilianCep('2595'), false);
  assert.equal(formatCepDisplay('25953000'), '25953-000');
});

test('validates map client creation for both CEP and Lat/Lng modes', () => {
  const validLatLng = validateMapClientPayload({
    name: 'Hortifruti Serra Verde',
    category: 'hortifruti',
    locationMode: 'latlng',
    lat: -22.2819,
    lng: -42.5311,
  });
  assert.equal(validLatLng.valid, true);

  const invalidCep = validateMapClientPayload({
    name: 'Supermercado Central',
    category: 'supermercado',
    locationMode: 'cep',
    cep: '123',
    lat: -22.412,
    lng: -42.966,
  });
  assert.equal(invalidCep.valid, false);
  assert.ok(invalidCep.errors.cep);

  assert.equal(isValidCoordinatePair(-22.262175, -42.78723), true);
  assert.equal(isValidCoordinatePair(95, -42.7), false);
});

test('validates named route payloads and formats driving durations', () => {
  const valid = validateCreateRoutePayload({
    name: 'Rota Filial → CEASA Irajá',
    start: { label: 'Nossa Filial', lat: -22.262175, lng: -42.78723 },
    end: { label: 'CEASA-RJ Irajá', lat: -22.8331, lng: -43.3212 },
  });
  assert.equal(valid.valid, true);

  const samePoint = validateCreateRoutePayload({
    name: 'Rota Inválida',
    start: { label: 'A', lat: -22.262175, lng: -42.78723 },
    end: { label: 'B', lat: -22.262175, lng: -42.78723 },
  });
  assert.equal(samePoint.valid, false);
  assert.ok(samePoint.errors.end);

  assert.equal(formatDrivingDuration(45), '45 min');
  assert.equal(formatDrivingDuration(125), '2h 05min');
});
