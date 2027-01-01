import React, {useMemo} from 'react';
import {dcMotor} from './switching';
import {afterTurnOff,strategies} from './brushedDecay';
import {overview, overviewPosition, period, blank} from './timing';
import css from './waves.module.css';

const fmt = n => +n.toFixed(4);
const pct = n => (n*100).toFixed(1)+'%';
const colors = ['var(--out)','var(--in)','var(--dead)'];
const xOf = (t,a,b) => fmt(1000*(t-a)/(b-a));

function Scale({a,b,unit='µs'}) {
  const divisions=b-a===period?5:4;
  return <div className={css.scale}>
    <span>{unit}</span>
    <div>{Array.from({length:divisions+1},(_,i)=>
      <span key={i} style={{left:i*100/divisions+'%'}}>{+(a+(b-a)*i/divisions).toFixed(2)}</span>)}</div>
  </div>;
}

function Track({label,value,high,color,children}) {
  return <div className={css.track} style={{'--channel':color}} data-high={high}>
    <span>{label}</span>
    <svg viewBox="0 0 1000 30" preserveAspectRatio="none" aria-hidden="true">{children}</svg>
    <span>{value}</span>
  </div>;
}

function Gates({drive,a,b}) {
  const {cycle,legs}=drive;
  return legs.flatMap((leg,index)=>[0,1].map(bottom=>{
    const id=2*index+bottom+1;
    const gate=bottom?'-':'+';
    const high=leg.q===id;
    let line='M0 ';
    const fills=[];
    const dead=[];
    let first=true;
    for(const seg of cycle.intervals){
      if(seg.end<=a || seg.start>=b)continue;
      const x1=xOf(Math.max(a,seg.start),a,b), x2=xOf(Math.min(b,seg.end),a,b);
      const g=seg.gates[index];
      const on=g===gate;
      if(g==='D') dead.push(<rect key={x1} x={x1} width={x2-x1} height="30" fill="var(--dead)" opacity=".31"/>);
      if(g==='F') dead.push(<rect key={x1} x={x1} width={x2-x1} height="30" fill="var(--out)" opacity=".12"/>);
      if(on)fills.push(<rect key={x1} x={x1} y="5" width={x2-x1} height="20" fill="currentColor" opacity=".10"/>);
      line+=(first?'':'V')+(on?5:25)+'H'+x2;
      first=false;
    }
    return <Track key={id} high={high} label={'Q'+id} color={colors[bottom]} value={high?'1':'0'}>
      {fills}{dead}<path d={line} vectorEffect="non-scaling-stroke" />
    </Track>;
  }));
}

function Cursor({x}) {
  return <i aria-hidden="true" className={css.cursor} style={{left:Math.max(0,Math.min(1,x))*100+'%'}}/>;
}

function Armature({drive,a,b}) {
  const {cycle:{dc,intervals},winding}=drive;
  const y=value=>fmt(dc.sign>0?28-value/dc.range*26:2-value/dc.range*26);
  const path=dc.trace.map((p,k)=>(k?'L':'M')+xOf(p.us,a,b)+' '+y(p.y[0])).join('');
  return <Track label="电枢" color="var(--in)" value={Math.round(winding[0]*1000)+' mA'}>
    {intervals.map(p=>{
      const dead=p.gates.includes('D');
      if(!dead && p.level>0)return null;
      return <rect key={p.start} x={xOf(p.start,a,b)} width={1000*p.dt/(b-a)} height="30"
        fill={dead?'var(--dead)':p.level<0?'var(--out)':'var(--in)'} opacity={dead ? .28 : .12}/>;
    })}
    <line x2="1000" y1={y(dc.mean)} y2={y(dc.mean)} stroke="var(--muted)" strokeDasharray="4 5" opacity=".6"/>
    <path d={path} vectorEffect="non-scaling-stroke"/>
  </Track>;
}

