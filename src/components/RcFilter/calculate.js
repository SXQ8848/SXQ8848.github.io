// All calculations use SI values. The editor retains the selected unit and raw input.
export const units = {
  r: { 'mΩ': 1e-3, 'Ω': 1, 'kΩ': 1e3, 'MΩ': 1e6 },
  c: { fF: 1e-15, pF: 1e-12, nF: 1e-9, 'μF': 1e-6, mF: 1e-3, F: 1 },
  f: { mHz: 1e-3, Hz: 1, kHz: 1e3, MHz: 1e6, GHz: 1e9 },
  t: { fs: 1e-15, ps: 1e-12, ns: 1e-9, 'μs': 1e-6, ms: 1e-3, s: 1 },
};

export const labels = { r: '电阻', c: '电容', f: '截止频率', t: '截止周期' };
export const defaults = {
  r: { value: '10', unit: 'kΩ' },
  c: { value: '100', unit: 'nF' },
  f: { value: '1', unit: 'kHz' },
  t: { value: '1', unit: 'ms' },
};

export function parseField(key, field) {
  const raw = field.value.trim();
  if (!/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw)) return null;
  const value = Number(raw) * units[key][field.unit];
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function scale(key, value, digits = 6) {
  const options = Object.entries(units[key]);
  const [unit, factor] = options.filter(([, step]) => value >= step * (1 - 1e-12)).pop() || options[0];
  const ratio = value / factor;
  const rounded = Number(ratio.toPrecision(digits));
  const text = rounded >= 1e6 || rounded < 0.001 ? rounded.toExponential() : String(rounded);
  return { value: text, unit };
}

export function display(key, value, digits) {
  const field = scale(key, value, digits);
  return field.value + ' ' + field.unit;
}

const circle = 2 * Math.PI;
const e24 = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91];

function standardValues(minPower, maxPower) {
  const values = [];
  for (let power = minPower; power < maxPower; power++) {
    for (const base of e24) values.push(base * 10 ** (power - 1));
  }
  values.push(10 ** maxPower);
  return values;
}

const resistors = standardValues(1, 7);
const capacitors = standardValues(-12, -4);

function recommend(target, value) {
  const tau = (target === 't' ? value : 1 / value) / circle;
  if (tau < 1e-11 * (1 - 1e-12) || tau > 1e3 * (1 + 1e-12)) return null;
  let best;
  for (const r of resistors) {
    // For each R only the two capacitances bracketing the ideal C can win.
    const upper = capacitors.findIndex(c => c >= tau / r);
    const end = upper === -1 ? capacitors.length - 1 : upper;
    for (let i = Math.max(0, end - 1); i <= end; i++) {
      const c = capacitors[i];
      const period = circle * r * c;
      const delta = (target === 't' ? period : 1 / period) / value - 1;
      const error = Math.abs(delta);
      const distance = Math.abs(Math.log10(r / 1e4));
      if (!best || error < best.error - 1e-12 ||
          (Math.abs(error - best.error) <= 1e-12 && distance < best.distance)) {
        best = { r, c, delta, error, distance };
      }
    }
  }
  return best;
}

export function inputs(mode, target) {
  if (mode === 'rc') return ['r', 'c'];
  if (mode === 'standard') return [target];
  return [mode === 'r' ? 'c' : 'r', target];
}

export function calculate(fields, mode = 'rc', target = 'f') {
  const values = {};
  for (const key of inputs(mode, target)) {
    const value = parseField(key, fields[key]);
    if (!value) return { invalid: key, error: '请输入大于 0 的' + labels[key] + '值。' };
    values[key] = value;
  }

  let { r, c } = values;
  let delta;
  if (mode === 'standard') {
    const pair = recommend(target, values[target]);
    if (!pair) return { error: '目标超出当前 E24 选型范围，请调整频率或周期。' };
    ({ r, c, delta } = pair);
  } else if (mode !== 'rc') {
    const tau = (target === 't' ? values.t : 1 / values.f) / circle;
    if (mode === 'r') r = tau / c;
    else c = tau / r;
  }
  const tau = r * c;
  const t = circle * tau;
  const f = 1 / t;
  if (![r, c, f, t, tau].every(n => Number.isFinite(n) && n > 0) || f * 100 === Infinity || f / 100 === 0) {
    return { error: '数值超出计算范围，请检查单位和输入。' };
  }
  return { r, c, f, t, tau, delta };
}

// log10(f/fc) gives a symmetric logarithmic sweep around the cutoff.
export function response(highpass, decades) {
  const ratio = 10 ** decades;
  const gain = -10 * Math.log10(1 + (highpass ? 1 / ratio ** 2 : ratio ** 2));
  const phase = (highpass ? 90 : 0) - Math.atan(ratio) * 180 / Math.PI;
  return { gain, phase };
}
