// Each entry describes the upper (+), lower (−), or floating (Z) state per leg.
export const commutation = ['+-Z', '+Z-', 'Z+-', '-+Z', '-Z+', 'Z-+'];
export const wheelFields = [
  ['mass', '整机总质量', 'kg'],
  ['radius', '驱动轮半径', 'mm'],
  ['speed', '目标车速', 'm/s'],
  ['grade', '坡角', '°'],
  ['accel', '前进加速度', 'm/s²'],
  ['rolling', '滚阻系数', '无量纲'],
  ['ratio', '减速比', '比值'],
  ['efficiency', '传动效率', '%'],
];
export const examples = [
  { mass: '4', radius: '35', speed: '0.3', grade: '3', accel: '0.4', rolling: '0.04', ratio: '40', efficiency: '70' },
  { mass: '80', radius: '75', speed: '1.2', grade: '5', accel: '0.4', rolling: '0.03', ratio: '20', efficiency: '80' },
];

export function drivePoint(input) {
  const numbers = {};
  for (const [key, label] of wheelFields) {
    const text = String(input[key]).trim();
    const value = Number(text);
    if (!/^(?:\d+\.?\d*|\.\d+)$/.test(text) || !Number.isFinite(value)) {
      return { error: '请填写有效的' + label + '。' };
    }
    if (value === 0 && ['mass', 'radius', 'ratio', 'efficiency'].includes(key)) {
      return { error: label + '应大于零。' };
    }
    numbers[key] = value;
  }
  const { mass, radius, speed, grade, accel, rolling, ratio, efficiency } = numbers;
  if (grade >= 90) return { error: '上坡角度应小于 90°，请勿输入坡度百分比。' };
  if (efficiency > 100) return { error: '传动效率不能超过 100%。' };
  const theta = grade * Math.PI / 180;
  const force = mass * (accel + 9.81 * (Math.sin(theta) + rolling * Math.cos(theta)));
  const wheelTorque = force * (radius / 1000) / 2;
  const wheelRpm = 60 * speed / (2 * Math.PI * radius / 1000);
  const torque = wheelTorque / (ratio * efficiency / 100);
  const rpm = wheelRpm * ratio;
  const power = torque * rpm * Math.PI / 30;
  return { force, wheelTorque, wheelRpm, torque, rpm, power };
}
