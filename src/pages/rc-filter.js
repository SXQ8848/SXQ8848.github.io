import React, { useEffect, useState } from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import { useLocation } from '@docusaurus/router';
import { calculate, defaults, inputs, labels, parseField, scale } from '../components/RcFilter/calculate';
import { Field, Metric, WaveIcon } from '../components/RcFilter/Fields';
import { Circuit, ResponsePlot } from '../components/RcFilter/Diagrams';
import styles from '../components/RcFilter/styles.module.css';

const modes = { rc: '频率与周期', r: '求电阻', c: '求电容', standard: 'E24 选型' };

function FilterChoice({ highpass, change }) {
  return (
    <div role="group" aria-label="滤波类型" className={styles.filterChoice}>
      {[false, true].map(high => (
        <button key={String(high)} type="button" aria-pressed={highpass === high} onClick={() => change(high)}>
          <svg width="20" height="18" viewBox="0 0 20 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d={high ? 'M2 15L9 5Q10 3 13 3H18' : 'M2 3H7Q10 3 11 5L18 15'} />
          </svg>
          {high ? '高通' : '低通'}
        </button>
      ))}
    </div>
  );
}

function Results({ result, mode, target }) {
  if (result.error) return <div role="alert" className={styles.warning}>{result.error}</div>;
  const standard = mode === 'standard';
  const delta = result.delta * 100;
  const primary = standard ? ['r', 'c'] : mode === 'rc' ? ['f', 't'] : [mode];
  const details = mode === 'rc' ? ['tau'] : ['f', 't', 'tau'];
  return (
    <section className={styles.result} aria-label="计算结果" aria-live="polite" aria-atomic="true">
      <div className={styles.primaryValues}>
        {primary.map(key => <Metric key={key} name={key} value={scale(key, result[key])}
          label={key === 'f' ? <>截止频率 f<sub>c</sub></> : key === 't' ? '截止周期 T' : labels[key] + ' ' + key.toUpperCase()} />)}
      </div>
      {details.map(key => {
        const { value, unit } = scale(key === 'tau' ? 't' : key, result[key]);
        return <div key={key} className={styles.detail}>
          <span>{key === 'tau' ? '时间常数 τ' : (standard ? '实际' : '') + labels[key]}</span>
          <strong>{value} {unit}</strong>
        </div>;
      })}
      {standard && <div className={styles.detail}>
        <span>{labels[target]}偏差</span>
        <strong>{delta >= 0.0005 ? '+' : ''}{Math.abs(delta) < 0.0005 ? '0' : delta.toFixed(3)}%</strong>
      </div>}
    </section>
  );
}

function initialFields(search) {
  const query = new URLSearchParams(search);
  const fields = { ...defaults };
  for (const key of ['r', 'c']) {
    const field = { value: query.get(key) || '', unit: query.get(key + 'u') };
    if (field.value.length <= 24 && parseField(key, field)) fields[key] = field;
  }
  return fields;
}

export default function RcFilterPage() {
  const { search } = useLocation();
  const [fields, setFields] = useState(defaults);
  const [highpass, setHighpass] = useState(false);
  const [mode, setMode] = useState('rc');
  const [target, setTarget] = useState('f');
  useEffect(() => { setFields(initialFields(search)); }, [search]);
  const result = calculate(fields, mode, target);
  const update = (key, field) => setFields(prev => ({ ...prev, [key]: field }));

  function chooseMode(next) {
    if (next === mode) return;
    // Carry the current design over when an output becomes an input.
    if (!result.error) {
      const previous = inputs(mode, target);
      const values = { ...fields };
      for (const key of inputs(next, target)) {
        if (!previous.includes(key)) values[key] = scale(key, result[key], 12);
      }
      setFields(values);
    }
    setMode(next);
  }

  function chooseTarget(key) {
    if (target === key) return;
    const previous = parseField(target, fields[target]);
    if (previous && Number.isFinite(1 / previous)) update(key, scale(key, 1 / previous, 12));
    setTarget(key);
  }

  function reset() {
    setFields(defaults);
    setMode('rc');
    setTarget('f');
    setHighpass(false);
  }

  return (
    <Layout title="RC 滤波电路计算器" description="计算一阶 RC 低通和高通滤波器的截止频率、周期、时间常数，反算电阻和电容，查看电路图及幅频响应。">
      <main className={styles.page}>
        <div className={styles.workspace}>
          <header className={styles.header}>
            <div className={styles.title}><WaveIcon /><h1>RC 滤波电路计算器</h1></div>
            <FilterChoice highpass={highpass} change={setHighpass} />
          </header>
          <div className={styles.columns}>
            <div className={styles.controls}>
              <div className={styles.sectionTitle}>
                <h2>计算目标</h2>
                <button className={styles.reset} type="button" onClick={reset}>
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" strokeWidth="1.8" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3v5h5M3.4 8a7 7 0 1 1 .2 5" /></svg>
                  重置
                </button>
              </div>
              <div className={styles.modes} role="group" aria-label="计算目标">
                {Object.entries(modes).map(([key, label]) =>
                  <button type="button" key={key} onClick={() => chooseMode(key)} aria-pressed={mode === key}>{label}</button>)}
              </div>
              {mode !== 'rc' &&
                <div className={styles.target} role="group" aria-label="已知参数">
                  {['f', 't'].map(key =>
                    <button key={key} type="button" aria-pressed={target === key} onClick={() => chooseTarget(key)}>
                      {key === 'f' ? <>已知频率 f<sub>c</sub></> : '已知周期 T'}
                    </button>)}
                </div>}
              <div className={styles.fields}>
                {inputs(mode, target).map(name => <Field key={name} name={name} field={fields[name]} update={update} />)}
              </div>
              <Results result={result} mode={mode} target={target} />
              {mode === 'standard' && <p className={styles.hint}>在 10 Ω 至 10 MΩ、1 pF 至 100 μF 的 E24 标称值中，按{labels[target]}偏差最小选取。</p>}
              <div className={styles.formulas}>
                <span>f<sub>c</sub> = 1 / (2πRC)</span>
                <span>T = 1 / f<sub>c</sub> = 2πRC</span>
                <span>τ = RC</span>
              </div>
            </div>
            <div className={styles.visuals}>
              <div className={styles.sectionTitle}>
                <h2>电路原理图</h2>
                <span>{highpass ? '高频通过，低频衰减' : '低频通过，高频衰减'}</span>
              </div>
              <Circuit highpass={highpass} result={result} />
              {result.error ? <div className={styles.noPlot}>输入有效参数后显示幅频响应</div> :
                <ResponsePlot highpass={highpass} result={result} />}
            </div>
          </div>
          <footer className={styles.notes}>
            <span>按理想一阶 RC 电路计算，忽略信号源内阻和负载。截止频率处，输出幅度约为输入的 70.7%。</span>
            <Link to="/">返回首页</Link>
          </footer>
        </div>
      </main>
    </Layout>
  );
}
