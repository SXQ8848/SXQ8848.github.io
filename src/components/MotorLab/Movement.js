import React from 'react';
import { motors } from './motion';
import css from './motorAtlas.module.css';

const red = '#d84250', blue = '#246bcc', steel = '#718aa6', yoke = '#435e7b';
const hue = value => Math.abs(value) < 0.01 ? '#93a7bb' : value > 0 ? '#d57a18' : '#078978';
const round = value => Number(value.toFixed(3));
const repeat = (n, fn) => Array.from({ length:n }, (_,i) => <g key={i} transform={'rotate(' + round(360*i/n) + ')'}>{fn(i)}</g>);
const rad = d => d*Math.PI/180;

function Arc({ radius, deg, color, width }) {
  const x = round(radius * Math.cos(rad(deg/2)));
  const y = round(radius * Math.sin(rad(deg/2)));
  return <path d={'M'+x+' '+(-y)+' A'+radius+' '+radius+' 0 0 1 '+x+' '+y} stroke={color} strokeWidth={width} fill="none" />;
}

function Shaft({ hollow=false }) {
  return <>
    <circle r={hollow?40:22} fill={steel} stroke={yoke} strokeWidth="2"/>
    <circle r={hollow?34:12} fill="var(--paper)" />
    <path d={hollow?'M35 0h5':'M12 0h10'} stroke="var(--ink)" strokeWidth="5"/>
  </>;
}

function NAndS({ r, width, pairs, angle = 0, labelAt = r }) {
  return repeat(2*pairs, i=><>
    <Arc radius={r} deg={172/pairs} color={i%2?blue:red} width={width} />
    <text className={css.white} x={labelAt} y="5" textAnchor="middle" transform={'rotate('+(-angle-i*180/pairs)+' '+labelAt+' 0)'}>{i%2?'S':'N'}</text>
  </>);
}

function RotorMark({r}) {
  return <path d={'M'+(r-10)+' -6L'+r+' 0L'+(r-10)+' 6Z'} stroke="#212c45" strokeWidth="1" fill="#fff" />;
}

function Commutator({ angle, current, cup, polarity }) {
  const inRight = current > 0;
  return <>
    <circle r="127" fill={yoke}/><circle r="114" fill="var(--paper)" />
    {cup ? <>
      <circle r="76" fill={steel} />
      <NAndS r={59} width={31} pairs={1} labelAt={65}/>
      <circle r="90" fill="none" stroke="#b36d27" strokeWidth="16"/>
    </> : <>
      <g transform="rotate(180)"><NAndS r={102} width={23} pairs={1} angle={180}/></g>
      <circle r="77" fill={steel}/>
    </>}
    <g transform={'rotate('+angle+')'}>
      {repeat(cup?36:12,()=>cup?
        <path d="M81 -4L98 3" stroke="#ffcf8c" strokeWidth="3"/>:
        <g><rect x="51" y="-8" height="16" width="26" rx="4" fill={yoke}/><circle cx="66" r="6" fill="#efad54"/></g>)}
      {repeat(2, i=><g transform={'translate('+(cup?90:66)+' 0)'}>
        <circle r="11" fill="#fff" stroke="#653b21" strokeWidth="2"/>
        {current!==0 && ((i===0)===inRight ? <path d="M-5 -5L5 5M5 -5L-5 5" stroke="#b23442" strokeWidth="3" /> :
          <circle r="4.5" fill="#225ebc"/>)}
      </g>)}
      <circle r="40" fill="#223949" />
      {repeat(2,i=><Arc radius={31} deg={171} color={i?'#db8a3e':'#ffd497'} width={15}/>)}
      <Shaft />
    </g>
    {repeat(2,i=><g><rect x="39" y="-7" width="17" height="14" rx="2" fill="#243549" stroke="#b8cee2"/>
      <text x="47" y="5" className={css.white} textAnchor="middle">{polarity[i]}</text></g>)}
  </>;
}

