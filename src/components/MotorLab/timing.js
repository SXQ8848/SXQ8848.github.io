import {dcMotor, direction, frame, sinusoidal} from './switching.js';
import {motors, sample} from './motion.js';
import {dcCycle} from './brushedDecay.js';

// Teaching example, in microseconds. One period is viewed at a fixed rotor
// position. The carrier and the mechanical clock are slowed independently.
export const period = 50;
export const blank = 1;
const unique = xs => [...new Set(xs.map(x=>+x.toFixed(8)))].sort((a,b)=>a-b);
const sign = direction;
const sum = xs=>xs.reduce((a,b)=>a+b,0);

function commands(kind, control, base) {
  return base.legs.map((leg,k)=>{
    if(dcMotor(kind) && control.mode>=2) return {fixed:leg.gate};
    if(!base.slots && sign(leg.i)<=0) return {fixed:leg.gate};
    const duty=base.slots ? sum(base.slots.map(s=>s.bits[k]==='1'?s.width:0)) : .60;
    const rise=period*(1-duty)/2;
    return {rise, fall:period-rise};
  });
}

function switchAt(cmd,us) {
  if(cmd.fixed) return cmd.fixed;
  if(us<cmd.rise || us>=cmd.fall+blank) return '-';
  if(us>=cmd.rise+blank && us<cmd.fall) return '+';
  return 'D';
}

// Positive phase current leaves the bridge. With both MOSFETs off it enters
// the switch node via the low-side diode. Negative current takes the high side.
function route(gate,i) {
  return gate==='D' || gate==='F' ? (sign(i)>0?'-':sign(i)<0?'+':'Z') : gate;
}

function voltage(gates, currents) {
  const v=gates.map((g,k)=>route(g,currents[k])==='+'?1:0);
  if(v.length===3) {
    const joined=v.filter((_,k)=>gates[k]!=='Z');
    const neutral=sum(joined)/joined.length;
    return v.map((u,k)=>gates[k]==='Z'?0:u-neutral);
  }
  return v.filter((_,k)=>k%2===0).map((u,k)=>u-v[2*k+1]);
}

// Integrate (v - mean(v)) / L over each constant-voltage interval.
// Periodic ripple is centred on the normalized current reference. One common
// scale preserves the star-point current sum and continuous conduction.
function currentsInPeriod(intervals,reference) {
  const mean=reference.map((_,k)=>sum(intervals.map(p=>p.v[k]*p.dt/period)));
  let i=reference.map(()=>0);
  const points=[{us:0,y:i}];
  for(const part of intervals) {
    i=i.map((n,k)=>n+(part.v[k]-mean[k])*part.dt/period);
    points.push({us:part.end,y:i});
  }
  const avg=reference.map((_,k)=>sum(intervals.map((p,n)=>
    (points[n].y[k]+points[n+1].y[k])*.5*p.dt/period)));
  let scale=.55;
  for(const point of points) point.y.forEach((value,k)=>{
    if(Math.abs(value-avg[k])>1e-8 && sign(reference[k]))
      scale=Math.min(scale,.85*Math.abs(reference[k]/(value-avg[k])));
  });
  // Keep an exactly unenergized winding at zero. Redistribute small common
  // mode residuals only between conducting phases, never through the open leg.
  const active=reference.filter(sign).length;
  for(const point of points) {
    const ac=point.y.map((v,k)=>sign(reference[k])?scale*(v-avg[k]):0);
    const residual=reference.length===3 && active ? sum(ac)/active : 0;
    point.y=reference.map((value,k)=>sign(value)?value+ac[k]-residual:0);
  }
  return points;
}

