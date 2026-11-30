import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLetterLayout,
  computeProximityInfluence,
  computeSweepFactor,
  createLetterSpringBody,
  resolveResponsiveFontSize,
  stepLetterSpring,
} from './techTextPhysics';
import { resolveMetallicPaintOptions } from './metallicPaintConfig';

test('computeLetterLayout positions letters cleanly for left and center alignments', () => {
  const widths = [60, 58, 62, 64, 56];
  const leftSlots = computeLetterLayout(
    ['A', 'R', 'G', 'O', 'S'],
    widths,
    540,
    180,
    110,
    -0.05,
    'left',
    20,
  );
  assert.equal(leftSlots.length, 5);
  assert.ok(leftSlots[0].baseX > 20);
  assert.ok(leftSlots[4].baseX > leftSlots[0].baseX);

  const centeredSlots = computeLetterLayout(
    ['A', 'R', 'G', 'O', 'S'],
    widths,
    540,
    180,
    110,
    -0.05,
    'center',
    20,
  );
  const midX = (centeredSlots[0].baseX - centeredSlots[0].width / 2 + centeredSlots[4].baseX + centeredSlots[4].width / 2) / 2;
  assert.ok(Math.abs(midX - 270) < 1);
});

test('computeProximityInfluence peaks at origin and reaches 0 beyond reach', () => {
  assert.equal(computeProximityInfluence(0, 0, 200, 0.7), 1);
  assert.equal(computeProximityInfluence(205, 0, 200, 0.7), 0);
  const mid = computeProximityInfluence(100, 0, 200, 0.7);
  assert.ok(mid > 0.3 && mid < 0.8);
});

test('stepLetterSpring settles displaced letter smoothly back to rest', () => {
  const body = createLetterSpringBody();
  body.x = 45;
  body.y = -30;
  body.scale = 1.2;

  for (let i = 0; i < 180; i++) {
    stepLetterSpring(body, 0, 0, 0, 1, 0.4, 1 / 60);
  }

  assert.ok(Math.abs(body.x) < 0.25);
  assert.ok(Math.abs(body.y) < 0.25);
  assert.ok(Math.abs(body.scale - 1) < 0.01);
});

test('computeSweepFactor and resolveResponsiveFontSize respect bounds', () => {
  const peak = computeSweepFactor(0, 5, 0.42, 1);
  assert.ok(peak > 0.5 && peak <= 1);

  assert.equal(resolveResponsiveFontSize(130, 320, 520, 24), 130);
  const shrunk = resolveResponsiveFontSize(130, 500, 320, 20);
  assert.ok(shrunk < 130 && shrunk >= 32);
});

test('resolveMetallicPaintOptions supplies defaults and clamps numeric settings', () => {
  const options = resolveMetallicPaintOptions({
    color: '#ffffff',
    density: 12,
    softness: -1,
    speed: 0,
  });

  assert.equal(options.color, '#ffffff');
  assert.equal(options.density, 8);
  assert.equal(options.softness, 0);
  assert.equal(options.speed, 0.1);
  assert.equal(options.intro, true);
});
