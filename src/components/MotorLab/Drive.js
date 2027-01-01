import React, {useState} from 'react';
import {motors} from './motion';
import {advance,dcMotor,direction,names} from './switching';
import {strategies} from './brushedDecay';
import {useDrive} from './useDrive';
import Movement from './Movement';
import PowerFlow from './PowerFlow';
import Waveforms from './Waveforms';
import s from './motorAtlas.module.css';

function Meter({kind,drive}) {
  const {state,cycle:{dc}}=drive;
  const phase = kind==='stepper' ? 'AB' : 'UVW';
  const angle = Math.round(((state.angle+360)%360)*10)/10 % 360;
  return <div className={s.meter}>
    <span>{kind==='linear' ? '行程 '+Math.round((state.offset+120)/2.4)+'%' : '转角 '+angle+'°'}</span>
    {state.electrical!==undefined && <span>电角 {Math.floor(state.electrical)}°</span>}
    {state.current!==undefined && <span>{state.current===0?'线圈无电流':state.current>0?'线圈正向':'线圈反向'}</span>}
    {dc && <>
      <span data-armature-voltage={drive.voltage}>端电压 {drive.voltage} V</span>
      <span data-armature-current={Math.round(drive.winding[0]*1000)}>电枢 {Math.round(drive.winding[0]*1000)} mA</span>
    </>}
    {state.currents?.map((i,k)=>{
      const pct=Math.round(i*100);
      return <div className={s.phase} key={k}>
        <b>{phase[k]}</b><span><i style={{left:Math.max(0,Math.min(50,50+pct/2))+'%',width:Math.min(50,Math.abs(pct)/2)+'%',background:pct>0?'var(--out)':'var(--in)'}}/></span>
        <span>{pct}%</span>
      </div>;
    })}
  </div>;
}

function Toggles({items,current,change,title}) {
  return <div className={s.options} role="group" aria-label={title}>
    {items.map((item,i)=><button key={i} type="button" aria-pressed={i===current} onClick={()=>change(i)}>{item}</button>)}
  </div>;
}

function DecayControls({drive}) {
  const {control:c,cycle:{dc},update,dead,decay,fast}=drive;
  const mixed=c.strategy===2;
  const stages=mixed?['驱动','快段','慢段']:['驱动','续流'];
  const current=dead?-1:!decay?0:mixed && !fast?2:1;
  return <div className={s.dcControls} data-strategy={c.strategy}>
    <div className={s.modes}>
      <Toggles title="PWM 关断方式" items={strategies} current={c.strategy}
        change={strategy=>update({strategy,play:false,decay:true})}/>
      <Toggles title="PWM 区间" items={stages} current={current}
        change={index=>update({play:false,decay:index>0,us:[25,41.5,9][index]})}/>
    </div>
    {mixed && <label className={s.mix}>
      <span>快段 {c.fastPercent}%</span>
      <input type="range" aria-label="快续流占关断时间的比例" min="10" max="90" step="10" value={c.fastPercent}
        onChange={e=>update({fastPercent:Number(e.target.value),play:false,decay:true,us:drive.us})}/>
      <span>先快 {dc.fastUs} µs，后慢 {dc.off-dc.fastUs} µs</span>
    </label>}
  </div>;
}

function Modes({kind,drive}) {
  const {control:c,state,update,slots,active}=drive;
  const dc=dcMotor(kind);
  const bldc=kind==='bldc';
  if(slots) return <div className={s.modes}>
    <div className={s.options} aria-label="PWM 周期" role="group">
      {slots.map(({width,bits},i)=>
        <button key={i} type="button" disabled={!drive.cycle.windows[i]} aria-pressed={active===i}
          onClick={()=>update({play:false,slot:i})}>{bits} <span>{Math.round(width*100)}%</span></button>)}
    </div>
    <span className={s.caption}>PWM 占时</span>
  </div>;
  const offset=kind==='stepper' ? Math.floor((Math.round(state.angle/1.8)%200)/4)*4 : 0;
  return <div className={s.modes}>
    {dc ? <Toggles title="H 桥状态" items={names} current={c.mode}
      change={mode=>update({mode,decay:false,play:mode<2 && c.play})}/> :
      <Toggles title={bldc?'六步换相':'整步励磁'} items={bldc?['1','2','3','4','5','6']:['A+','B+','A−','B−']}
        current={bldc?state.sector:state.phase}
        change={i=>update({play:false,t:bldc?(i+.5)/6:(offset+i)/200})}/>}
    {dc && c.mode<2 && <DecayControls drive={drive}/>}
    {!dc && <Toggles title="PWM 区间" items={['驱动','续流']} current={drive.dead?-1:Number(drive.decay)}
      change={i=>update({play:false,decay:Boolean(i)})}/>}
  </div>;
}

