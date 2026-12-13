const radians = Math.PI / 180;
export const KNEE = 37;
export const ANKLE = 68;
const shin = ANKLE - KNEE;
const safeAcos = value => Math.acos(Math.max(-1, Math.min(1, value)));

// A critically damped blend keeps its current position AND velocity on interruption.
export function blend(rate) {
  let value = 0;
  let velocity = 0;
  return (target, dt, instant) => {
    if (instant) { value = target; velocity = 0; return value; }
    const error = value - target;
    const c = velocity + rate * error;
    const decay = Math.exp(-rate * dt);
    value = target + (error + c * dt) * decay;
    velocity = (velocity - rate * c * dt) * decay;
    return value;
  };
}

export function phase(value, start, end) {
  const u = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return u * u * (3 - 2 * u);
}

// Transfer weight to one foot before releasing the other. All channels share
// the same reversible progress so an interrupted crouch retraces its arc.
export function seatMotion(progress) {
  const bend = phase(progress, .07, .56);
  const settle = phase(progress, .49, .94);
  const lap = phase(progress, .59, .97);
  const left = phase(progress, .25, .62);
  const right = phase(progress, .52, .88);
  const lean = phase(progress, .02, .46) * (1 - phase(progress, .65, .96));
  const rock = Math.sin(Math.PI * left) - Math.sin(Math.PI * right);
  const weight = 9 * rock;
  const drop = 30 * bend + 26 * settle + 3 * Math.sin(Math.PI * settle);
  return { drop, lap, lean, weight, left, right, fold: drop / 56 };
}

// Solve the hip and knee around the planted ankle as the hip sinks toward the floor.
export function foldedLeg(drop, inward) {
  const y = ANKLE - drop;
  const reach = Math.hypot(inward, y);
  const hip = safeAcos((KNEE*KNEE + reach*reach - shin*shin) / (2*KNEE*reach));
  const bend = safeAcos((reach*reach - KNEE*KNEE - shin*shin) / (2*KNEE*shin));
  return { hip: (hip - Math.atan2(inward, y)) / radians, knee: -bend / radians };
}

export function anklePosition(hip, lowerLeg) {
  return {
    x: -KNEE * Math.sin(hip * radians) - shin * Math.sin(lowerLeg * radians),
    y: KNEE * Math.cos(hip * radians) + shin * Math.cos(lowerLeg * radians),
  };
}
