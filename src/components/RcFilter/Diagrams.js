import React, { useId, useState } from 'react';
import { display, response } from './calculate';
import styles from './styles.module.css';

export function Circuit({ highpass, result }) {
  const part = key => key.toUpperCase() + (result.error ? '' : '  ' + display(key, result[key], 5));
  return (
    <div className={styles.diagram}>
      <svg viewBox="0 0 410 148" role="img" aria-label={highpass
        ? '高通滤波电路，电容串联，电阻接地，取电阻两端电压作为输出'
        : '低通滤波电路，电阻串联，电容接地，取电容两端电压作为输出'}>
        <g stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M60 49H126 M194 49H350 M247 49V67 M247 111V124 M232 124H262 M237 130H257 M242 136H252" />
          <circle cx="55" cy="49" r="4.5" />
          <circle cx="355" cy="49" r="4.5" />
          <circle cx="247" cy="49" r="3.5" fill="currentColor" />
          <g className={styles.component}>
            {highpass ? <>
              <path d="M126 49H154 M154 32V66 M166 32V66 M166 49H194" />
              <path d="M247 67l-9 4 18 7-18 7 18 8-18 7 18 7-9 4" />
            </> : <>
              <path d="M126 49l6-10 11 20 11-20 12 20 11-20 11 20 6-10" />
              <path d="M247 67V83 M228 83H266 M228 95H266 M247 95V111" />
            </>}
          </g>
        </g>
        <g fill="currentColor" fontWeight="600" fontSize="17" textAnchor="middle">
          <text x="55" y="79">Vin</text><text x="355" y="79">Vout</text>
          <text className={styles.component} x="160" y="22">{part(highpass ? 'c' : 'r')}</text>
          <text className={styles.component} x="214" y="95" textAnchor="end">{part(highpass ? 'r' : 'c')}</text>
        </g>
      </svg>
    </div>
  );
}

const ticks = [-2, -1, 0, 1, 2];
const yTicks = [0, -10, -20, -30, -40];
const yPosition = dB => -dB * 2.5;
const xPosition = decades => (decades + 2) * 25;

function curve(highpass) {
  return Array.from({ length: 161 }, (_, i) => {
    const decades = i / 40 - 2;
    return (i ? 'L' : 'M') + xPosition(decades) + ',' + yPosition(response(highpass, decades).gain);
  }).join(' ');
}

const paths = [curve(false), curve(true)];

export function ResponsePlot({ highpass, result }) {
  const gradient = useId();
  const [probe, setProbe] = useState(0);
  const { gain, phase } = response(highpass, probe);
  const position = { left: xPosition(probe) + '%', top: yPosition(gain) + '%' };
  const readout = display('f', result.f * 10 ** probe, 5) + '  ·  ' +
    gain.toFixed(2) + ' dB  ·  ' + (phase > 0 ? '+' : '') + phase.toFixed(1) + '°';
  const path = paths[Number(highpass)];
  function inspect(event) {
    const box = event.currentTarget.getBoundingClientRect();
    const offset = (event.clientX - box.left) / box.width;
    setProbe(Math.max(-2, Math.min(2, offset * 4 - 2)));
  }
  return (
    <div className={styles.chart}>
      <div className={styles.chartHeading}>
        <h2>幅频响应</h2>
        <span>{readout}</span>
      </div>
      <div className={styles.graph}>
        <div className={styles.plot} onPointerMove={inspect} onPointerDown={inspect}
          onPointerLeave={event => { if (event.pointerType === 'mouse') setProbe(0); }}
          role="slider" tabIndex={0} aria-label="查看不同频率的增益和相位"
          aria-valuemin={-2} aria-valuemax={2} aria-valuenow={Number(probe.toFixed(2))} aria-valuetext={readout}
          onKeyDown={event => {
            const points = { ArrowLeft: probe - 0.05, ArrowDown: probe - 0.05, ArrowRight: probe + 0.05,
              ArrowUp: probe + 0.05, Home: -2, End: 2, Escape: 0 };
            if (!Object.hasOwn(points, event.key)) return;
            event.preventDefault();
            setProbe(Math.max(-2, Math.min(2, Number(points[event.key].toFixed(2)))));
          }}>
          {yTicks.map(tick => <span key={tick} className={styles.yGrid} style={{ top: yPosition(tick) + '%' }}>
            <span>{tick === 0 ? '0 dB' : tick}</span>
          </span>)}
          {ticks.map(tick => <span key={tick} className={styles.xGrid} data-center={tick === 0} data-minor={Math.abs(tick) === 1}
            style={{ left: xPosition(tick) + '%' }}>
            <span>{display('f', result.f * 10 ** tick, tick === 0 ? 5 : 3)}</span>
          </span>)}
          <svg className={styles.trace} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id={gradient} x1="0%" x2="0%" y1="0%" y2="100%">
                <stop offset="0%" stopColor="currentColor" stopOpacity=".2" />
                <stop offset="100%" stopColor="currentColor" stopOpacity=".015" />
              </linearGradient>
            </defs>
            <path d={path + ' V100H0Z'} fill={'url(#' + gradient + ')'} />
            <path d={path} fill="none" stroke="currentColor" strokeWidth="2.8" vectorEffect="non-scaling-stroke" />
          </svg>
          <span className={styles.cutoff} style={{ top: yPosition(response(false, 0).gain) + '%' }}>
            <span style={highpass ? { left: 10 } : { right: 10 }}>−3 dB</span>
          </span>
          <span className={styles.probe} style={position} />
        </div>
      </div>
    </div>
  );
}
