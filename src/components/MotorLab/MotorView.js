import React, { useState } from 'react';
import { motors } from './motion';
import Cutaway from './Cutaway';
import Drive from './Drive';
import s from './motorAtlas.module.css';

const notes = {
  brushed: ['定子磁钢与电刷固定，铁芯、绕组和换向片一起转。', '看白色线圈截面。正转时，右侧电流进入纸面（×），左侧穿出（●）。跨过中性线时，分裂铜环交换电刷接触，线圈电流反向。'],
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

export default function MotorView({kind}) {
  return <div className={s.card} data-structure={kind}>
    <div className={s.top}><b>{motors[kind][0]}内部结构</b><span>{kind==='linear'?'侧向剖面':'轴向剖面'} · 示意</span></div>
    <Zoom title="结构图"><Cutaway kind={kind}/></Zoom>
    <div className={s.hint}>{notes[kind][0]}</div>
    <Drive kind={kind}/>
    <div className={s.hint}>{notes[kind][1]}</div>
  </div>;
}
