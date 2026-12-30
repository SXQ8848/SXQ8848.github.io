import test from 'node:test';
import assert from 'node:assert/strict';
import { commutation, drivePoint, examples } from '../src/components/MotorLab/design.js';

const close = (a, b, delta = 1e-9) => assert.ok(Math.abs(a - b) < delta, a + ' ≠ ' + b);

test('six-step cycle has one source, one return and one open leg per sector', () => {
  assert.equal(new Set(commutation).size, 6);
  commutation.forEach((state, index) => {
    assert.equal([...state].sort().join(''), '+-Z');
    const next = commutation[(index + 1) % 6];
    const unchanged = [...state].filter((leg, i) => leg === next[i]);
    assert.equal(unchanged.length, 1);
    assert.notEqual(unchanged[0], 'Z');
  });
});

test('two wheels share the force and output power on a level surface', () => {
  const p = drivePoint({ mass: 10, radius: 100, speed: 2, grade: 0, accel: 1, rolling: 0, ratio: 10, efficiency: 80 });
  close(p.force, 10);
  close(p.wheelTorque, 0.5);
  close(p.torque, 0.0625);
  close(p.rpm, 6000 / Math.PI);
  close(p.power, 12.5);
});

test('the robot examples agree with the article, including slope and transmission losses', () => {
  const [vacuum, amr] = examples.map(drivePoint);
  close(vacuum.wheelTorque, 0.09137, 0.00001);
  close(vacuum.rpm, 3274, 0.1);
  close(amr.force, 123.85, 0.01);
  close(amr.rpm, 3056, 0.5);
  close(amr.torque, 0.2903, 0.0001);
  close(amr.power, 92.89, 0.01);
  const geared = drivePoint({ ...examples[1], ratio: 40 });
  close(geared.torque * 2, amr.torque);
  close(geared.rpm, amr.rpm * 2);
  close(geared.power, amr.power);
});

test('a stationary load on a slope requires torque at zero mechanical power', () => {
  const p = drivePoint({ ...examples[0], speed: '0', accel: '0', rolling: '0', grade: '30' });
  close(p.force, 4 * 9.81 / 2);
  assert.ok(p.torque > 0);
  assert.equal(p.power, 0);
});

test('missing or invalid inputs never display stale values', () => {
  for (const invalid of [{ radius: '' }, { efficiency: 0 }, { ratio: 0 }, { mass: -1 }, { efficiency: 101 },
    { grade: 90 }, { speed: 'Infinity' }, { rolling: '1e5' }, { accel: '-0.1' }]) {
    const result = drivePoint({ ...examples[1], ...invalid });
    assert.ok(result.error);
    assert.equal(result.torque, undefined);
  }
});
