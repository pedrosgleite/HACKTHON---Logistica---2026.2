import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARGOS_ACID_SQUARES_COLORS,
  encodeHoverEffect,
  encodeLightingMode,
  encodePulseOrigin,
  encodeShapeMode,
  parseHexColor,
  resolveDetailDprCap,
} from './acidSquaresConfig';

test('parseHexColor parses 6-digit, 3-digit, and invalid hex codes safely', () => {
  const navy = parseHexColor(ARGOS_ACID_SQUARES_COLORS.color, [0, 0, 0]);
  assert.ok(Math.abs(navy[0] - 7 / 255) < 1e-4);
  assert.ok(Math.abs(navy[1] - 20 / 255) < 1e-4);
  assert.ok(Math.abs(navy[2] - 38 / 255) < 1e-4);

  const shortCyan = parseHexColor('#0ff', [0, 0, 0]);
  assert.deepEqual(shortCyan, [0, 1, 1]);

  const fallback = parseHexColor('not-a-color', [0.1, 0.2, 0.3]);
  assert.deepEqual(fallback, [0.1, 0.2, 0.3]);
});

test('shader mode encoders return stable enum indices', () => {
  assert.equal(encodeLightingMode('split'), 0);
  assert.equal(encodeLightingMode('ambient'), 3);
  assert.equal(encodeShapeMode('square'), 0);
  assert.equal(encodeShapeMode('diamond'), 2);
  assert.equal(encodePulseOrigin('center'), 0);
  assert.equal(encodeHoverEffect('press'), 0);
  assert.equal(encodeHoverEffect('none'), 3);
});

test('resolveDetailDprCap caps software WebGL at 1x and scales GPU detail properly', () => {
  assert.equal(resolveDetailDprCap('high', true), 1);
  assert.equal(resolveDetailDprCap('low', false), 1);
  assert.equal(resolveDetailDprCap('medium', false), 1.5);
  assert.equal(resolveDetailDprCap('high', false), 2);
});