function DecayComparison({dc,percent}) {
  const times=[0,dc.off,dc.off*percent/100];
  const start=afterTurnOff(dc,0,0);
  const tones=['var(--in)','var(--out)','var(--dead)'];
  return <details className={css.overview}>
    <summary>同一起始电流下，哪种方式下降得快？</summary>
    <div className={css.note}>从关断瞬间的 {Math.round(1000*start)} mA 开始，比较 {dc.off} µs 后剩余的电流。混合续流的快段占 {percent}%。</div>
    <div className={css.envelope}>
      <div className={css.channels}>
        <div className={css.axis}><span>{start} A</span><span>0</span></div>
        <svg role="img" aria-label="关断后慢续流、快续流和混合续流的电流对比" viewBox="0 0 1000 92" preserveAspectRatio="none">
          {times.map((time,k)=><path key={k} style={{color:tones[k]}} vectorEffect="non-scaling-stroke"
            strokeDasharray={k===2?'5 5':undefined} d={Array.from({length:101},(_,i)=>
              (i?'L':'M')+10*i+' '+fmt(87-81*afterTurnOff(dc,dc.off*i/100,time)/start)).join('')}/>)}
        </svg>
      </div>
      <Scale a={0} b={dc.off}/>
      <div className={css.results}>
        {times.map((time,k)=><span key={k} style={{color:tones[k]}}>{strategies[k]} {Math.round(afterTurnOff(dc,dc.off,time)*1000)} mA</span>)}
      </div>
    </div>
  </details>;
}

function Currents({kind,drive,a,b}) {
  const {cycle,winding}=drive;
  if(cycle.dc)return <Armature drive={drive} a={a} b={b}/>;
  const names=dcMotor(kind)?['电枢']:kind==='stepper'?['A','B']:['U','V','W'];
  return names.map((name,k)=>{
    const ref=cycle.base.legs[winding.length===3?k:2*k].i;
    const path=cycle.points.map(({us,y},m)=>
      (m?'L':'M')+xOf(us,a,b)+' '+fmt(15-(y[k]-ref)*165)).join('');
    return <Track key={name} label={name} color={colors[k]} value={pct(winding[k])}>
      {cycle.edges.filter(edge=>edge<b && edge+blank>a).map(edge=>
        <rect key={edge} x={xOf(edge,a,b)} width={1000*blank/(b-a)} height="30" fill="var(--dead)" opacity=".16"/>)}
      <line x2="1000" y1="15" y2="15" stroke="var(--muted)" strokeDasharray="4 5" opacity=".45"/>
      <path d={path} vectorEffect="non-scaling-stroke"/>
    </Track>;
  });
}

function Envelope({kind,control}) {
  const lines=useMemo(()=>{
    const points=overview(kind,control.mode);
    return points[0].y.map((_,k)=>points.map(({x,y},j)=>
      (j?'L':'M')+fmt(1000*x)+' '+fmt(46-39*y[k])).join(''));
  },[kind,control.mode]);
  const linear=kind==='linear';
  return <div className={css.envelope}>
    <div className={css.channels}>
      <div className={css.labels}>{(dcMotor(kind)?['线圈']:kind==='stepper'?['A','B']:['U','V','W']).map((p,i)=>
        <span key={p} style={{color:colors[i]}}>{p}</span>)}</div>
      <svg viewBox="0 0 1000 92" preserveAspectRatio="none" aria-label="归一化绕组电流，横轴为一个周期" role="img">
        <path d="M0 46H1000" stroke="var(--muted)" strokeDasharray="5 6"/>
        {lines.map((d,i)=><path d={d} key={i} style={{color:colors[i]}} vectorEffect="non-scaling-stroke"/>)}
      </svg>
      <div className={css.axis}><span>+1</span><span>0</span><span>−1</span></div>
      <div className={css.cursorArea}><Cursor x={overviewPosition(kind,control.t)}/></div>
    </div>
    <Scale a={0} b={linear?100:360} unit={linear?'行程 %':dcMotor(kind)?'机械角 °':'电角 °'}/>
  </div>;
}

