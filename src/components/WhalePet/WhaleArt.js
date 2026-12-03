import React, { useEffect, useId, useRef } from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import styles from './styles.module.css';

// All coordinates are measured on the 458 × 528 standing portrait.
const eyes = [
  { opening: 'M151 220 Q152 205 165 204 Q178 200 184 213 Q190 225 185 232 Q179 238 164 235 Q152 234 151 220Z',
    iris: 'M160 220 Q160 205 169 203 Q180 202 185 216 Q190 232 178 236 Q163 239 160 220Z',
    lid: 'M151 220 Q166 232 187 220' },
  { opening: 'M230 213 Q232 199 244 196 Q260 193 268 204 Q275 217 266 224 Q253 232 237 227 Q230 224 230 213Z',
    iris: 'M233 214 Q232 199 243 196 Q257 192 263 207 Q267 221 257 228 Q238 234 233 214Z',
    lid: 'M230 213 Q249 226 271 208' },
];
// Each pair of adjacent bands shares the same displacement at its seam.
// The hair and head turn most, followed by the shoulders. The feet stay planted.
const joints = [
  { y: 0, dx: 31, dy: 11 }, { y: 265, dx: 12, dy: 6 },
  { y: 345, dx: 5, dy: 2 }, { y: 528, dx: 0, dy: 0 },
];
const bands = joints.slice(0, -1);

function bend(top, bottom, x, y) {
  const height = bottom.y - top.y;
  const skew = (bottom.dx - top.dx) * x / height;
  const stretch = (bottom.dy - top.dy) * y / height;
  return `matrix(1,0,${skew},${1 + stretch},${x * top.dx - skew * top.y},${y * top.dy - stretch * top.y})`;
}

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
      bands.forEach((_, i) => art.style.removeProperty('--bend-' + i));
    };
    const paint = () => {
      frame = 0;
      const face = anchor.getBoundingClientRect();
      const dx = point.x - (face.left + face.width / 2);
      const dy = point.y - (face.top + face.height / 2);
      const distance = Math.max(42, Math.hypot(dx, dy));
      art.style.setProperty('--look-x', (dx / distance * 8).toFixed(2) + 'px');
      art.style.setProperty('--look-y', (dy / distance * 4).toFixed(2) + 'px');
      bands.forEach((top, i) => {
        art.style.setProperty('--bend-' + i, bend(top, joints[i + 1], dx / distance, dy / distance));
      });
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

export default function WhaleArt({ still = false, paused = false, pose = 'rest' }) {
  const url = useBaseUrl('/img/whale-pet/deepseek-girl.webp');
  const atlas = useBaseUrl('/img/whale-pet/poses.webp');
  const illustrated = ['carried', 'sit', 'walk', 'chase', 'wave'].includes(pose);
  const prefix = 'whale-' + useId().replace(/:/g, '');
  const svg = useRef(null);
  const eyeLine = useRef(null);
  useGaze(svg, eyeLine, !still && !paused && !illustrated);
  const id = (name) => prefix + '-' + name;
  const clip = (name) => 'url(#' + id(name) + ')';
  const art = '#' + id('art');
  return (
    <span className={styles.whale} aria-hidden="true">
      <span className={styles.shadow} />
      {still ? <img className={styles.thumbnail} src={url} alt="" draggable={false} /> : (
        <>
        <span className={styles.poseWindow} hidden={!illustrated}>
          <img className={styles.poseSheet} src={atlas} width="1080" height="720" alt="" draggable={false} />
        </span>
        <svg ref={svg} className={styles.characterImage} style={illustrated ? { display: 'none' } : undefined} viewBox="0 0 458 528" preserveAspectRatio="xMidYMax meet" focusable="false">
          <defs>
            <image id={id('art')} href={url} width="458" height="528" />
            <linearGradient id={id('sclera')} x2="0" y2="1">
              <stop stopColor="#b9b0c9" /><stop offset=".48" stopColor="#faf6fc" /><stop offset="1" stopColor="#fffaf6" />
            </linearGradient>
            {bands.map((top, i) => <clipPath key={i} id={id('band' + i)}>
              <rect x="0" y={top.y} width="458" height={joints[i + 1].y - top.y + 1} />
            </clipPath>)}
            {eyes.map(({opening, iris}, i) => (
              <React.Fragment key={i}>
                <clipPath id={id('eye' + i)}><path d={opening} /></clipPath>
                <clipPath id={id('iris' + i)}><path d={iris} /></clipPath>
              </React.Fragment>
            ))}
          </defs>
          {bands.map((_, i) => <g key={i} className={styles.joint} style={{ transform: `var(--bend-${i}, none)` }}>
            <use href={art} clipPath={clip('band' + i)} />
          </g>)}
          <rect ref={eyeLine} x="204" y="215" width="2" height="2" fill="none" />
          <g className={styles.joint} style={{ transform: 'var(--bend-0, none)' }}>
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
        </>
      )}
    </span>
  );
}
