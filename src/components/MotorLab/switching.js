import { motors, sample } from './motion.js';

export const dcMotor = kind => kind === 'brushed' || kind === 'coreless';
export const sinusoidal = kind => !dcMotor(kind) && kind !== 'stepper' && kind !== 'bldc';
export const names = ['正转', '反转', '滑行', '制动'];
export const initial = { t: 0, play: false, rate: 1, mode: 0, decay: false, slot: -1, us:null, focus:-1, inspect:false,
  strategy:0, fastPercent:50 };
export const direction = i => Math.abs(i) < 1e-8 ? 0 : Math.sign(i);

export function advance(kind, t, delta) {
  const steps = motors[kind][2];
  const n = t * steps;
  const target = delta > 0 ? Math.floor(n + 1e-8) + 1 : Math.ceil(n - 1e-8) - 1;
  return ((target % steps + steps) % steps) / steps;
}

// Symmetric, centre-aligned PWM. For illustration assume a sinusoidal voltage
// command in phase with current, plus common mode injection. These are NOT
// estimated gate states from measured current. Merge the mirrored half-period.
export function pwm(currents) {
  const center = (Math.max(...currents) + Math.min(...currents)) / 2;
  const duty = currents.map(i => .5 + .43 * (i - center));
  const order = [0,1,2].sort((a,b) => duty[b] - duty[a]);
  const cuts = [1, ...order.map(k=>duty[k]), 0];
  return cuts.slice(1).map((end,k) => ({
    width: cuts[k] - end,
    bits: duty.map((_,i)=>order.indexOf(i) < k ? '1' : '0').join(''),
  }));
}

// Gates and currents are independent. '+' selects the top switch and '−'
// selects the bottom switch. Positive current flows from bridge to winding.
export function legs(pattern, currents) {
  return [...pattern].map((gate,k) => ({
    gate, i: currents[k], q: gate === 'Z' ? null : 2*k + (gate === '+' ? 1 : 2),
  }));
}

export function frame(kind, control) {
  const {t, mode, decay, slot} = control;
  const state = sample(kind,t);
  if (dcMotor(kind)) {
    // The brushes reverse a rotor coil. They do not reverse the supply leads.
    const i = [1,-1,0,-1][mode];
    const pattern = mode === 2 ? 'ZZ' : decay || mode === 3 ? '--' : mode === 1 ? '-+' : '+-';
    return {state:{...state, current:state.current*i, polarity:pattern.replaceAll('-','−')}, legs:legs(pattern,[i,-i]),
      info: mode===2 ? '电流已衰减，四管关断' : mode===3 ? '正转制动，反电动势维持环流'
        : decay ? '下管续流' : names[mode]+'驱动'};
  }
  if (kind==='stepper') {
    const pattern = state.currents.map(i=>!direction(i)?'ZZ':decay?'--':i>0?'+-':'-+').join('');
    return {state, legs:legs(pattern,state.currents.flatMap(i=>[i,-i])),
      info:['A+','B+','A−','B−'][state.phase]+(decay?' 续流':' 励磁')};
  }
  if (kind==='bldc') {
    const pattern = decay ? state.pattern.replace('+','-') : state.pattern;
    return {state, legs:legs(pattern,state.currents), info:'第 '+(state.sector+1)+' 步'+(decay?' 续流':''),
      floating:'UVW'[pattern.indexOf('Z')]};
  }
  const slots=pwm(state.currents);
  const main=slots[1].width >= slots[2].width ? 1 : 2;
  const active=slot>=0 && slots[slot].width>1e-8 ? slot : slots[main].width>1e-8 ? main : 0;
  const {bits}=slots[active];
  const pattern=[...bits].map(bit=>bit==='1'?'+':'-').join('');
  return {state,legs:legs(pattern,state.currents),slots,active,
    info:bits+(active===0 || active===3 ? ' 零矢量' : ' 有效矢量')};
}
