import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CINEMATIC_TOUR_SHOTS,
  computeSeamlessTruckProgress,
  cubicBezier,
  easeInOutCubic,
  evaluatePacketEnvelope,
  getTourTotalDuration,
  sampleCinematicTour,
  stepSpring,
} from './cinematicMotion.ts';

test('cubic-bezier and easeInOutCubic honor boundary values and monotonic progression', () => {
  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(0.5), 0.5);
  assert.equal(easeInOutCubic(1), 1);

  assert.equal(cubicBezier(0, 0.22, 1, 0.36, 1), 0);
  assert.equal(cubicBezier(1, 0.22, 1, 0.36, 1), 1);

  let prev = -1;
  for (let i = 0; i <= 20; i++) {
    const val = cubicBezier(i / 20, 0.42, 0, 0.22, 1);
    assert.ok(val >= prev - 1e-6, `Expected monotonic value at step ${i}`);
    prev = val;
  }
});

test('second-order spring converges smoothly toward target without instability', () => {
  const spring = { value: 0, velocity: 0 };
  for (let i = 0; i < 180; i++) {
    stepSpring(spring, 1.0, 90, 18, 1 / 60);
  }
  assert.ok(Math.abs(spring.value - 1.0) < 0.01);
  assert.ok(Math.abs(spring.velocity) < 0.05);
});

test('seamless periodic truck progress is strictly monotonic and continuous across loop wrap', () => {
  const start = computeSeamlessTruckProgress(0, 0.08);
  const end = computeSeamlessTruckProgress(1, 0.08);
  assert.ok(Math.abs(start.u - end.u) < 1e-9);
  assert.ok(Math.abs(start.speedFactor - end.speedFactor) < 1e-9);

  // Verify speed modulates smoothly (non-robotic) yet never reverses
  let minSpeed = Infinity;
  let maxSpeed = -Infinity;
  for (let i = 0; i < 100; i++) {
    const { speedFactor } = computeSeamlessTruckProgress(i / 100, 0.08);
    minSpeed = Math.min(minSpeed, speedFactor);
    maxSpeed = Math.max(maxSpeed, speedFactor);
  }
  assert.ok(minSpeed > 0.5, 'Truck must never stop completely or reverse');
  assert.ok(maxSpeed - minSpeed > 0.2, 'Truck should smoothly accelerate and decelerate');
});

test('packet envelope scales smoothly from ~0 at boundaries to 1 mid-flight', () => {
  const start = evaluatePacketEnvelope(0.001);
  const mid = evaluatePacketEnvelope(0.5);
  const end = evaluatePacketEnvelope(0.999);
  assert.ok(start.scale < 0.2);
  assert.equal(mid.scale, 1.0);
  assert.ok(end.scale < 0.2);
});

test('cinematic camera tour loops seamlessly with identical start and end poses', () => {
  const total = getTourTotalDuration(CINEMATIC_TOUR_SHOTS);
  assert.ok(total > 20);

  const pos0 = { x: 0, y: 0, z: 0 };
  const tgt0 = { x: 0, y: 0, z: 0 };
  const posEnd = { x: 0, y: 0, z: 0 };
  const tgtEnd = { x: 0, y: 0, z: 0 };

  sampleCinematicTour(0, pos0, tgt0);
  sampleCinematicTour(total, posEnd, tgtEnd);

  assert.ok(Math.abs(pos0.x - posEnd.x) < 1e-6);
  assert.ok(Math.abs(pos0.y - posEnd.y) < 1e-6);
  assert.ok(Math.abs(pos0.z - posEnd.z) < 1e-6);
  assert.ok(Math.abs(tgt0.x - tgtEnd.x) < 1e-6);
});
