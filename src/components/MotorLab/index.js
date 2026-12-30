import React, { useState } from 'react';
import { commutation, drivePoint, examples, wheelFields } from './design';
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

function Switch({ closed, y, label }) {
  return (
    <g transform={'translate(0 ' + y + ')'} className={closed ? s.on : s.off}>
      <path d={'M0 -50V-18M0 18V50M0 18L' + (closed ? 0 : 21) + ' -18'} />
      <circle cy="-18" r="4" /><circle cy="18" r="4" />
      <text x="-14" y="5" textAnchor="end">{label}</text>
    </g>
  );
}

const states = [
  ['正转', '+-', '10', '电源 → Q1 → 电机 → Q4 → 地。'],
  ['反转', '-+', '01', '电源 → Q3 → 电机 → Q2 → 地。'],
  ['滑行', 'ZZ', '00', '四个开关关断。原有电流经续流路径衰减，之后转子靠惯性滑行。'],
  ['制动', '--', '11', '两只下管导通，电机两端短接。旋转产生的电流形成制动力矩。'],
];

export function Bridge({ three = false }) {
  const [index, setIndex] = useState(0);
  const pattern = three ? commutation[index] : states[index][1];
  const phases = 'UVW';
  const high = phases[pattern.indexOf('+')];
  const low = phases[pattern.indexOf('-')];
  const idle = phases[pattern.indexOf('Z')];
  const label = three ? '六步换相' : 'H 桥开关状态';
  const lines = three ? [78, 245, 412] : [100, 420];
  const choices = three ? commutation.map((_, i) => String(i + 1)) : states.map(row => row[0]);
  return (
    <figure className={s.lab}>
      <div className={s.top}><b>{label}</b><span className={s.legend}>粗线为导通支路</span></div>
      <Choice label={label} items={choices} active={index} select={setIndex} />
      <Drawing viewBox="0 0 520 262" className={s.circuit} role="img" aria-label={label + ' · ' + choices[index]}>
        <path d="M44 31H472M44 231H472M260 231v10m-14 0h28m-23 6h18m-13 6h8" />
        <text x="260" y="21" textAnchor="middle">+ VM</text>
        {lines.map((x, i) =>
          <g key={x} transform={'translate(' + x + ' 0)'}>
            <Switch closed={pattern[i] === '+'} y={81} label={three ? phases[i] + 'H' : 'Q' + (2*i + 1)} />
            <Switch closed={pattern[i] === '-'} y={181} label={three ? phases[i] + 'L' : 'Q' + (2*i + 2)} />
            <circle cy="131" r="4" fill="currentColor" />
            {three && <g className={pattern[i] === 'Z' ? s.off : s.on}>
              <path d="M0 131H34" /><circle cx="34" cy="131" r="4" />
              <text x="44" y="137">{phases[i]} {pattern[i]}</text>
            </g>}
          </g>)}
        {!three && <g className={index === 2 ? s.off : s.on}>
          <path d="M100 131H225M295 131H420" /><circle cx="260" cy="131" r="35" />
          <text x="260" y="138" textAnchor="middle" fontSize="23">M</text>
          <text x="145" y="116" textAnchor="middle">OUT1</text><text x="375" y="116" textAnchor="middle">OUT2</text>
          {index < 2 && <path transform={index ? 'rotate(180 260 191)' : undefined} d="M218 191H302l-9 -7m9 7l-9 7" />}
        </g>}
      </Drawing>
      <figcaption aria-live="polite">
        {three ? <>第 {index + 1} 步　<b>{high} 相流入，{low} 相流出，{idle} 相悬空</b>。电流经 {high}H、绕组和 {low}L 返回母线负端。</>
          : <><b>IN1 / IN2 = {states[index][2].split('').join(' / ')}</b>　{states[index][3]}</>}
      </figcaption>
      <small>{three ? 'H 为上管，L 为下管，Z 为高阻。U、V、W 端接三相电机。' : '采用 DRV8876 的双输入 PWM 模式，图中 Q1～Q4 为内部开关示意。'}仅画导通状态，省略体二极管、PWM 关断区间与死区。</small>
    </figure>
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
      <figcaption>假设两只驱动轮均分牵引力，直线向上爬坡。功率按目标车速与加速度同时出现的工况计算。未含转动惯量、原地转向、越障冲击和电机本身损耗。</figcaption>
    </figure>
  );
}
