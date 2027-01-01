import React from 'react';
import {dcMotor, direction} from './switching';
import s from './motorAtlas.module.css';

const total = (items,gate) => items.reduce((sum,l)=>sum+(!gate || l.path===gate ? l.i : 0),0);

// Draw every path in its reference direction. The sign reverses both the
// stationary arrows and the travelling dashes, including on the shared rails.
export function Trace({d,i,arrow,tone}) {
  const sign=direction(i);
  const color=tone || (sign>0?'var(--out)':sign<0?'var(--in)':'var(--idle)');
  return <g data-flow={sign} fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} stroke={color} strokeWidth={sign?4:2}/>
    {sign!==0 && <>
      <path className={s.pulse} d={d} stroke="var(--paper)" strokeWidth="2.1"
        strokeDasharray="3 15" style={{animationDirection:sign>0?'normal':'reverse'}}/>
      {arrow && <path d="M-7 -6L7 0L-7 6Z" fill={color}
        transform={'translate('+arrow[0]+' '+arrow[1]+') rotate('+(arrow[2]+(sign<0?180:0))+')'}/>}
    </>}
  </g>;
}

function Label({x,y,children,align='middle',small=false,tone}) {
  return <text x={x} y={y} fill={tone||'var(--ink)'} fontSize={small?16:20} textAnchor={align}>{children}</text>;
}

function Fet({x,y,leg,index,lower=false,detail=false}) {
  const id=2*index+(lower?2:1);
  const on=leg.q===id;
  const diode=leg.diode===id;
  const i=on?(lower?-leg.i:leg.i):0;
  const color=on?'var(--accent)':'var(--idle)';
  const tone=direction(leg.i)<0?'var(--in)':'var(--out)';
  const p='ABC'[index];
  return <g transform={'translate('+x+' '+y+')'} data-q={id} data-on={on} data-diode={diode} data-down={direction(i)}>
    <g stroke={color} strokeWidth={on?2.8:2} fill="none">
      <path d="M0 -29V-14H-12M-12 14H0V29M-13 -19v10m0 4v10m0 4v10M-20 -18v36M-20 0H-36M-13 0H0V14"/>
      <path d="M-12 0l8 -4v8Z" fill={color}/>
      {detail && <path d="M-36 -5h-24v10h24ZM-60 0H-70"/>}
    </g>
    {detail && <>
      <Label x={-48} y={-12} small>{'RG'+id}</Label>
      <Label x={-73} y={6} small align="end">{'G'+(lower?'L':'H')+p}</Label>
    </>}
    <circle cx="-35" r={on?4:2.4} fill={color}/>
    {on && <Trace i={i} tone={direction(i)?tone:undefined} d="M0 -29V-14H-13V14H0V29"/>}
    <text className={s.q} x={diode?5:8} y={6} fill={on?'var(--accent)':diode?'var(--dead)':'var(--muted)'} fontSize={20}>Q{id}</text>
    {diode && <g>
      <Trace d="M0 29V23H48V-23H0V-29" i={1} tone="var(--dead)"/>
      <path d="M39 7H57L48 -7ZM38 -7H58" stroke="var(--dead)" fill="var(--dead)" strokeWidth="2"/>
    </g>}
    {on && <path d="M9 12h26" stroke={color} strokeWidth="3"/>}
  </g>;
}

function ThreePhase({legs,detail}) {
  const xs=[117,306,495];
  return <>
    <Label x={6} y={26} align="start">VM</Label>
    <Label x={6} y={271} align="start" small>GND</Label>
    {xs.map((x,k)=>{
      const start=k===0?54:xs[k-1];
      const rest=legs.slice(k);
      return <g key={x}>
        <Trace d={'M'+start+' 20H'+x} i={total(rest,'+')} arrow={[(start+x)/2,20,0]}/>
        <Trace d={'M'+start+' 265H'+x} i={total(rest,'-')} arrow={[(start+x)/2,265,0]}/>
        {k>0 && <Trace d={'M'+(start+77)+' 385H'+(x+77)} i={-total(rest)} arrow={[(start+x)/2+77,385,0]}/>}
      </g>;
    })}
    {legs.map((leg,k)=>{
      const high=leg.path==='+'?leg.i:0;
      const low=leg.path==='-'?-leg.i:0;
      const p='ABC'[k];
      return <g key={k} transform={'translate('+xs[k]+' 0)'}>
        <Trace d="M0 20V47M0 105V133" i={high} arrow={[0,34,90]}/>
        <Fet x={0} y={76} leg={leg} index={k} detail={detail}/>
        <Trace d="M0 133V157M0 215V224M0 250V265" i={low} tone={direction(low)?(low>0?'var(--in)':'var(--out)'):undefined} arrow={[0,145,90]}/>
        <Fet x={0} y={186} leg={leg} index={k} lower detail={detail}/>
        <rect x="-6" y="224" width="12" height="26" fill="none" strokeWidth={direction(low)?3:2}
          stroke={direction(low)?(low>0?'var(--in)':'var(--out)'):'var(--idle)'}/>
        <Label x={14} y={242} align="start" small>{'RS'+(k+1)}</Label>
        {detail && [[133,'SH'],[219,'SP'],[257,'SN']].map(([y,name])=>
          <g key={y}>
            <path d={'M0 '+y+'h-34'} stroke="var(--wire)" strokeWidth="1.6"/>
            <Label x={-38} y={y+5} align="end" small>{name+p}</Label>
            <circle cy={y} r="3.4" fill="var(--wire)"/>
          </g>)}
        <circle cx="77" cy="265" r="7" fill="var(--paper)"/>
        <Trace d="M0 133H77V309a10 10 0 0 1 0 20a10 10 0 0 1 0 20a10 10 0 0 1 0 20V385"
          i={leg.i} arrow={[77,288,90]}/>
        <Label x={49} y={122} tone={leg.gate==='Z'?'var(--muted)':'var(--ink)'}>{'UVW'[k]}{leg.gate==='Z'?' Z':''}</Label>
        <Label x={52} y={347} align="end" small>{'M1·'+'UVW'[k]}</Label>
        {[20,133,265].map(y=><circle key={y} cy={y} r={3.5} fill="var(--wire)"/>)}
        {k===1 && <circle cx="77" cy="385" r="4.3" fill="var(--wire)"/>}
      </g>;
    })}
    <Label x={92} y={391} small>星点 N</Label>
  </>;
}

