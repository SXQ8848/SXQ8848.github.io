import { commutation } from './design.js';

export const motors = {
  brushed:   ['直流有刷电机', 1, 4],
  bldc:      ['无刷直流电机', 1, 6],
  pmsm:      ['永磁同步电机', 2, 24],
  stepper:   ['步进电机', 50, 200],
  coreless:  ['空心杯电机', 1, 4],
  frameless: ['无框力矩电机', 4, 48],
  hub:       ['轮毂电机', 5, 60],
  linear:    ['直线电机', 0, 24],
};

const cos = degrees => Math.cos(degrees * Math.PI / 180);
const cycle = degrees => (degrees % 360 + 360) % 360;
const phaseCurrents = angle => [cos(angle), cos(angle - 120), cos(angle + 120)];

// t is one mechanical revolution or one complete out-and-back stroke.
// Electrical quantities are normalized, not a time-domain model of the driver.
export function sample(kind, t) {
  const [, pairs, steps] = motors[kind];
  const angle = t * 360;
  if (kind === 'brushed' || kind === 'coreless') {
    const current = Math.abs(cos(angle)) < 0.035 ? 0 : Math.sign(cos(angle));
    return { angle, current };
  }
  if (kind === 'stepper') {
    const step = Math.floor(t * steps + 1e-9);
    const f = Math.max(0, Math.min(1, (t * steps - step - 0.3) / 0.7));
    const rotor = (step + f * f * (3 - 2 * f)) * 1.8;
    const phase = (step + (f > 0 ? 1 : 0)) % 4;
    return { angle: rotor, step, phase, currents: [cos(phase * 90), cos(phase * 90 - 90)] };
  }
  if (kind === 'linear') {
    const offset = -120 * cos(angle);
    // Two pole pitches (120 drawing units) correspond to one electrical cycle.
    const electrical = cycle(offset * 3);
    const drive = cos(angle) * 0.65 + cos(angle - 90) * 0.35;
    return { offset, electrical, drive, currents: phaseCurrents(electrical + 90).map(i => i * drive) };
  }
  const electrical = cycle(pairs * angle);
  if (kind === 'bldc') {
    const sector = Math.floor(electrical / 60) % 6;
    const pattern = commutation[sector];
    // U+ V− points to −30°. At the middle of a sector it leads the rotor by 90°.
    return { angle: angle - 150, electrical, sector, pattern, field: sector * 60 - 30,
      currents: [...pattern].map(mark => mark === 'Z' ? 0 : mark === '+' ? 1 : -1) };
  }
  return { angle, electrical, field: electrical + 90, currents: phaseCurrents(electrical + 90) };
}
