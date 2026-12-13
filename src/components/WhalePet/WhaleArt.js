import React, { useId, useRef } from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import styles from './styles.module.css';
import usePuppetMotion from './usePuppetMotion';
import { KNEE, ANKLE } from './posture';
import { WalkingArt } from './WalkingArt';

// Locations in the transparent part sheet. Each part has artwork under its joint.
const parts = {
  face: [0, 0, 418, 416], blink: [418, 0, 418, 416], pout: [836, 0, 418, 416],
  hair: [2, 423, 414, 400], dress: [422, 435, 413, 357], tail: [864, 446, 385, 348],
  arm: [145, 848, 142, 396], leg: [526, 846, 203, 400],
};
const eyes = [
  { opening: 'M139 278Q140 259 160 255Q176 252 184 266Q193 285 182 297Q164 306 148 297Q139 291 139 278Z',
    iris: 'M151 276Q151 258 164 256Q179 252 186 270Q193 291 179 299Q152 307 151 276Z' },
  { opening: 'M242 273Q246 255 261 255Q279 253 288 268Q296 286 281 296Q265 304 250 297Q240 291 242 273Z',
    iris: 'M243 275Q245 255 258 255Q275 251 280 270Q284 288 274 298Q247 306 243 275Z' },
];
export const PUPPET = { width: 458, height: 528, neckX: 223, neckY: 249 };

export default function WhaleArt({ still = false, paused = false, pose = 'rest', travel, talking = false }) {
  const atlas = useBaseUrl('/img/whale-pet/puppet.webp');
  const thumbnail = useBaseUrl('/img/whale-pet/deepseek-girl.webp');
  const prefix = 'kw' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const root = useRef(null);
  usePuppetMotion(root, { pose, travel, talking, active: !still && !paused });
  const id = (name) => prefix + '-' + name;
  const clip = (name) => 'url(#' + id(name) + ')';
  const piece = (name, x, y, width, height) => <use href={'#' + id(name)} {...{ x, y, width, height }} />;
  function limb(side, isLeg) {
    const name = isLeg ? 'leg' : 'arm';
    const left = side === 'L';
    const x = isLeg ? (left ? 193 : 253) : (left ? 159 : 285);
    const y = isLeg ? 418 : 280;
    const width = isLeg ? 62 : 51;
    const size = isLeg ? 97 : 122;
    return <g id={id(name+side)} transform={`translate(${x} ${y})`}>
      <g data-bone={name + side}>
        <g transform={left ? undefined : 'scale(-1 1)'}>
          <g data-bone={name + 'Tip' + side}>
            <g clipPath={clip(name + 'Lower')}>{piece(name, -width / 2, -6, width, size)}</g>
          </g>
          <g clipPath={clip(name + 'Upper')}>{piece(name, -width / 2, -6, width, size)}</g>
        </g>
      </g>
    </g>;
  }
  function shoe(side) {
    // The shoes stay in front of the spreading hem as the knees fold behind it.
    return <g transform={`translate(${side === 'L' ? 193 : 253} 418)`}>
      <g data-bone={'shoe' + side}>
        <g transform={side === 'R' ? 'scale(-1 1)' : undefined} clipPath={clip('shoe')}>
          {piece('leg', -31, -6, 62, 97)}
        </g>
      </g>
    </g>;
  }
  return (
    <span className={styles.whale} aria-hidden="true">
      <span className={styles.shadow} />
      {still ? <img className={styles.thumbnail} src={thumbnail} alt="" draggable={false} /> :
          <svg ref={root} className={styles.characterImage}
            viewBox="0 0 458 528" preserveAspectRatio="xMidYMax meet" focusable="false">
            <defs>
              <image id={id('atlas')} href={atlas} width="1254" height="1254" />
              {Object.entries(parts).map(([name, rect]) => <symbol key={name} id={id(name)} viewBox={rect.join(' ')} preserveAspectRatio="none">
                <use href={'#' + id('atlas')} />
              </symbol>)}
              {['arm', 'leg'].map(name => {
                const joint = name === 'arm' ? 39 : KNEE;
                return <React.Fragment key={name}>
                  <clipPath id={id(name + 'Upper')}><rect x="-36" y="-10" width="72" height={joint + 12} /></clipPath>
                  <clipPath id={id(name + 'Lower')}><rect x="-36" y={joint - 3} width="72" height={name === 'leg' ? ANKLE - joint + 6 : 90} /></clipPath>
                </React.Fragment>;
              })}
              <clipPath id={id('shoe')}><rect x="-36" y="66" width="72" height="32" /></clipPath>
              <clipPath id={id('bodice')}><rect x="85" y="248" width="280" height="85" /></clipPath>
              <clipPath id={id('hem')}><rect x="85" y="331" width="280" height="135" /></clipPath>
              <clipPath id={id('seatedHem')}><path d="M95 399 Q148 395 180 414 Q223 440 266 414 Q298 395 351 399 V520 H95Z" /></clipPath>
              <clipPath id={id('expression')}><ellipse cx="213" cy="280" rx="95" ry="64" /></clipPath>
              {eyes.map((e,i) => <React.Fragment key={i}>
                <clipPath id={id('eye'+i)}><path d={e.opening} /></clipPath>
                <clipPath id={id('iris'+i)}><path d={e.iris} /></clipPath>
              </React.Fragment>)}
            </defs>
            <g data-bone="root">
              <g data-bone="hair">{piece('hair', 52, 101, 345, 350)}</g>
              <g data-bone="torso">
                <g data-bone="tail">{piece('tail', 254, 314, 175, 159)}</g>
                {limb('L', true)}{limb('R', true)}
                <g data-bone="dress"><g clipPath={clip('hem')}>{piece('dress', 88, 252, 274, 209)}</g></g>
                <g clipPath={clip('bodice')}>{piece('dress', 88, 252, 274, 209)}</g>
                <g data-bone="seatedShins" clipPath={clip('seatedHem')} opacity="0">
                  <use href={'#'+id('legL')} /><use href={'#'+id('legR')} />
                </g>
                {shoe('L')}{shoe('R')}
                {limb('L', false)}
                {limb('R', false)}
              </g>
              <g data-bone="head">
                <g transform="translate(58 -4) scale(.79)">
                  {piece('face',0,0,418,416)}
                  {eyes.map((e,i) => <g key={i} clipPath={clip('eye'+i)}>
                    <path d={e.opening} fill="#fff7f4" />
                    <g data-eye="iris"><g clipPath={clip('iris'+i)}>{piece('face',0,0,418,416)}</g></g>
                  </g>)}
                  <g data-bone="mouth" opacity="0"><ellipse cx="214" cy="319" rx="11.5" ry="5" fill="#ad515d" /><path d="M206 321Q214 317 222 321Q215 325 206 321" fill="#f09d9d" /></g>
                  <g clipPath={clip('expression')}>
                    <g data-bone="blink" opacity="0">{piece('blink',0,0,418,416)}</g>
                    <g data-bone="pout" opacity="0">{piece('pout',0,0,418,416)}</g>
                  </g>
                </g>
              </g>
            </g>
            <WalkingArt prefix={prefix} />
          </svg>}
    </span>
  );
}
