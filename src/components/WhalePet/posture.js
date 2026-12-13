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

// In the front view the knees travel towards the viewer, under the hem.
// Lower the hips over planted feet before rolling the heels forward, then
// transfer the weight onto the seat. Reverse the same path to stand up.
export function seatMotion(progress) {
  const bend = phase(progress, .06, .59);
  const settle = phase(progress, .48, .91);
  const lap = phase(progress, .59, .97);
  const brace = phase(progress, .29, .65) * (1 - phase(progress, .69, .94));
  const handsInLap = phase(progress, .72, .96);
  const left = phase(progress, .36, .78);
  const right = phase(progress, .46, .87);
  const lean = phase(progress, .02, .46) * (1 - phase(progress, .65, .96));
  const weight = 6 * (Math.sin(Math.PI * left) - Math.sin(Math.PI * right));
  const drop = 36 * bend + 22 * settle + 3 * Math.sin(Math.PI * settle);
  return { drop, lap, lean, weight, left, right, brace, handsInLap, fold: drop / 58 };
}
