import React, { useEffect, useId, useRef } from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import styles from './styles.module.css';

// Paths trace the two eye openings, irises and boots in the 458 × 528 illustration.
const eyes = [
  { opening: 'M151 220 Q152 205 165 204 Q178 200 184 213 Q190 225 185 232 Q179 238 164 235 Q152 234 151 220Z',
    iris: 'M160 220 Q160 205 169 203 Q180 202 185 216 Q190 232 178 236 Q163 239 160 220Z',
    lid: 'M151 220 Q166 232 187 220' },
  { opening: 'M230 213 Q232 199 244 196 Q260 193 268 204 Q275 217 266 224 Q253 232 237 227 Q230 224 230 213Z',
    iris: 'M233 214 Q232 199 243 196 Q257 192 263 207 Q267 221 257 228 Q238 234 233 214Z',
    lid: 'M230 213 Q249 226 271 208' },
];
const boots = [
  'M147 465 Q169 474 192 464 L199 523 H143Z',
  'M240 466 Q259 474 278 461 L291 519 H229Z',
];

function useGaze(svg, eyeLine, active) {
  useEffect(() => {
    if (!active) return undefined;
    const art = svg.current;
    const anchor = eyeLine.current;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let point;
    const center = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      art.style.removeProperty('--look-x');
      art.style.removeProperty('--look-y');
    };
    const paint = () => {
      frame = 0;
      const face = anchor.getBoundingClientRect();
      const dx = point.x - (face.left + face.width / 2);
      const dy = point.y - (face.top + face.height / 2);
      const distance = Math.max(42, Math.hypot(dx, dy));
      art.style.setProperty('--look-x', (dx / distance * 8).toFixed(2) + 'px');
      art.style.setProperty('--look-y', (dy / distance * 4).toFixed(2) + 'px');
    };
    const track = (event) => {
      if (motion.matches || event.pointerType === 'touch') { center(); return; }
      point = { x: event.clientX, y: event.clientY };
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const leave = (event) => { if (!event.relatedTarget) center(); };
    window.addEventListener('pointermove', track, { passive: true });
    window.addEventListener('pointerout', leave);
    window.addEventListener('blur', center);
    motion.addEventListener('change', center);
    return () => {
      center();
      window.removeEventListener('pointermove', track);
      window.removeEventListener('pointerout', leave);
      window.removeEventListener('blur', center);
      motion.removeEventListener('change', center);
    };
  }, [svg, eyeLine, active]);
}

export default function WhaleArt({ still = false, paused = false }) {
  const url = useBaseUrl('/img/whale-pet/deepseek-girl.webp');
  const prefix = 'whale-' + useId().replace(/:/g, '');
  const svg = useRef(null);
  const eyeLine = useRef(null);
  useGaze(svg, eyeLine, !still && !paused);
  const id = (name) => prefix + '-' + name;
  const clip = (name) => 'url(#' + id(name) + ')';
  const art = '#' + id('art');
  return (
    <span className={styles.whale} aria-hidden="true">
      <span className={styles.shadow} />
      {still ? <img className={styles.thumbnail} src={url} alt="" draggable={false} /> : (
        <svg ref={svg} className={styles.characterImage} viewBox="0 0 458 528" preserveAspectRatio="xMidYMax meet" focusable="false">
          <defs>
            <image id={id('art')} href={url} width="458" height="528" />
            <linearGradient id={id('sclera')} x2="0" y2="1">
              <stop stopColor="#b9b0c9" /><stop offset=".48" stopColor="#faf6fc" /><stop offset="1" stopColor="#fffaf6" />
            </linearGradient>
            <clipPath id={id('body')}><path clipRule="evenodd" d={'M0 0H458V528H0Z ' + boots.join(' ')} /></clipPath>
            {boots.map((d, i) => <clipPath key={i} id={id('boot' + i)}><path d={d} /></clipPath>)}
            {eyes.map(({opening, iris}, i) => (
              <React.Fragment key={i}>
                <clipPath id={id('eye' + i)}><path d={opening} /></clipPath>
                <clipPath id={id('iris' + i)}><path d={iris} /></clipPath>
              </React.Fragment>
            ))}
          </defs>
          {boots.map((_, i) => <g key={i} className={i ? styles.rightBoot : styles.leftBoot}><use href={art} clipPath={clip('boot' + i)} /></g>)}
          <use href={art} clipPath={clip('body')} />
          <rect ref={eyeLine} x="204" y="215" width="2" height="2" fill="none" />
          <g>
            {eyes.map(({opening, lid}, i) => (
              <g key={i} clipPath={clip('eye' + i)}>
                <path d={opening} fill={clip('sclera')} />
                <g className={styles.iris}><use href={art} clipPath={clip('iris' + i)} /></g>
                <g className={styles.lid}>
                  <path d={opening} fill="#ffe7db" />
                  <path d={lid} fill="none" stroke="#55303d" strokeWidth="3" strokeLinecap="round" />
                </g>
              </g>
            ))}
          </g>
        </svg>
      )}
    </span>
  );
}
