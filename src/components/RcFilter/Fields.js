import React from 'react';
import { labels, parseField, units } from './calculate';
import styles from './styles.module.css';

export function WaveIcon() {
  return (
    <span className={styles.icon} aria-hidden="true">
      <svg width="26" height="26" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 15h4l4-10 6.2 18L20 12l2 3h4" />
      </svg>
    </span>
  );
}

export function Field({ name, field, update, compact = false }) {
  const symbol = { r: 'R', c: 'C', f: <>f<sub>c</sub></>, t: 'T' }[name];
  const label = labels[name];
  const invalid = parseField(name, field) === null;
  return (
    <div className={styles.field}>
      <span className={styles.label}>{!compact && label + ' '}{symbol}</span>
      <div className={styles.control} data-invalid={invalid}>
        <input aria-label={label} aria-invalid={invalid} inputMode="decimal" autoComplete="off" spellCheck={false}
          maxLength={24} placeholder="数值" value={field.value}
          onChange={e => update(name, { ...field, value: e.target.value })} />
        <select aria-label={label + '单位'} value={field.unit}
          onChange={e => update(name, { ...field, unit: e.target.value })}>
          {Object.keys(units[name]).map(unit => <option key={unit}>{unit}</option>)}
        </select>
      </div>
    </div>
  );
}

export function Metric({ label, name, value }) {
  const { value: amount, unit } = value;
  return (
    <div className={styles.metric} data-metric={name}>
      <span>{label}</span>
      <strong>{amount} <small>{unit}</small></strong>
    </div>
  );
}