function HBridge({legs,pair,step}) {
  const right=step?215:318;
  const left=66;
  const mid=(left+right)/2;
  const i=legs[0].i;
  const name=step?'AB'[pair]:'';
  return <g transform={'translate('+(pair*284)+' 0)'}>
    <Label x={3} y={29} small align="start">VM{name}</Label>
    <Label x={3} y={241} small align="start">GND</Label>
    {legs.map((leg,k)=>{
      const x=k?right:left;
      const start=k?left:46;
      const hi=leg.path==='+'?leg.i:0, lo=leg.path==='-'?-leg.i:0;
      return <g key={k}>
        <Trace d={'M'+start+' 24H'+x} i={total(legs.slice(k),'+')} arrow={k?[mid,24,0]:[56,24,0]}/>
        <Trace d={'M'+start+' 236H'+x} i={total(legs.slice(k),'-')} arrow={k?[mid,236,0]:[56,236,0]}/>
        <g transform={'translate('+x+' 0)'}>
          <Trace d="M0 24V48M0 106V130" i={hi} arrow={[0,36,90]}/>
          <Trace d="M0 130V154M0 212V236" i={lo} tone={direction(lo)?(lo>0?'var(--in)':'var(--out)'):undefined} arrow={[0,224,90]}/>
          <Fet x={0} y={77} leg={leg} index={pair*2+k}/>
          <Fet x={0} y={183} leg={leg} index={pair*2+k} lower/>
          {[24,130,236].map(y=><circle key={y} cy={y} r={3.4} fill="var(--wire)"/>)}
        </g>
      </g>;
    })}
    <g transform={'translate('+mid+' 130)'}>
      {step ? <>
        <Trace d="M-74.5 0H-30a10 10 0 0 1 20 0a10 10 0 0 1 20 0a10 10 0 0 1 20 0H74.5"
          i={i} arrow={[-52,0,0]}/>
        <Label y={-20} x={0}>{name} 相</Label>
        <Label y={23} x={-44} small>{name+'1'}</Label>
        <Label y={23} x={44} small>{name+'2'}</Label>
      </> : <>
        <Trace d="M-126 0H-27M27 0H126" i={i} arrow={[-75,0,0]}/>
        <circle r="27" fill="var(--panel)" stroke="var(--wire)" strokeWidth="2"/>
        <Label x={0} y={7}>M1</Label>
        <Label x={-83} y={-14} small>OUT1</Label><Label x={83} y={-14} small>OUT2</Label>
        <Trace d="M39 0H121" i={i} arrow={[79,0,0]}/>
      </>}
    </g>
  </g>;
}

export default function PowerFlow({kind,legs,detail}) {
  const step=kind==='stepper';
  const dc=dcMotor(kind);
  const on=legs.filter(l=>l.q).map(l=>'Q'+l.q).join('、');
  const diodes=legs.filter(l=>l.diode).map(l=>'Q'+l.diode+' 体二极管').join('、');
  return <svg className={s.power} data-power={kind} role="img" aria-label={'功率桥，'+(on?on+' 导通':'栅极均关断')+(diodes?'，'+diodes+' 续流':'')}
    viewBox={step?'-5 0 572 258':dc?'-5 0 392 258':'0 0 600 405'}>
    {dc || step ? <>
      <HBridge legs={legs.slice(0,2)} pair={0} step={step}/>
      {step && <HBridge legs={legs.slice(2)} pair={1} step/>}
    </> : <ThreePhase legs={legs} detail={detail}/>}
  </svg>;
}
