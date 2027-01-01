// Low-speed, ideal-bridge examples. Time in µs, L in µH, current in A.
// E ≈ 0. Each voltage plateau is solved exactly, including zero-current coast.
const motors = {
  brushed:  {vm:12, r:6,  l:600, range:1.5},
  coreless: {vm:6,  r:12, l:120, range:.5},
};

export const strategies = ['慢续流','快续流','混合续流'];
const cache = new Map();

// Compare with identical current at turn-off, independently of each
// strategy's steady-state PWM operating point.
export function afterTurnOff(dc,elapsed,fastUs) {
  const initial=dc.vm===12?1:.4;
  const tau=dc.l/dc.r;
  const fast=Math.min(fastUs,elapsed);
  const left=Math.max(0,(initial+dc.vm/dc.r)*Math.exp(-fast/tau)-dc.vm/dc.r);
  return left*Math.exp(-(elapsed-fast)/tau);
}

export function dcCycle(kind,control,period,blank) {
  const strategy=control.strategy??0;
  const share=strategy===2?(control.fastPercent??50):strategy*100;
  const key=[kind,control.mode,share,period,blank].join('/');
  if(cache.has(key)) return cache.get(key);
  const {vm,r,l,range}=motors[kind];
  const tau=l/r;
  const sign=control.mode===1?-1:1;
  const rise=period*.2, fall=period*.8, off=period-fall+rise;
  const fastUs=off*share/100;
  const handoff=(fall+fastUs)%period;

  // F = deliberately high impedance for decay, D = commutation blanking.
  // In PWM mode 00 turns the whole bridge off. No complementary gate
  // transition is needed at a drive/coast edge.
  function command(us) {
    if(us>=rise && us<fall) {
      if(strategy!==1 && us<rise+blank) return 'D-';
      return '+-';
    }
    if((us+period-fall)%period<fastUs) return 'FF';
    if(strategy===0 && us>=fall && us<fall+blank) return 'D-';
    return '--';
  }
  const edges=[rise,fall];
  if(strategy===2) edges.push(handoff);
  edges.sort((a,b)=>a-b);
  const cuts=[0,period,...edges];
  if(strategy!==1)cuts.push(rise+blank);
  if(strategy===0)cuts.push(fall+blank);
  const boundaries=[...new Set(cuts)].sort((a,b)=>a-b);
  const intervals=boundaries.slice(1).map((end,k)=>{
    const start=boundaries[k],pattern=command((start+end)/2);
    const gates=[...pattern];
    if(sign<0)gates.reverse();
    const level=pattern==='FF'?-1:pattern==='+-'?1:0;
    return {start,end,dt:end-start,gates,level, v:[level*sign]};
  });

  const evolve=(i,target,dt)=>Math.max(0,target+(i-target)*Math.exp(-dt/tau));
  // One pass without clipping is affine. Its fixed point is periodic in
  // continuous conduction. If a diode stops conducting, restart there at 0.
  let residual=0;
  for(const p of intervals) {
    p.target=p.level*vm/r;
    residual=p.target+(residual-p.target)*Math.exp(-p.dt/tau);
  }
  let current=residual/(1-Math.exp(-period/tau));
  function pass() {
    for(const p of intervals){
      p.initial=current;
      p.conduct=p.level<0?Math.min(p.dt,tau*Math.log1p(Math.max(0,current)*r/vm)):p.dt;
      current=evolve(current,p.target,p.dt);
      p.final=current;
    }
  }
  pass();
  if(Math.abs(intervals[0].initial-current)>1e-10)pass();
  const mean=sign*intervals.reduce((sum,p)=>sum+p.target*p.conduct+tau*(p.initial-p.final),0)/period;
  const sample=(p,dt)=>sign*evolve(p.initial,p.target,dt);
  const points=[{us:0,y:[sign*current]}];
  const trace=[...points];
  for(const p of intervals) {
    // Render curved RL sections separately from the exact breakpoints.
    for(let dt=1;dt<p.dt;dt++)trace.push({us:p.start+dt,y:[sample(p,dt)]});
    if(p.conduct>0 && p.conduct<p.dt)trace.push({us:p.start+p.conduct,y:[0]});
    points.push({us:p.end,y:[sign*p.final]});
    trace.push(points.at(-1));
  }
  trace.sort((a,b)=>a.us-b.us);
  const commandsByLeg=[{rise,fall},strategy===0?{fixed:'-'}:{rise,fall}];
  if(sign<0)commandsByLeg.reverse();
  const cycle={edges,intervals,commandsByLeg,points,
    dc:{vm,r,l,range,mean,sample,trace,sign,fastUs,off,fall,handoff,strategy}};
  cache.set(key,cycle);
  return cycle;
}