function Status({kind,drive}) {
  const {legs,control,info,floating,state}=drive;
  const on=legs.filter(l=>l.q).map(l=>'Q'+l.q);
  const dc=dcMotor(kind);
  let path;
  if(dc) {
    const inputs=drive.fast?'00':drive.decay?'11':['10','01','00','11'][control.mode];
    const route=control.mode===2||drive.coast?'OUT1、OUT2 高阻':drive.fast?'电流回到 VM':
      (drive.cycle.dc?.sign??legs[0].i)>0?'OUT1 → M1 → OUT2':'OUT2 → M1 → OUT1';
    path=drive.dead?route:'IN1 / IN2 = '+inputs[0]+' / '+inputs[1]+'　'+route;
  } else if(kind==='stepper') {
    const p=state.phase%2?'B':'A';
    path=state.phase<2 ? p+'OUT1 → '+p+'OUT2' : p+'OUT2 → '+p+'OUT1';
  } else {
    const phases=sign=>legs.map(({i},k)=>direction(i)===sign?'UVW'[k]:'').filter(Boolean).join('、');
    path=phases(1)?phases(1)+' → N → '+phases(-1):'相电流过零';
    if(floating) path+='，'+floating+' 悬空';
  }
  return <div className={s.status} data-current-path={path}>
    <b>{info}</b><span>{on.length?on.join('、')+' 导通':'栅极全关'}</span><span>{path}</span>
  </div>;
}

export function Controls({kind,drive}) {
  const {control:c,update}=drive;
  const locked=dcMotor(kind)&&c.mode>=2;
  const seek=t=>update({t,slot:-1,play:false});
  const step=delta=>seek(advance(kind,c.t,c.mode===1?-delta:delta));
  return <div className={s.controls}>
    <button type="button" disabled={locked} onClick={()=>update({play:!c.play,inspect:false,focus:-1})}>{c.play?'暂停':'播放'}</button>
    <button type="button" onClick={()=>step(-1)}>上一步</button>
    <button type="button" onClick={()=>step(1)}>下一步</button>
    <input className={s.seek} aria-label={motors[kind][0]+'动画进度'} type="range" min="0" max="1" step="0.0001" value={c.t} onChange={e=>seek(Number(e.target.value))}/>
    <button type="button" onClick={()=>update({play:false,t:0,mode:0,slot:-1,decay:false,strategy:0,fastPercent:50})}>复位</button>
    <select value={c.rate} aria-label="动画速度" onChange={e=>update({rate:Number(e.target.value)})}>
      {[.25,.5,1,2].map(r=><option value={r} key={r}>{r}×</option>)}
    </select>
  </div>;
}

export default function Drive({kind,detail=false}) {
  const drive=useDrive(kind);
  const {control:c,el,state,legs,slots}=drive;
  const [zoom,setZoom]=useState(false);
  const step=kind==='stepper';
  const dc=dcMotor(kind);
  const caption=dc?'H 桥':step?'双 H 桥':slots?'三相逆变桥':'六步换相';
  return <div className={s.player} ref={el} data-motor={detail?undefined:kind} data-drive-view={detail?'circuit':'motion'}
    data-playing={c.play} data-position={c.t} style={{'--speed':(.75/c.rate)+'s'}}>
    <div className={s.top}>
      <b>{detail?(dc?'DRV8876 内部开关':step?'DRV8825 内部开关':'Q1～Q6 与三相绕组'):caption+'与'+(kind==='linear'?'动子':'转子')}</b>
      <button type="button" className={s.zoom} aria-pressed={zoom} onClick={()=>setZoom(!zoom)}>{zoom?'还原全图':'放大功率桥'}</button>
    </div>
    <div className={s.stage} data-detail={detail} data-expanded={zoom}>
      <div className={s.instrument}>
        <Movement kind={kind} state={state}/>
        <Meter kind={kind} drive={drive}/>
      </div>
      <div className={s.viewport} data-zoom={zoom} tabIndex={zoom?0:undefined}>
        <PowerFlow kind={kind} detail={detail} legs={legs}/>
      </div>
    </div>
    <Status kind={kind} drive={drive}/>
    <Modes kind={kind} drive={drive}/>
    <Controls kind={kind} drive={drive}/>
    {dc && c.mode>=2 && <div className={s.hint}>{c.mode===2?'滑行时四管关断。图示为续流结束后的状态。':'正转后切到制动，两只下管短接电机端子。图示为反电动势已建立反向电流的时刻。'}选正转或反转可继续播放。</div>}
    <Waveforms kind={kind} drive={drive}/>
    {slots && <div className={s.hint}>{detail ? '按 U、V、W 排列，1 开上管，0 开下管。百分比是加入死区前的指令占时。' : '三位依次为 U、V、W，1 开上管，0 开下管。点击指令组合可定格。若死区占满该段，按钮置灰。'}</div>}
  </div>;
}
