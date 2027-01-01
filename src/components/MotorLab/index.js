import React, { useState } from 'react';
import { compareGearmotor, drivePoint, examples, gearmotors, wheelFields } from './design';
import s from './styles.module.css';

function Choice({ label, items, active, select }) {
  return <div role="group" aria-label={label} className={s.choices}>
    {items.map((name, i) =>
      <button key={name} type="button" aria-pressed={i === active} onClick={() => select(i)}>{name}</button>)}
  </div>;
}

function Drawing({ children, ...props }) {
  const [zoom, setZoom] = useState(false);
  return (
    <>
      <button type="button" className={s.zoom} aria-pressed={zoom} onClick={() => setZoom(!zoom)}>
        {zoom ? '还原全图' : '放大电路图'}
      </button>
      <div className={s.viewport} data-zoom={zoom} tabIndex={zoom ? 0 : undefined}>
        <svg {...props}>{children}</svg>
      </div>
      {zoom && <small className={s.pan}>左右滑动查看电路细节</small>}
    </>
  );
}

function Block({ x, y, title, detail, accent }) {
  return <g transform={'translate(' + x + ' ' + y + ')'} className={accent ? s.emphasis : undefined}>
    <rect width="140" height="66" rx="9" />
    <text x="70" y="27" textAnchor="middle">{title}</text>
    <text x="70" y="49" textAnchor="middle" className={s.sub}>{detail}</text>
  </g>;
}

export function Servo() {
  return (
    <figure className={s.lab}>
      <div className={s.top}><b>关节伺服的功率与反馈路径</b></div>
      <Drawing viewBox="-22 0 552 338" className={s.circuit} role="img" aria-label="主控经栅极驱动器和三相桥驱动电机，电流与转角反馈至主控">
        <Block x={10} y={62} title="主控 MCU" detail="电流环 · SVPWM" accent />
        <Block x={195} y={62} title="栅极驱动" detail="互锁 · 故障保护" />
        <Block x={380} y={62} title="三相逆变桥" detail="6 × MOSFET" accent />
        <path d="M150 95h45l-7 -6m7 6l-7 6M335 95h45l-7 -6m7 6l-7 6M450 32v30l-6 -7m6 7l6 -7" />
        <text x="172" y="82" textAnchor="middle" className={s.sub}>PWM</text>
        <text x="450" y="23" textAnchor="middle">直流母线</text>
        <Block x={380} y={179} title="PMSM" detail="转子与负载" accent />
        <path d="M450 128v51l-6 -7m6 7l6 -7" /><text x="459" y="159" className={s.sub}>U V W</text>
        <Block x={195} y={179} title="电流采样" detail="分流器 · 放大器" />
        <Block x={10} y={179} title="ADC" detail="PWM 同步触发" />
        <path d="M400 128v22H315v29l-6 -7m6 7l6 -7M195 212h-45l7 -6m-7 6l7 6M80 179v-51l-6 7m6 -7l6 7" />
        <text x="91" y="159" className={s.sub}>相电流</text>
        <path d="M450 245v40H-10V95H10l-7 -6m7 6l-7 6" strokeDasharray="5 4" className={s.feedback} />
        <text x="260" y="314" textAnchor="middle">编码器 → 机械角度、速度与电角度</text>
      </Drawing>
      <figcaption>实线为前向驱动与电流测量路径，虚线为编码器反馈。电流采样看绕组，编码器看转子，两者需要对齐到同一时刻。</figcaption>
    </figure>
  );
}

export function Stepper() {
  const [step, setStep] = useState(0);
  const a = Math.cos(step * Math.PI / 8);
  const b = Math.sin(step * Math.PI / 8);
  return (
    <figure className={s.lab}>
      <div className={s.top}><b>双 H 桥与两相绕组</b><span>4 细分示例</span></div>
      <Drawing viewBox="0 0 510 245" className={s.circuit} role="img" aria-label="STEP 和 DIR 控制 DRV8825，两个 H 桥各驱动一组独立绕组">
        <rect x="110" y="35" width="180" height="174" rx="10" />
        <text x="200" y="71" textAnchor="middle">DRV8825</text>
        <text x="200" y="105" textAnchor="middle">细分索引器</text>
        <text x="200" y="139" textAnchor="middle">双路斩波恒流</text>
        <text x="12" y="82">STEP</text><text x="12" y="149">DIR</text>
        <path d="M65 76h45l-7 -5m7 5l-7 5M65 143h45l-7 -5m7 5l-7 5M200 35V22" />
        <text x="200" y="16" textAnchor="middle" className={s.sub}>VMA、VMB</text>
        {[a,b].map((value,i) =>
          <g key={i} transform={'translate(0 ' + (48 + 100*i) + ')'} className={Math.abs(value) < .001 ? s.off : s.on}>
            <path d="M290 0H408v4a7 7 0 0 1 0 14a7 7 0 0 1 0 14a7 7 0 0 1 0 14v4H290" />
            <text x="299" y="-6">{i ? 'BOUT1' : 'AOUT1'}</text><text x="299" y="69">{i ? 'BOUT2' : 'AOUT2'}</text>
            <text x="432" y="31">{i ? 'B 相' : 'A 相'}</text>
          </g>)}
        <text x="200" y="233" textAnchor="middle" className={s.sub}>每相独立采样电阻</text>
      </Drawing>
      <label className={s.slider}>电流矢量角度　{step * 22.5}° 电角度
        <input type="range" value={step} min="0" max="16" step="1" onChange={e => setStep(Number(e.target.value))} />
      </label>
      <div className={s.bars}>{[a,b].map((value,i) => {
        const percent = Math.round(value * 100);
        return <div key={i}><b>{i ? 'B' : 'A'} 相</b>
          <span><i style={{left: Math.min(50, 50 + percent/2) + '%', width: Math.abs(percent)/2 + '%'}} /></span>
          <output>{percent}%</output>
        </div>;
      })}</div>
      <figcaption>拖动滑块，每格前进 1/4 整步。两条色带表示相对满量程的理想电流，负值表示反向。演示从 A 相峰值开始，实际复位起点以芯片索引表为准。</figcaption>
    </figure>
  );
}