function Magnetic({ state, kind }) {
  const pairs = motors[kind][1];
  const hub = kind==='hub';
  const frame = kind==='frameless';
  const radius = hub?108:68;
  const windingAt = hub?67:105;
  const pitch = hub?10:Math.min(28, 68/pairs);
  return <>
    {hub ? <circle r="86" fill={yoke} /> : <circle r="126" fill="none" stroke={yoke} strokeWidth="13"/>}
    {repeat(6*pairs,i=>{
      // Around one pole pair the signed phase axes are U, −W, V, −U, W, −V.
      const phase = [0,2,1][i%3];
      const value = (i%2?-1:1)*state.currents[phase];
      return <g transform={'translate('+windingAt+' 0)'}>
        <rect x="-17" y={-pitch/2} width="34" height={pitch} fill={steel} rx="2" />
        <rect x="-12" y={-pitch/2-1} width="24" height={pitch+2} rx="3" fill={hue(value)} opacity={.4+Math.abs(value)*.6}/>
        {pairs<=2
          ? <text x="0" y="5" textAnchor="middle" className={css.white} transform={'rotate('+(-60*i/pairs)+')'}>{'UVW'[phase]}</text>
          : <path d="M-7 -4v8M0 -4v8M7 -4v8" stroke="#fff" opacity=".68" strokeWidth="1.3" />}
      </g>;
    })}
    <g transform={'rotate('+state.angle+')'}>
      {hub ? <>
        <circle r="122" stroke="#344356" strokeWidth="25" fill="none"/>
        {repeat(48,()=> <path d="M118 -2l13 4" stroke={steel} strokeWidth="4"/>)}
      </> : <circle r="67" fill={yoke}/>}
      <NAndS pairs={pairs} r={radius} width={hub?17:21} angle={state.angle}/>
      {!hub && <Shaft hollow={frame}/>}
      <RotorMark r={hub?132:56}/>
    </g>
    {hub && <Shaft/>}
    {pairs===1 && <g transform={'rotate('+state.field+')'}>
      <path d="M0 0H82l-10 -6m10 6l-10 6" stroke="var(--ink)" strokeWidth="6" opacity=".6" fill="none" />
      <path d="M0 0H82l-10 -6m10 6l-10 6" stroke="#fff" strokeWidth="3" fill="none" />
    </g>}
  </>;
}

function Hybrid({state}) {
  return <>
    <circle r="124" stroke={yoke} strokeWidth="15" fill="none"/>
    {repeat(8,i=>{
      const current=state.currents[i%2]*(i%4<2?1:-1);
      return <>
        <rect x="83" y="-14" width="40" height="28" fill={steel}/>
        <rect x="91" y="-18" width="26" height="36" rx="5" fill={hue(current)}/>
        <text x="104" y="5" textAnchor="middle" className={css.white} transform={'rotate('+(-45*i)+' 104 0)'}>{i%2?'B':'A'}</text>
        <Arc radius={85} deg={36} width={6} color={yoke}/>
        {[-2,-1,0,1,2].map(k=><rect key={k} x="78" y="-2.5" width="5" height="5" transform={'rotate('+k*7.2+')'} fill={steel}/>)}
      </>;
    })}
    <g transform={'rotate('+state.angle+')'}>
      <circle r="69" fill={yoke}/>
      {repeat(50,()=> <rect x="66" y="-2.3" width="9" height="4.6" fill={steel} />)}
      <circle r="54" fill="none" stroke={blue} strokeWidth="7" />
      <path d="M14 0H63" stroke="#ffb758" strokeWidth="5"/>
      <Shaft/><RotorMark r={68}/>
    </g>
  </>;
}

function Linear({ state }) {
  return <>
    <rect x="-141" y="28" width="282" height="18" rx="3" fill={yoke}/>
    <path d="M-141 -82H141" stroke={steel} strokeWidth="9" strokeDasharray="2 4" />
    {Array.from({length:9},(_,i)=>
      <g transform={'translate('+(i-4)*30+' 0)'} key={i}>
        <rect x="-14.6" width="29" height="28" rx="2" fill={i%2?blue:red} />
        <text y="19" textAnchor="middle" className={css.white}>{i%2?'S':'N'}</text>
      </g>)}
    <g transform={'translate('+state.offset/2+' 0)'}>
      <rect x="-63" y="-55" width="126" height="18" rx="4" fill={steel}/>
      <rect x="-17" y="-90" width="34" height="35" rx="3" fill="#177b76"/>
      {Array.from({length:6},(_,i)=>
        <g transform={'translate('+(i-2.5)*20+' 0)'} key={i}>
          <rect x="-9" y="-37" width="18" height="30" rx="3" fill={hue(state.currents[i%3])}/>
          <text y="-17" textAnchor="middle" className={css.white}>{'UVW'[i%3]}</text>
        </g>)}
      <path d="M0 -102V-115h-8l8-9 8 9H0" fill="var(--trace)"/>
    </g>
    <path d="M-60 66H60m0 -6v12m-120 -12v12" stroke="var(--muted)" fill="none" />
    <text y="94" textAnchor="middle">单程 · 2 个电周期</text>
  </>;
}

export default function Movement({ kind, state }) {
  return <svg className={css.motion} viewBox="-146 -146 292 292" role="img" aria-label={motors[kind][0]+'运转动画'}>
    {kind==='linear'? <Linear state={state}/> : kind==='stepper'? <Hybrid state={state}/> :
      kind==='brushed'||kind==='coreless'? <Commutator {...state} cup={kind==='coreless'}/> :
        <Magnetic state={state} kind={kind}/>}
  </svg>;
}
