// Internal dimensions are in mm, areas in mm², currents in A and temperatures in °C.
const mil = 0.0254;
const oz = 0.035; // Nominal copper thickness, not a guarantee of finished thickness.
const lengths = { mm: 1, mil };
export const fields = {
  current: { label: '目标电流', units: { A: 1, mA: 0.001 }, initial: '3' },
  width: { label: '走线宽度', units: lengths, initial: '1' },
  copper: { label: '走线铜厚', units: { oz, 'μm': 0.001, mil }, initial: '1' },
  rise: { label: '允许温升', units: { '°C': 1 }, initial: '10' },
  length: { label: '走线长度', units: lengths, initial: '50' },
  diameter: { label: '成品孔径', units: lengths, initial: '0.3' },
  plating: { label: '孔壁铜厚', units: { 'μm': 0.001, mil }, initial: '20' },
  count: { label: '并联孔数', units: { 个: 1 }, initial: '3' },
  depth: { label: '过孔长度', units: lengths, initial: '1.6' },
  ambient: { label: '环境温度', units: { '°C': 1 }, initial: '25' },
};
export const defaults = Object.fromEntries(Object.entries(fields).map(([key, field]) =>
  [key, { value: field.initial, unit: Object.keys(field.units)[0] }]));

export function readField(key, field) {
  const raw = field.value.trim();
  if (!/^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw)) return null;
  const value = Number(raw) * fields[key].units[field.unit];
  if (!Number.isFinite(value)) return null;
  if (key === 'ambient') return value >= -100 && value <= 250 ? value : null;
  if (key === 'count') return Number.isSafeInteger(value) && value >= 1 ? value : null;
  return value > 0 ? value : null;
}

export function inUnit(key, value, unit) {
  return { value: String(Number((value / fields[key].units[unit]).toPrecision(13))), unit };
}

export function format(value, precision = 4) {
  return String(Number(value.toPrecision(precision)));
}

// IPC-2221 trace chart fit. The exponents require area in square mils.
export function traceCurrent(area, rise, inner) {
  return (inner ? 0.024 : 0.048) * rise ** 0.44 * (area / mil ** 2) ** 0.725;
}

export function viaSection(diameter, plating) {
  // Annulus with finished ID d and outside diameter d + 2p.
  return Math.PI * plating * (diameter + plating);
}

export function viaCount(area, single) {
  const ratio = area / single;
  // Avoid adding a via for round-off at exact integer ratios after unit conversion.
  return Math.max(1, Math.ceil(ratio - 1e-12 * ratio));
}

function losses(resistance, current) {
  // mΩ, mV and mW
  return { resistance, drop: resistance * current, power: resistance * current ** 2 };
}

export function calculate(input, mode = 'width', inner = false) {
  const values = {};
  for (const key of Object.keys(fields)) {
    if (key === mode) continue;
    const value = readField(key, input[key]);
    if (value === null) {
      if (key === 'ambient') return { error: '环境温度请输入 −100 至 250 °C 之间的数值。' };
      if (key === 'count') return { error: '并联孔数请输入大于 0 的整数。' };
      return { error: '请填写大于 0 的' + fields[key].label + '。' };
    }
    values[key] = value;
  }
  const { rise, diameter, plating, depth, length, count, ambient } = values;
  let { current, width, copper } = values;
  const area = mode === 'current' ? width * copper :
    mil ** 2 * (current / ((inner ? 0.024 : 0.048) * rise ** 0.44)) ** (1 / 0.725);
  if (mode === 'current') current = traceCurrent(area, rise, inner);
  if (mode === 'width') width = area / copper;
  if (mode === 'copper') copper = area / width;

  const single = viaSection(diameter, plating);
  const total = single * count;
  const required = viaCount(area, single);
  const temperature = ambient + rise;
  // ρ20 = 1/58 Ω·mm²/m. With length in mm this gives resistance in mΩ.
  const rho = (1 + 0.00393 * (temperature - 20)) / 58;
  const trace = losses(rho * length / area, current);
  const vias = losses(rho * depth / total, current);
  const path = losses(trace.resistance + vias.resistance, current);
  const singleEquivalent = traceCurrent(single, rise, inner);
  const equivalent = traceCurrent(total, rise, inner);
  const minDiameter = Math.max(0, area / (Math.PI * plating * count) - plating);
  const perVia = current / count;
  const results = [area, single, total, width, copper, current, equivalent, perVia,
    ...Object.values(trace), ...Object.values(vias), ...Object.values(path)];
  if (!Number.isSafeInteger(required) || !Number.isFinite(minDiameter) ||
      results.some(value => !Number.isFinite(value) || value <= 0 || value > 1e15 || value < 1e-15)) {
    return { error: '数值超出计算范围，请检查参数和单位。' };
  }
  return { ...values, inner, area, width, copper, current, single, total, required,
    temperature, trace, vias, path, singleEquivalent, equivalent, minDiameter, perVia };
}

export function comparison(result, via) {
  const { area, width, rise, inner, plating, count, diameter, copper } = result;
  const selected = via ? diameter : copper / oz;
  const sizes = via ? [0.2, 0.25, 0.3, 0.4, 0.5] : [0.5, 1, 1.5, 2, 3];
  const match = sizes.find(size => Math.abs(size - selected) < 1e-10);
  if (!match) sizes.push(selected);
  return sizes.sort((a, b) => a - b).map(size => {
    const section = via ? viaSection(size, plating) : size * oz * width;
    return {
      size, selected: size === (match ?? selected),
      detail: via ? section : size * oz * 1000,
      required: via ? viaCount(area, section) : area / (size * oz),
      current: traceCurrent(section * (via ? count : 1), rise, inner),
    };
  });
}
