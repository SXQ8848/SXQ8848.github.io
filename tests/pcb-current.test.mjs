import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculate, comparison, defaults, inUnit, readField, viaCount, viaSection,
} from '../src/components/PcbCurrent/calculate.js';

const field = (value, unit) => ({ value: String(value), unit });
const close = (a, b, tolerance = 1e-10) =>
  assert.ok(Math.abs(a - b) <= tolerance * Math.abs(b), a + ' ≠ ' + b);

test('19 mil × 2.8 mil at 33.2 °C rise reproduces the 4 A TI example (TIDUCS7, p. 9)', () => {
  const input = { ...defaults, width: field(19, 'mil'), copper: field(2.8, 'mil'), rise: field(33.2, '°C') };
  const outer = calculate(input, 'current');
  close(outer.current, 4, 0.001);
  close(calculate(input, 'current', true).current, outer.current / 2);
});

test('width, weight and current round trip across selectable units', () => {
  for (const inner of [true, false]) {
    const result = calculate(defaults, 'width', inner);
    const input = { ...defaults, width: inUnit('width', result.width, 'mil'), current: field(3000, 'mA'), copper: field(35, 'μm') };
    close(calculate(input, 'copper', inner).copper, 0.035);
    close(calculate(input, 'current', inner).current, 3);
    close(calculate({ ...input, copper: field(2, 'oz') }, 'width', inner).width, result.width / 2);
    close(readField('diameter', inUnit('diameter', 0.3, 'mil')), 0.3);
  }
});

test('uses a finished hole diameter and the exact annular section, then rounds up', () => {
  const result = calculate(defaults);
  close(result.single, Math.PI / 4 * (0.34 ** 2 - 0.3 ** 2));
  assert.equal(result.required, 3);
  assert.equal(viaCount(3 * result.single, result.single), 3);
  assert.equal(viaCount(3.00001 * result.single, result.single), 4);
  close(viaSection(result.minDiameter, result.plating) * result.count, result.area);
  const smaller = calculate({ ...defaults, count: field(2, '个') });
  assert.ok(smaller.equivalent < smaller.current);
  assert.ok(result.equivalent > result.current);
  assert.equal(smaller.required, result.required);
  close(smaller.perVia, 1.5);
  close(smaller.vias.resistance / result.vias.resistance, 1.5);
});

test('losses account for copper temperature, length, parallel barrels and series connection', () => {
  const input = { ...defaults, ambient: field(0, '°C'), rise: field(20, '°C') };
  const result = calculate(input);
  close(result.trace.resistance, 50 / (58 * result.area));
  close(result.vias.resistance, 1.6 / (58 * result.single * 3));
  close(result.path.drop, (result.trace.resistance + result.vias.resistance) * 3);
  close(result.path.power, result.path.drop * 3);
  const hotter = calculate({ ...input, ambient: field(10, '°C'), depth: field(3.2, 'mm') });
  close(hotter.trace.power / result.trace.power, 1.0393);
  close(hotter.vias.power / result.vias.power, 2 * 1.0393);
  assert.equal(hotter.width, result.width);
});

test('custom thickness and diameter stay visible in comparisons with correct current basis', () => {
  const result = calculate({ ...defaults, copper: field(41, 'μm'), diameter: field(0.28, 'mm') });
  for (const via of [false, true]) {
    const rows = comparison(result, via);
    assert.equal(rows.length, 6);
    const row = rows.find(r => r.selected);
    close(row.required, via ? result.required : result.width);
    close(row.current, via ? result.equivalent : result.current);
    assert.ok(rows.every((r, i) => !i || r.current > rows[i-1].current));
  }
});

test('rejects invalid dimensions, fractional counts, non-finite inputs and extreme outputs', () => {
  for (const [key, value] of [['current', ''], ['rise', 0], ['count', 0.5], ['count', 0], ['depth', -1],
    ['diameter', '1e999'], ['current', '1e80'], ['plating', '1e-90'], ['ambient', -300], ['copper', 'oops']]) {
    const r = calculate({ ...defaults, [key]: field(value, defaults[key].unit) });
    assert.ok(r.error, key);
    assert.equal(r.width, undefined);
  }
});
