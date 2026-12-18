import React, { useState } from 'react';
import { comparison, format as fmt } from './calculate';
import ui from '../RcFilter/styles.module.css';
import styles from './styles.module.css';

function CrossSections({ result }) {
  const { width, copper, diameter, plating, inner } = result;
  // Independent scales keep the thin copper layer and barrel visible at small sizes.
  const w = 43 + 96 * width / (width + 0.85);
  const t = 7 + 25 * copper / (copper + 0.04);
  const r = 14 + 24 * diameter / (diameter + 0.3);
  const wall = 4 + 11 * plating / (plating + 0.02);
  return (
    <div className={styles.drawing}>
      <div>
        <svg viewBox="0 0 180 96" aria-hidden="true">
          <rect x="9" y="60" width="162" height="25" rx="3" className={styles.board} />
          {inner && <rect x="9" y={50 - t} width="162" height={10 + t} rx="2" className={styles.board} />}
          <rect x={90 - w/2} y={60 - t} width={w} height={t} rx="1.5" className={styles.copper} />
          <path d="M14 68h152M14 77h152" stroke="var(--curve)" strokeDasharray="4 3" opacity=".55" />
          <g stroke="currentColor" fill="none">
            <path d={'M' + (90 - w/2) + ' 17h' + w + 'm0 -5v10m-' + w + ' -10v10'} />
            <path d={'M' + (90 + w/2) + ' ' + (60 - t) + 'H170M' + (90 + w/2) + ' 60H170M166 60v-' + t} />
          </g>
          <text x="90" y="12">W</text>
          <text x="175" y={64 - t/2}>t</text>
        </svg>
        <strong>{inner ? '内层' : '外层'}走线截面</strong>
        <span>W {fmt(width)} mm · t {fmt(copper * 1000)} μm</span>
      </div>
      <div>
        <svg viewBox="0 0 180 96" aria-hidden="true">
          <circle cx="90" cy="48" r={r + wall} className={styles.copper} />
          <circle cx="90" cy="48" r={r} fill="var(--input)" />
          <g stroke="currentColor" fill="none">
            <path d={'M' + (90 - r) + ' 48h' + (2*r) + 'm0 -4v8m-' + (2*r) + ' -8v8'} />
            <path d={'M' + (90 + (r + wall/2)*0.86) + ' ' + (48 - (r + wall/2)*0.51) + 'L136 16h16'} />
          </g>
          <text x="90" y="43">d</text><text x="160" y="19">p</text>
        </svg>
        <strong>单孔铜环截面</strong>
        <span>d {fmt(diameter)} mm · p {fmt(plating * 1000)} μm</span>
      </div>
    </div>
  );
}

export function Summary({ result, mode, setCount }) {
  if (result.error) return <div role="alert" className={ui.warning}>{result.error}</div>;
  const { width, copper, current, required, count } = result;
  const [label, value, unit, detail] = {
    width: ['所需线宽', width, 'mm', fmt(width / 0.0254) + ' mil'],
    current: ['走线估算电流', current, 'A', '温升 ' + fmt(result.rise) + ' °C'],
    copper: ['所需铜厚', copper * 1000, 'μm', '约 ' + fmt(copper / 0.035) + ' oz'],
  }[mode];
  const short = count < required;
  return (
    <section className={styles.summary} aria-label="计算结果" aria-live="polite">
        <div className={styles.pair}>
          <div><span>{label}</span><strong data-metric={mode}>{fmt(value, 5)} <small>{unit}</small></strong><span>{detail}</span></div>
          <div><span>等截面所需过孔</span><strong data-metric="required">{required} <small>个</small></strong>
            <span>按成品孔径 {fmt(result.diameter)} mm</span></div>
        </div>
        <div className={styles.status} data-short={short}>
          <span>已设 {count} 个，{short ? '还差 ' + (required - count) + ' 个' : '总铜截面达到走线截面要求'}</span>
          {count !== required && <button type="button" onClick={() => setCount(required)}>改用 {required} 个</button>}
        </div>
    </section>
  );
}

export function Details({ result }) {
  if (result.error) return null;
  const { count, minDiameter, equivalent, perVia, singleEquivalent } = result;
  return (
    <>
      <CrossSections result={result} />
      <div className={styles.stats}>
        <span>走线截面 <strong>{fmt(result.area)} mm²</strong></span>
        <span>并联铜截面 <strong>{fmt(result.total)} mm²</strong></span>
        <span>单孔铜截面 <strong>{fmt(result.single)} mm²</strong></span>
        <span>每孔分流 <strong>{fmt(perVia)} A</strong></span>
        <span>单孔参考电流 <strong>{fmt(singleEquivalent)} A</strong></span>
        <span>并联参考电流 <strong data-metric="viaCurrent">{fmt(equivalent)} A</strong></span>
      </div>
      <p className={ui.hint}>按 {count} 个孔匹配走线截面，{minDiameter > 0
        ? <>成品孔径下限约为 <b>{fmt(minDiameter, 5)} mm</b>。</>
        : '孔径可按板厂工艺下限选取。'}参考电流按等截面走线折算，仅供比较。</p>
      <div className={styles.lossTitle}><h2>直流损耗</h2><span>按铜温 {fmt(result.temperature)} °C</span></div>
      <table className={styles.table} aria-label="直流损耗">
        <thead><tr><th>路径</th><th>电阻 / mΩ</th><th>压降 / mV</th><th>功耗 / mW</th></tr></thead>
        <tbody>{[['trace', '走线'], ['vias', '并联过孔'], ['path', '合计']].map(([id, name]) =>
          <tr key={id}><th scope="row">{name}</th>
            {['resistance', 'drop', 'power'].map(key => <td key={key}>{fmt(result[id][key])}</td>)}
          </tr>)}</tbody>
      </table>
    </>
  );
}

export function Comparison({ result }) {
  const [via, setVia] = useState(false);
  if (result.error) return null;
  const titles = via
    ? ['成品孔径 (mm)', '单孔铜截面 (mm²)', '所需孔数 (个)', '等截面参考电流 (A)']
    : ['标称铜厚 (oz)', '铜厚 (μm)', '所需线宽 (mm)', '走线估算电流 (A)'];
  return (
    <section className={styles.comparison}>
      <div className={ui.sectionTitle}>
        <h2>选型对照</h2>
        <div role="group" aria-label="对照参数" className={ui.filterChoice}>
          <button type="button" aria-pressed={!via} onClick={() => setVia(false)}>走线铜厚</button>
          <button type="button" aria-pressed={via} onClick={() => setVia(true)}>过孔孔径</button>
        </div>
      </div>
      <p className={ui.hint}>{via
        ? <>按孔壁铜厚 {fmt(result.plating * 1000)} μm 匹配走线截面。参考电流按 {result.count} 个孔的总铜截面折算。</>
        : <>按 {fmt(result.current)} A 求线宽，按 {fmt(result.width)} mm 的固定线宽估算电流。</>}
        {result.inner ? '内层' : '外层'}，温升 {fmt(result.rise)} °C。</p>
      <table className={styles.table} aria-label="选型对照">
        <thead><tr>{titles.map(title => <th key={title}>{title}</th>)}</tr></thead>
        <tbody>{comparison(result, via).map(row =>
          <tr key={row.size} data-selected={row.selected}>
            <th scope="row">{fmt(row.size)}</th>
            <td>{fmt(row.detail)}</td><td>{via ? row.required : fmt(row.required, 5)}</td><td>{fmt(row.current)}</td>
          </tr>)}</tbody>
      </table>
    </section>
  );
}
