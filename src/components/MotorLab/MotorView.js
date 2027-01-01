import React, { useEffect, useRef, useState } from 'react';
import { motors, sample } from './motion';
import Cutaway from './Cutaway';
import Movement from './Movement';
import s from './motorAtlas.module.css';

const notes = {
  brushed: ['定子磁钢与电刷固定，铁芯、绕组和换向片一起转。', '看白色线圈截面。右侧电流进入纸面（×），左侧穿出（●）。跨过中性线时，分裂铜环交换电刷接触，线圈电流反向。'],
  coreless: ['杯底带动轴，铜杯在固定的内磁体与外壳之间旋转。', '中心磁体不动。观察杯壁上两个白色截面经过上、下方时交换电流方向。换向器投影在轴心，× 为流入，● 为流出。'],
  bldc: ['外圈定子有三相绕组，内转子带永磁体。图示一对极。', '白箭头是定子合成磁场，每次跳转 60° 电角度。转子连续转动。正值为流入，负值为流出，零值为悬空。'],
  pmsm: ['表贴式转子示例。轴端编码器随时提供换相所需的角度。', '白三角标记转子。此例有两对极，转子每转一圈，相电流完成两个周期。图示理想正弦电流，q 轴出力。'],
  stepper: ['两片转子齿盘由轴向磁钢磁化，齿位相差半个齿距。', '端视图只画一片 50 齿转子。按 A+、B+、A−、B− 单相整步励磁，黄色指针每步前进 1.8°。此处用理想跟随演示，未模拟失步。'],
  frameless: ['定子压装或粘接在关节壳体中，转子套与法兰一起转。', '观察白色三角与中空轴的键槽。四对极转子每转过 90° 机械角，就完成一次三相电流周期。'],
  hub: ['轮胎、轮壳和磁钢连成外转子，中心轮轴及线圈固定。', '观察外圈白色标记。此处用五对极直驱轮毂，轮壳转一圈，定子相电流完成五个周期。'],
  linear: ['磁轨与光栅尺固定，线圈和读数头随动子平移。', '看动子与交替磁极的相对位置。动子单程跨过两对磁极，尺读数决定换相。示例按往返轨迹调整推力，端点附近减速并换向。'],
};

export function Zoom({ children, title }) {
  const [zoom, setZoom] = useState(false);
  return <>
    <button type="button" className={s.zoom} aria-pressed={zoom} onClick={()=>setZoom(!zoom)}>{zoom ? '还原全图' : '放大' + title}</button>
    <div className={s.viewport} data-zoom={zoom} tabIndex={zoom ? 0 : undefined}>{children}</div>
    {zoom && <div className={s.hint}>左右滑动查看细节</div>}
  </>;
}

function Readout({kind, state}) {
  const step = kind==='stepper';
  const lines = step ? 'AB' : 'UVW';
  const title = state.current !== undefined
    ? (state.current===0 ? '换向区间' : state.current>0 ? '线圈正向通电' : '线圈反向通电')
    : step ? '当前励磁　' + ['A+','B+','A−','B−'][state.phase]
    : kind==='bldc' ? '换相扇区　' + (state.sector+1) + ' / 6'
    : '电角度　' + Math.floor(state.electrical) + '°';
  return <div className={s.readout}>
    <b>{title}</b>
    <span>{kind==='linear' ? '行程位置　'+Math.round((state.offset+120)/2.4)+'%' :
      '机械角　'+(Math.round(((state.angle+360)%360)*10)/10 % 360)+'°'}</span>
    {state.currents?.map((i,k)=>{
      const pct = Math.round(i*100);
      return <div className={s.phase} key={k}>
        <b>{lines[k]}</b><span><i style={{left:Math.min(50,50+pct/2)+'%',width:Math.abs(pct)/2+'%',background:pct>0?'#d57a18':'#078978'}}/></span>
        <output>{pct}%</output>
      </div>;
    })}
    <div className={s.hint}>{notes[kind][1]}</div>
  </div>;
}

function Playback({kind}) {
  const [t, setTime] = useState(0);
  const [play, setPlay] = useState(false);
  const [rate, setRate] = useState(1);
  const [visible, setVisible] = useState(false);
  const region = useRef(null);
  const steps = motors[kind][2];
  const state = sample(kind,t);
  useEffect(()=>{
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPlay(!motion.matches);
    const stop = () => { if (motion.matches) setPlay(false); };
    motion.addEventListener('change', stop);
    const observer = new IntersectionObserver(entries=>setVisible(entries[0].isIntersecting));
    observer.observe(region.current);
    return ()=>{observer.disconnect(); motion.removeEventListener('change',stop);};
  },[]);
  useEffect(()=>{
    if(!visible || !play) return;
    let id, previous = performance.now();
    const duration = kind==='stepper' ? 64000 : kind==='hub' || kind==='frameless' ? 15000 : 8500;
    function draw(now) {
      if (now-previous >= 32) {
        const delta = Math.min(100,now-previous)*rate/duration;
        setTime(value=>(value+delta)%1);
        previous=now;
      }
      id=requestAnimationFrame(draw);
    }
    id=requestAnimationFrame(draw);
    return ()=>cancelAnimationFrame(id);
  },[kind,visible,play,rate]);
  function seek(value) { setPlay(false); setTime(value); }
  return <div ref={region} className={s.player} data-motor={kind}>
    <div className={s.top}><b>运转动画</b><span>{kind==='linear'?'侧视 · 往返运动':'端视 · 慢速演示'}</span></div>
    <div className={s.stage}>
      <Movement kind={kind} state={state}/>
      <Readout kind={kind} state={state}/>
    </div>
    <input className={s.seek} aria-label={motors[kind][0]+'动画进度'} type="range" min="0" max="1" step="0.0001" value={t} onChange={e=>seek(Number(e.target.value))}/>
    <div className={s.controls}>
      <button type="button" onClick={()=>setPlay(!play)}>{play?'暂停':'播放'}</button>
      <button type="button" onClick={()=>seek(((Math.floor(t*steps+1e-8)+1)%steps)/steps)}>下一步</button>
      <button type="button" onClick={()=>seek(0)}>复位</button>
      <select value={rate} aria-label="动画速度" onChange={e=>setRate(Number(e.target.value))}>
        {[.25,.5,1,2].map(r=><option value={r} key={r}>{r}×</option>)}
      </select>
    </div>
  </div>;
}

export default function MotorView({kind}) {
  return <div className={s.card} data-structure={kind}>
    <div className={s.top}><b>{motors[kind][0]}内部结构</b><span>{kind==='linear'?'侧向剖面':'轴向剖面'} · 示意</span></div>
    <Zoom title="结构图"><Cutaway kind={kind}/></Zoom>
    <div className={s.hint}>{notes[kind][0]} 斜纹铜色表示绕组或铜件，红、蓝表示磁极。结构与运动示意均不按比例。</div>
    <Playback kind={kind}/>
  </div>;
}
