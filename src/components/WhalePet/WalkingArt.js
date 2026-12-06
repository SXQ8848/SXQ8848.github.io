import React from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';

const TILE = 362;
// Leave transparent gutters around the sleeve frames for subpixel sampling.
function sleeveWindow(row, frame) {
  const x = 732 + (frame % 3) * 196;
  const y = row * TILE + 8 + Math.floor(frame / 3) * 120;
  return `${x} ${y} 180 104`;
}
// Illustrated joint locations in each view, from hip to ankle. The pivot is
// the hip on the body plate, shared by both legs in profile.
const views = [
  { name: 'side', hip: [245, 289], knee: [253, 301], ankle: [268, 315], pivot: [213, 283], spread: 4 },
  { name: 'front', hip: [215, 276], knee: [222, 291], ankle: [237, 310], pivot: [203, 270], spread: 24 },
  { name: 'back', hip: [244, 280], knee: [251, 293], ankle: [266, 309], pivot: [215, 274], spread: 18 },
];
const degrees = 180 / Math.PI;
const angle = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const length = (a, b) => Math.hypot(b[1] - a[1], b[0] - a[0]);
const acos = x => Math.acos(Math.max(-1, Math.min(1, x)));
const move = (x, y) => `translate(${x.toFixed(2)} ${y.toFixed(2)})`;
const rotate = (a, [x, y]) => `rotate(${a.toFixed(2)} ${x} ${y})`;

export function WalkingArt({ prefix }) {
  const source = useBaseUrl('/img/whale-pet/walk.webp');
  const atlas = prefix + '-walk-atlas';
  return <g data-bone="walking" opacity="0" display="none">
    <defs><image id={atlas} href={source} width="1312" height={TILE * 3} /></defs>
    {views.map(({ name, knee }, row) => {
      const key = prefix + '-walk-' + name;
      const tile = col => <use href={'#' + key + col} width={TILE} height={TILE} />;
      // Diagonal cuts run across the leg, perpendicular to the illustrated shin.
      const slice = (from, to) => <polygon points={`0,${from} 362,${from-250} 362,${to-250} 0,${to}`} />;
      const level = ([x,y]) => y + x * 250 / 362;
      return <g key={name} data-walk-view={name} display="none">
        <defs>
          {[0,1].map(col => <symbol key={col} id={key+col} viewBox={`${col*TILE} ${row*TILE} ${TILE} ${TILE}`}><use href={'#'+atlas} /></symbol>)}
          <clipPath id={key+'thigh'}>{slice(0,level(knee)+4)}</clipPath>
          <clipPath id={key+'shin'}>{slice(level(knee)-4,800)}</clipPath>
        </defs>
        {['far','near'].map(side => <g key={side} data-walk-leg={side} style={side==='far'?{filter:'brightness(.88)'}:undefined}>
          <g data-joint="knee"><g clipPath={'url(#'+key+'shin)'}>{tile(1)}</g></g>
          <g clipPath={'url(#'+key+'thigh)'}>{tile(1)}</g>
        </g>)}
        <g data-walk-body="">
          {tile(0)}
          <svg data-sleeves="" x="122" y="181" width="180" height="104" overflow="hidden" viewBox={sleeveWindow(row,0)}>
            <use href={'#'+atlas} />
          </svg>
        </g>
      </g>;
    })}
  </g>;
}

export function animateWalk(layer) {
  const plates = views.map((view, row) => {
    const el = layer.querySelector('[data-walk-view="'+view.name+'"]');
    return { ...view, row, el, body: el.querySelector('[data-walk-body]'), sleeves: el.querySelector('[data-sleeves]'),
      legs: Array.from(el.querySelectorAll('[data-walk-leg]'), leg => ({
        hip: leg, knee: leg.querySelector('[data-joint="knee"]'),
      })) };
  });
  let current = null, mirror = 1, scale = 0, cycle = 0, lastDistance = 0;
  return (travel, weight, svg, turningFromFront) => {
    const distance = travel.distance - lastDistance;
    lastDistance = travel.distance;
    if (weight < .002) {
      if (current) {
        current.el.setAttribute('display','none');
        layer.setAttribute('display','none');
        layer.setAttribute('opacity','0');
        current = null;
      }
      return;
    }
    if (!current) scale = svg.getScreenCTM()?.a * 1.54 || .5;
    // Each stance covers half a cycle. The planted shoe moves back as the body advances.
    cycle = (cycle + distance / (68 * scale)) % 1;
    const vertical = Math.abs(travel.y);
    const threshold = current === plates[0] ? .54 : .42;
    const view = turningFromFront ? plates[1] : vertical < threshold ? plates[0] : plates[travel.y > 0 ? 1 : 2];
    if (Math.abs(travel.x) > .16) mirror = Math.sign(travel.x);
    if (current !== view) {
      current?.el.setAttribute('display','none');
      view.el.removeAttribute('display');
      current = view;
    }
    layer.removeAttribute('display');
    layer.setAttribute('opacity',weight.toFixed(3));
    const { hip, knee, ankle, pivot, spread } = view;
    const thigh = length(hip,knee), shin = length(knee,ankle), reach = thigh + shin;
    const bob = -2.4 * Math.sin(2 * Math.PI * cycle) ** 2;
    layer.setAttribute('transform',move(223,508) + `scale(${mirror*1.54} 1.54)` + move(-pivot[0],-pivot[1]-reach*.80-12));
    const swingArm = (1 - Math.cos(cycle*2*Math.PI)) / 2;
    for (const [i, leg] of view.legs.entries()) {
      const t = (cycle + i*.5) % 1;
      const swing = Math.max(0,(t-.5)*2);
      const forward = t < .5 ? 1-4*t : -1+2*swing*swing*(3-2*swing);
      const lift = Math.sin(Math.PI*swing);
      const dx = forward * 17 * (view === plates[0] ? 1 : .52);
      const depth = view === plates[0] ? 0 : (view === plates[1] ? 1 : -1) * forward * 5;
      const dy = reach*.80 + depth - lift*11 - bob;
      const d = Math.hypot(dx,dy);
      const upper = Math.atan2(dy,dx) - acos((thigh*thigh+d*d-shin*shin)/(2*thigh*d));
      const lower = upper + acos((d*d-thigh*thigh-shin*shin)/(2*thigh*shin));
      const upperTurn = degrees*(upper-angle(hip,knee)), lowerTurn = degrees*(lower-angle(knee,ankle));
      leg.hip.setAttribute('transform',move(pivot[0]+(i-.5)*spread,pivot[1]+bob) + move(-hip[0],-hip[1]) + rotate(upperTurn,hip));
      leg.knee.setAttribute('transform',rotate(lowerTurn-upperTurn,knee));
    }
    view.body.setAttribute('transform',move(0,bob));
    const sleeve = Math.round(8 * swingArm);
    view.sleeves.setAttribute('viewBox',sleeveWindow(view.row,sleeve));
  };
}