function GearmotorComparison({ point }) {
  const scale = Math.max(point.wheelRpm, ...gearmotors.map(motor => motor.freeRpm));
  const width = rpm => (100 * rpm / scale) + '%';
  return <div className={s.compare}>
    <b>试选减速电机 · Pololu 25D LP，12 V</b>
    <small>每轮需要 {Number(point.wheelTorque.toPrecision(3))} N·m，竖线标出目标 {Number(point.wheelRpm.toPrecision(3))} rpm。绿色表示估算带载转速，灰蓝色延伸至空载转速。</small>
    <ul aria-live="polite" aria-label="三款减速电机的轮端转速对比">
      {gearmotors.map(motor => {
        const { rpm, reason } = compareGearmotor(point, motor);
        return <li key={motor.id} data-gear={motor.id}>
          <div><a href={'https://www.pololu.com/product/' + motor.id + '/specs'} target="_blank" rel="noopener noreferrer">#{motor.id}</a>　{motor.ratio}∶1</div>
          <div className={s.track} aria-hidden="true">
            <span style={{ width: width(motor.freeRpm) }} />
            <span style={{ width: width(rpm ?? 0) }} />
            <i style={{ left: width(point.wheelRpm) }} />
          </div>
          <div className={s.speed}><strong>{rpm === undefined ? '—' : rpm.toFixed(1)}</strong> / {motor.freeRpm} rpm</div>
          <small>外推堵转 {motor.stallKgCm} kgf·cm</small>
          <span>{reason}</span>
        </li>;
      })}
    </ul>
    <small>按各型号自带的齿轮箱直接接车轮，只取上面的单轮扭矩和车轮转速。修改自设减速比和传动效率只影响上方电机轴的计算。点击型号可查原始规格。</small>
  </div>;
}

export function WheelLab() {
  const [input, setInput] = useState(examples[0]);
  const point = drivePoint(input);
  const metrics = [
    ['force', '整车牵引力', 'N'], ['wheelTorque', '单轮扭矩', 'N·m'], ['wheelRpm', '车轮转速', 'rpm'],
    ['torque', '单电机轴扭矩', 'N·m'], ['rpm', '电机转速', 'rpm'], ['power', '单电机轴功率', 'W'],
  ];
  return (
    <figure className={s.lab}>
      <div className={s.top}><b>双轮差速底盘试算</b><span>点击载入示例</span></div>
      <Choice label="底盘示例" items={['扫地机器人', '商用 AMR']} active={examples.indexOf(input)} select={i => setInput(examples[i])} />
      <div className={s.fields}>{wheelFields.map(([key, label, unit]) =>
        <label key={key}>{label} <small>{unit}</small>
          <input type="text" inputMode="decimal" aria-label={label} autoComplete="off" maxLength={12}
            value={input[key]} onChange={e => setInput({ ...input, [key]: e.target.value })} />
        </label>)}</div>
      {point.error ? <div role="alert" className={s.error}>{point.error}</div> :
        <div className={s.metrics} aria-live="polite">
          {metrics.map(([key, label, unit]) => <div key={key}>
            <span>{label}</span><strong data-drive={key}>{Number(point[key].toPrecision(4))} <small>{unit}</small></strong>
          </div>)}
        </div>}
      {!point.error && <GearmotorComparison point={point} />}
      <figcaption>假设两只驱动轮均分牵引力，直线向上爬坡。功率按目标车速与加速度同时出现的工况计算。未含转动惯量、原地转向、越障冲击和电机本身损耗。</figcaption>
    </figure>
  );
}
