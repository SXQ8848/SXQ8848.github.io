import assert from 'node:assert/strict';
import test from 'node:test';
import { calculate, defaults, display, response, scale } from '../src/components/RcFilter/calculate.js';

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) <= Math.abs(expected) * 1e-10, actual + ' vs ' + expected);
}

test('cutoff period is 2π times the RC time constant', () => {
  const answer = calculate(defaults);
  close(answer.f, 159.154943091895);
  close(answer.t, 0.00628318530718);
  close(answer.tau, 0.001);
  close(answer.t * answer.f, 1);
  assert.equal(display('t', answer.tau), '1 ms');
  assert.equal(display('t', answer.t), '6.28319 ms');
});

test('solving for either component with a frequency or period gives the same design', () => {
  const fields = { ...defaults, r: { value: '0.01', unit: 'MΩ' }, c: { value: '.1', unit: 'μF' } };
  for (const target of ['f', 't']) {
    const R = calculate(fields, 'r', target);
    const C = calculate(fields, 'c', target);
    close(R.r, 1591.54943091895);
    close(C.c, 15.9154943091895e-9);
    close(R.f, 1000);
    close(C.t, 0.001);
    close(calculate({ ...fields, r: scale('r', R.r, 12) }).f, 1000);
  }
});

test('E24 selection reports achieved frequency and signed target error', () => {
  for (const target of ['f', 't']) {
    const best = calculate(defaults, 'standard', target);
    close(best.r, 10000);
    close(best.c, 16e-9);
    close(best.f, 994.718394324346);
    close(best.delta, target === 'f' ? -0.00528160567565 : 0.00530964914873);
    close(best.t, 1 / best.f);
  }
  assert.ok(calculate({ ...defaults, t: { value: '1', unit: 'fs' } }, 'standard', 't').error);
});

test('invalid, zero, negative and overflowing values produce no stale result', () => {
  for (const value of ['', '0', '-3', '2k', 'NaN', '1e9999', '1e-9999', '1..1']) {
    const answer = calculate({ ...defaults, c: { value, unit: 'nF' } });
    assert.equal(answer.invalid, 'c');
    assert.equal(answer.f, undefined);
  }
});

test('low-pass and high-pass responses mirror each other in log frequency', () => {
  close(response(false, 0).gain, -3.01029995664);
  close(response(true, 0).gain, -3.01029995664);
  close(response(false, 0).phase, -45);
  close(response(true, 0).phase, 45);
  close(response(false, 2).gain, response(true, -2).gain);
  assert.ok(response(false, 2).gain < -40);
  assert.ok(response(true, 2).gain > -0.01);
});