export default function Waveforms({kind,drive}) {
  const {us,cycle,control:c,update,legs,dead,decay}=drive;
  const {edges,dc}=cycle;
  const fixed=!edges.length;
  const zoom=c.focus>=0;
  const a=zoom?Math.max(0,Math.min(period-6,c.focus-2.5)):0;
  const b=zoom?a+6:period;
  const diodes=legs.filter(l=>l.diode!==null).map(l=>'Q'+l.diode);
  const paused=()=>({play:false,inspect:false});
  const select=value=>update({...paused(),us:Math.max(a,Math.min(b,value))});
  const seek=e=>{
    const bounds=e.currentTarget.getBoundingClientRect();
    select(a+(b-a)*(e.clientX-bounds.left)/bounds.width);
  };
  function edge(next) {
    const first=edges.find(t=>t>=period/2)??edges[0];
    const focus=next?edges.find(t=>t>c.focus+.0001)??edges[0]:first;
    update({...paused(),focus,us:focus+blank/2});
  }
  const replay=c.play && c.inspect;
  const label=drive.coast?'电流归零，二极管截止':drive.fast?diodes.join('、')+' 体二极管回灌 VM':
    dead?(diodes.length?diodes.join('、')+' 体二极管续流':'桥臂死区，电流过零'):
    fixed?c.mode===2?'滑行，电流已衰减':'制动，低侧短接':
    decay?(dc && Math.abs(drive.winding[0])<1e-8?'下管短接，电流为零':'下管同步续流'):legs.every(l=>l.gate==='+')?'上管同步续流':'驱动';
  return <section className={css.scope} data-scope={kind} data-us={us} data-dead={dead} data-dc={!!dc} aria-label="MOS 管栅极与绕组电流">
    <div className={css.heading}>
      <b>栅极 PWM</b><span>{fixed?'恒定电平':dc?.strategy===1?'20 kHz　关断高阻':'20 kHz　死区 1 µs'}</span>
      <div>
        <button type="button" disabled={fixed} aria-pressed={zoom}
          onClick={()=>zoom?update({...paused(),focus:-1}):edge(false)}>{zoom?'完整周期':dc?.strategy?'放大关断':'放大死区'}</button>
        {zoom&&<button type="button" onClick={()=>edge(true)}>下一处</button>}
        <button type="button" disabled={fixed} onClick={()=>update(replay?paused():{us:a,inspect:true,play:true})}>
          {replay?'暂停波形':'慢放波形'}
        </button>
      </div>
    </div>
    <div className={css.instant}>
      <strong>{us.toFixed(2)} µs</strong><span>{label}</span>
    </div>
    <div className={css.chart} style={{'--grid':zoom?'25%':'20%'}}>
      <Gates drive={drive} a={a} b={b}/>
      <div className={css.currentTitle}><b>绕组电流</b><span>虚线为本周期平均值</span></div>
      <Currents kind={kind} drive={drive} a={a} b={b}/>
      <div className={css.cursorArea} role="slider" tabIndex={0} aria-label="波形时间游标"
        aria-valuemin={a} aria-valuemax={b} aria-valuenow={us} aria-valuetext={us.toFixed(2)+' 微秒，'+label}
        onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);seek(e);}}
        onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))seek(e);}}
        onKeyDown={e=>{
          const jump=zoom ? .05 : .25;
          const values={ArrowRight:us+jump,ArrowLeft:us-jump,Home:a,End:b};
          if(e.key in values){e.preventDefault();select(values[e.key]);}
        }}><Cursor x={(us-a)/(b-a)}/></div>
    </div>
    <Scale a={a} b={b}/>
    {dc ? <>
      <div className={css.note}>
        {dc.vm} V　{dc.r} Ω　{dc.l} µH　平均 {Math.round(dc.mean*1000)} mA　峰峰值 {Math.round(1000*(Math.max(...cycle.points.map(p=>p.y[0]))-Math.min(...cycle.points.map(p=>p.y[0]))))} mA
      </div>
      <div className={css.note}>端电压取 OUT1 减 OUT2，电枢电流从 OUT1 流向 OUT2 为正。橙底为全关断，青底为低侧短接，紫底为死区。关断段从 40 µs 跨到下一周期的 10 µs。按低速、反电动势约为零估算。</div>
      <DecayComparison dc={dc} percent={c.fastPercent}/>
    </> : <div className={css.note}>紫色带内同一桥臂两管均关断。拖动游标看回路，慢放时固定转子位置。电流按参考峰值归一化，纹波已放大。</div>}
    <details className={css.overview}>
      <summary>{kind==='linear'?'一个往返周期':dcMotor(kind)?'转子一圈':'一个电周期'}的{dcMotor(kind)?'单线圈':'绕组'}电流</summary>
      <Envelope kind={kind} control={c}/>
    </details>
  </section>;
}
