import React, { useState } from 'react';
import Link from '@docusaurus/Link';
import { calculate, defaults, scale } from './calculate';
import { Field, Metric, WaveIcon } from './Fields';
import styles from './styles.module.css';

export default function QuickFilter() {
  const [fields, setFields] = useState(defaults);
  const update = (name, field) => setFields(old => ({ ...old, [name]: field }));
  const result = calculate(fields);
  const query = new URLSearchParams();
  if (!result.error) {
    for (const key of ['r', 'c']) {
      if (fields[key].value !== defaults[key].value || fields[key].unit !== defaults[key].unit) {
        query.set(key, fields[key].value.trim());
        query.set(key + 'u', fields[key].unit);
      }
    }
  }
  return (
    <section aria-label="RC 滤波电路计算" className={styles.quick}>
      <div className={styles.quickTitle}><WaveIcon />RC 滤波计算</div>
      <div className={styles.quickInputs}>
        {['r', 'c'].map(name => <Field key={name} name={name} field={fields[name]} update={update} compact />)}
      </div>
      <div className={styles.quickResults} aria-live="polite">
        {result.error ? <span className={styles.error}>{result.error}</span> : <>
          <Metric label="截止频率" name="f" value={scale('f', result.f, 5)} />
          <Metric label="周期 T" name="t" value={scale('t', result.t, 5)} />
        </>}
      </div>
      <Link to={'/rc-filter' + (query.toString() ? '?' + query : '')} className={styles.open} aria-label="打开完整 RC 滤波电路计算器">
        完整计算
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 7V3h4m2 10h4V9M9 3h4v4M7 13H3V9" />
        </svg>
      </Link>
    </section>
  );
}