export function cycleAt(kind, control) {
  const base=frame(kind,control);
  if(dcMotor(kind) && control.mode<2) {
    const model=dcCycle(kind,control,period,blank);
    return {...model,base,startUs:control.decay?model.dc.fall+1.5:25};
  }
  const commandsByLeg=commands(kind,control,base);
  const edges=unique(commandsByLeg.flatMap(c=>c.fixed?[]:[c.rise,c.fall]));
  const cuts=unique([0,...edges,...edges.map(x=>x+blank),period]);
  const reference=base.legs.map(l=>l.i);
  const winding=reference.length===3?reference:reference.filter((_,k)=>k%2===0);
  const intervals=cuts.slice(1).map((end,k)=>{
    const start=cuts[k];
    const gates=commandsByLeg.map(c=>switchAt(c,(end+start)/2));
    return {start,end,dt:end-start,gates,v:voltage(gates,reference)};
  });
  const points=currentsInPeriod(intervals,winding);
  const windows=base.slots?.map(({bits})=>intervals.find(p=>p.gates.map(g=>g==='+'?'1':g==='-'?'0':'x').join('')===bits));
  const defaultWindow=windows && (windows[base.active] || windows[1] || windows[2] || windows[0]);
  const startUs=defaultWindow?(defaultWindow.start+defaultWindow.end)/2:control.decay?4:25;
  return {base,edges,intervals,points,commandsByLeg,windows,startUs};
}

export function timedFrame(kind,control) {
  const cycle=cycleAt(kind,control);
  const {base,intervals,points,startUs}=cycle;
  const us=control.us??startUs;
  const n=intervals.findIndex(p=>us<p.end || p.end===period);
  const part=intervals[n];
  const fraction=(us-part.start)/part.dt;
  const winding=cycle.dc?[cycle.dc.sample(part,us-part.start)]:
    points[n].y.map((v,k)=>v+fraction*(points[n+1].y[k]-v));
  const values=winding.length===3?winding:winding.flatMap(i=>[i,-i]);
  const legs=part.gates.map((g,k)=>{
    const i=values[k];
    const path=route(g,i);
    const id=path==='Z'?null:2*k+(path==='+'?1:2);
    const off=g==='D'||g==='F';
    return {gate:g,path,i,q:off?null:id,diode:off?id:null};
  });
  const dead=legs.some(l=>l.gate==='D');
  const fast=legs.some(l=>l.gate==='F');
  const coast=fast && !sign(winding[0]);
  const decay=fast || (!dead && !legs.some(l=>l.gate==='+') && legs.some(l=>l.gate==='-'));
  const bits=part.gates.map(g=>g==='+'?'1':'0').join('');
  const active=dead?-1:base.slots?.findIndex(s=>s.bits===bits);
  const info=coast?'电流已归零':fast?'快续流':dead?'死区':base.slots?bits+((active===0||active===3)?' 续流':' 有效矢量'):
    control.mode>=2?base.info:kind==='bldc'?'第 '+(base.state.sector+1)+' 步'+(decay?' 续流':''):
    kind==='stepper'?['A+','B+','A−','B−'][base.state.phase]+(decay?' 续流':' 励磁'):
    decay?'慢续流':control.mode===1?'反转驱动':'正转驱动';
  const state=dcMotor(kind)?{...base.state,current:sign(winding[0])?base.state.current:0,
    polarity:legs.map(l=>l.path==='-'?'−':l.path).join('')}:
    {...base.state,currents:winding};
  const voltage=cycle.dc ? (coast?0:part.v[0]*cycle.dc.vm) : undefined;
  return {...base,state,legs,info,active,dead,decay,fast,coast,voltage,us,cycle,winding};
}

export function overviewPosition(kind,t) {
  if(dcMotor(kind) || kind==='linear')return t;
  const factor=kind==='stepper'?50:motors[kind][1];
  return t*factor%1;
}

export function overview(kind,mode) {
  const factor=kind==='linear'?1:kind==='stepper'?50:motors[kind][1];
  const discrete=!sinusoidal(kind);
  const points=[];
  for(let k=0;k<=240;k++){
    const x=k/240;
    const state=sample(kind,x/factor);
    const y=dcMotor(kind)?[state.current*[1,-1,0,-1][mode]]:state.currents;
    if(k && discrete) points.push({x,y:points.at(-1).y});
    points.push({x,y});
  }
  return points;
}
