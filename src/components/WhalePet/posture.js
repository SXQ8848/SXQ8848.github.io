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
