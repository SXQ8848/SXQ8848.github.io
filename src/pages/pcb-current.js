import React, { useState } from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import { calculate, defaults, fields, readField, inUnit } from '../components/PcbCurrent/calculate';
import { Summary, Details, Comparison } from '../components/PcbCurrent/Results';
import ui from '../components/RcFilter/styles.module.css';
import styles from '../components/PcbCurrent/styles.module.css';

const modes = { width: '求线宽', current: '求电流', copper: '求铜厚' };

function Field({ name, field, update }) {
  const { label, units } = fields[name];
  const value = readField(name, field);
  const options = Object.keys(units);
  const change = patch => update(name, { ...field, ...patch });
  return (
    <div className={styles.field}>
      <label htmlFor={'pcb-' + name}>{label}</label>
      <div className={ui.control} data-invalid={value === null}>
        <input id={'pcb-' + name} inputMode={name === 'count' ? 'numeric' : 'decimal'}
          maxLength={20} autoComplete="off" spellCheck={false} aria-invalid={value === null}
          value={field.value} onChange={event => change({ value: event.target.value })} />
        {options.length === 1 ? <span className={styles.unit}>{field.unit}</span> :
          <select aria-label={label + '单位'} value={field.unit}
            onChange={event => change(value === null ? { unit: event.target.value } : inUnit(name, value, event.target.value))}>
            {options.map(unit => <option key={unit}>{unit}</option>)}
          </select>}
      </div>
    </div>
  );
}

function Method() {
  return (
    <details className={styles.method}>
      <summary>计算公式与适用范围</summary>
      <p><b>走线</b>　按 IPC-2221 曲线的经验拟合式 I = k · ΔT<sup>0.44</sup> · S<sup>0.725</sup> 估算。
        外层 k = 0.048，内层 k = 0.024。电流单位为 A，温升单位为 °C。截面积 S = W × t，代入公式前从 mm² 换成 mil²。
        1 mil = 0.0254 mm，标称 1 oz/ft² 按约 35 μm 换算。需要核对成品铜厚时可直接输入 μm。</p>
      <p><b>过孔</b>　成品内径为 d，孔壁铜厚为 p，单孔导电截面积 S₁ = πp(d + p)。将 S / S₁ 向上取整得到匹配孔数。
        过孔参考电流按并联总截面 nS₁ 代入所选层的走线公式，便于比较相同铜截面的走线。实际孔温取决于相连铜面、孔距和分流情况。</p>
      <p><b>直流损耗</b>　假设一段走线与一组等长并联过孔串联，各孔均流。按环境温度加允许温升估算铜温 T。
        ρ = [1 + 0.00393(T − 20)] / 58 Ω·mm²/m。长度用 m，截面用 mm²，R = ρL / S，压降 U = IR，功耗 P = I²R。未计入焊盘、接触和回流路径。</p>
      <p>计算依据见 <a href="https://www.ti.com/lit/pdf/tiducs7#page=9">TI 的走线温升算例</a>、
        <a href="https://digital.pcea.net/issues/december-2023/brooks/">Brooks 与 Adam 的过孔截面分析</a>、
        <a href="https://www.pcbway.com/helpcenter/ordering_parameter_instruction/What_is_the_PCB_Copper_Weight_.html">PCBWay 铜厚说明</a>及
        <a href="https://www.govinfo.gov/content/pkg/GOVPUB-C13-0623ad8ee79f1b1d92b7a3d7465714eb/pdf/GOVPUB-C13-0623ad8ee79f1b1d92b7a3d7465714eb.pdf#page=39">标准铜电阻率表</a>。</p>
    </details>
  );
}

export default function PcbCurrentPage() {
  const [input, setInput] = useState(defaults);
  const [mode, setMode] = useState('width');
  const [inner, setInner] = useState(false);
  const result = calculate(input, mode, inner);
  const update = (name, field) => setInput(previous => ({ ...previous, [name]: field }));
  const renderField = name => <Field key={name} name={name} field={input[name]} update={update} />;

  function changeMode(next) {
    if (next === mode) return;
    if (!result.error) update(mode, inUnit(mode, result[mode], input[mode].unit));
    setMode(next);
  }

  function reset() {
    setInput(defaults);
    setMode('width');
    setInner(false);
  }

  return (
    <Layout title="PCB 线宽与过孔载流计算器" description="根据电流、允许温升与铜厚计算 PCB 内外层走线宽度，估算过孔数量、成品孔径、压降和功耗。">
      <main className={ui.page}>
        <div className={ui.workspace}>
          <header className={ui.header}>
            <div className={ui.title}>
              <span className={ui.icon} aria-hidden="true">
                <svg width="28" height="28" viewBox="0 0 28 28" stroke="currentColor" strokeWidth="2" fill="none">
                  <circle cx="6" cy="7" r="3" /><circle cx="22" cy="21" r="3" />
                  <path d="M9 7h6l7 7v4M6 13v3l5 5h5" strokeLinecap="round" />
                </svg>
              </span>
              <h1 className={styles.heading}>PCB 线宽与过孔载流计算器</h1>
            </div>
            <div className={ui.filterChoice} role="group" aria-label="走线层">
              {[false, true].map(layer => <button key={String(layer)} type="button" aria-pressed={layer === inner}
                onClick={() => setInner(layer)}>{layer ? '内层走线' : '外层走线'}</button>)}
            </div>
          </header>
          <div className={ui.columns + ' ' + styles.columns}>
            <section className={ui.controls + ' ' + styles.traceFields}>
              <div className={ui.sectionTitle}>
                <h2>计算目标</h2>
                <button type="button" className={ui.reset} onClick={reset}>↺ 重置</button>
              </div>
              <div className={ui.modes + ' ' + styles.modes} role="group" aria-label="计算目标">
                {Object.entries(modes).map(([key, name]) =>
                  <button type="button" key={key} aria-pressed={mode === key} onClick={() => changeMode(key)}>{name}</button>)}
              </div>
              <div className={styles.grid}>
                {['current', 'width', 'copper', 'rise', 'length'].filter(key => key !== mode).map(renderField)}
              </div>
            </section>
            <section className={ui.controls + ' ' + styles.viaFields}>
              <h2 className={styles.viaTitle}>过孔参数</h2>
              <div className={styles.grid}>
                {['diameter', 'plating', 'count', 'depth'].map(renderField)}
              </div>
              <p className={ui.hint}>孔径填电镀后的内径，通孔长度通常等于板厚。孔壁铜厚请查板厂镀铜规格，和走线铜厚分开填写。</p>
              <div className={styles.ambient}>{renderField('ambient')}</div>
              <p className={ui.hint}>环境温度、走线长度和过孔长度用于估算直流损耗。</p>
            </section>
            <div className={ui.visuals + ' ' + styles.headline}>
              <Summary result={result} mode={mode} setCount={count => update('count', { value: String(count), unit: '个' })} />
            </div>
            <section className={ui.visuals + ' ' + styles.breakdown} aria-label="走线与过孔计算明细">
              <Details result={result} />
            </section>
          </div>
          <Comparison result={result} />
          <Method />
          <footer className={ui.notes}>
            <span>供直流初步选型。实际载流能力和温升请结合板厂公差、铺铜与散热条件实测确认。</span>
            <Link to="/">返回首页</Link>
          </footer>
        </div>
      </main>
    </Layout>
  );
}
