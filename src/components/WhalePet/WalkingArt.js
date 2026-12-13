import React from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import { phase } from './posture';

const TILE = 362;
// The hips and shoulders are registered to the drawing in each view.
// Shoulder anchors are ordered far, near, just like the legs. In the
// three-quarter front view the near side projects to the left of the hips.
const views = [
  { name: 'side', hip: [245, 289], knee: [253, 301], ankle: [268, 315], pivot: [215, 282], spread: 3,
    shoulders: [[228, 195], [213, 193]], rest: [0, 0] },
  { name: 'front', hip: [215, 276], knee: [222, 291], ankle: [237, 310], pivot: [211, 270], spread: -32,
    shoulders: [[237, 179], [185, 184]], rest: [-18, 16] },
  { name: 'back', hip: [244, 280], knee: [251, 293], ankle: [266, 309], pivot: [215, 271], spread: 28,
    shoulders: [[191, 183], [242, 179]], rest: [14, -14] },
];
const degrees = 180 / Math.PI;
const angle = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const length = (a, b) => Math.hypot(b[1] - a[1], b[0] - a[0]);
const acos = x => Math.acos(Math.max(-1, Math.min(1, x)));
const move = (x, y) => `translate(${x.toFixed(2)} ${y.toFixed(2)})`;
const rotate = (a, [x, y]) => `rotate(${a.toFixed(2)} ${x} ${y})`;

export function WalkingArt({ prefix }) {
  const source = useBaseUrl('/img/whale-pet/walk-parts.webp');
  const atlas = prefix + '-walk-atlas';
  function arm(side) {
    const far = side === 'far';
    return <g data-walk-arm={side} style={far ? {filter:'brightness(.88)'} : undefined}>
      <g transform={far ? 'scale(-.59 .60)' : 'scale(.62 .63)'}>
        <g data-joint="elbow"><use href={'#'+prefix+'-forearm'} /></g>
        <use href={'#'+prefix+'-sleeve'} />
      </g>
    </g>;
  }
  return <g data-bone="walking" opacity="0" display="none">
    <defs><image id={atlas} href={source} width={TILE * 2} height={TILE * 3} /></defs>
    {views.map(({ name, knee, ankle }, row) => {
      const key = prefix + '-walk-' + name;
      const tile = col => <use href={'#' + key + col} width={TILE} height={TILE} />;
      // Diagonal cuts run across the leg, perpendicular to the illustrated shin.
      const slice = (from, to) => <polygon points={`0,${from} 362,${from-250} 362,${to-250} 0,${to}`} />;
      const level = ([x,y]) => y + x * 250 / 362;
      return <g key={name} data-walk-view={name} display="none">
        <defs>
          {[0,1].map(col => <symbol key={col} id={key+col} viewBox={`${col*TILE} ${row*TILE} ${TILE} ${TILE}`}><use href={'#'+atlas} /></symbol>)}
          <clipPath id={key+'thigh'}>{slice(0,level(knee)+4)}</clipPath>
          <clipPath id={key+'shin'}>{slice(level(knee)-4,level(ankle)-3)}</clipPath>
          <clipPath id={key+'sole'}>{slice(level(ankle)-10,800)}</clipPath>
        </defs>
        {['far','near'].map(side => <g key={side} data-walk-leg={side} style={side==='far'?{filter:'brightness(.88)'}:undefined}>
          <g data-joint="knee">
            <g clipPath={'url(#'+key+'shin)'}>{tile(1)}</g>
            <g data-joint="ankle"><g clipPath={'url(#'+key+'sole)'}>{tile(1)}</g></g>
          </g>
          <g clipPath={'url(#'+key+'thigh)'}>{tile(1)}</g>
        </g>)}
        <g data-walk-body="">
          {name !== 'front' && arm('far')}
          {tile(0)}
          {name === 'front' && arm('far')}
          {arm('near')}
        </g>
      </g>;
    })}
  </g>;
}

const cycleLength = 92;
const stance = .54;
const artScale = 1.54;

// The ankle travels backwards at ground speed while supporting the body.
// In the air the knee leads, the toe trails, then the heel reaches forward.
function stepPose(t, stride, profile, depth) {
  const support = Math.min(1, t / stance);
  const passing = Math.max(0, (t - stance) / (1 - stance));
  const forward = 1 - 2 * support + 2 * phase(passing, 0, 1);
  const heel = 1 - phase(support, 0, .2);
  const push = phase(support, .72, 1);
  const toeRoll = 18 * push - 9 * heel - 27 * phase(passing, .12, .84);
  const lift = 4 * push * (1 - phase(passing, 0, .55)) + 11 * Math.sin(Math.PI * passing) ** 2;
  return {
    x: cycleLength * stance * .5 * forward * profile * stride,
    hipShift: 5 * forward * profile * stride,
    y: (depth * forward - lift) * stride,
    pitch: 40 + toeRoll * stride,
  };
}

function placeLeg(leg, view, x, y, dx, dy, pitch) {
  const { hip, knee, ankle, thigh, shin } = view;
  const distance = Math.hypot(dx, dy);
  const upper = Math.atan2(dy, dx) - acos((thigh*thigh + distance*distance - shin*shin) / (2*thigh*distance));
  const lower = upper + acos((distance*distance - thigh*thigh - shin*shin) / (2*thigh*shin));
  const hipTurn = degrees * (upper - angle(hip, knee));
  const shinTurn = degrees * (lower - angle(knee, ankle));
  leg.hip.setAttribute('transform', move(x - hip[0], y - hip[1]) + rotate(hipTurn, hip));
  leg.knee.setAttribute('transform', rotate(shinTurn - hipTurn, knee));
  leg.ankle.setAttribute('transform', rotate(pitch - shinTurn, ankle));
}

// Opposite arm and leg reach forward together. The forearm trails the
// shoulder through the passing pose and relaxes on the backswing.
function swingArms(view, cycle, stride, profile) {
  const arc = 25 * stride * profile;
  for (const [i, arm] of view.arms.entries()) {
    const [x,y] = view.shoulders[i];
    const t = cycle + i * Math.PI;
    const swing = Math.cos(t - .15);
    const bend = 8 + stride * (8 - 9 * Math.cos(t - .55));
    const shoulder = view.rest[i] + profile*5 + arc*swing;
    const depth = Math.sin(t) * (1-profile) * stride;
    arm.shoulder.setAttribute('transform',move(x-2*swing*stride,y+2*depth) + rotate(shoulder,[0,0]));
    arm.elbow.setAttribute('transform',rotate((i ? -1 : 1)*bend,[0,39]));
  }
}

export function animateWalk(layer) {
  const plates = views.map(view => {
    const el = layer.querySelector('[data-walk-view="'+view.name+'"]');
    return { ...view, el, body: el.querySelector('[data-walk-body]'),
      arms: Array.from(el.querySelectorAll('[data-walk-arm]'), arm => ({
        shoulder: arm, elbow: arm.querySelector('[data-joint="elbow"]'),
      })),
      thigh: length(view.hip,view.knee), shin: length(view.knee,view.ankle),
      legs: Array.from(el.querySelectorAll('[data-walk-leg]'), leg => ({
        hip: leg, knee: leg.querySelector('[data-joint="knee"]'), ankle: leg.querySelector('[data-joint="ankle"]'),
      })) };
  });
  let current = null, mirror = 1, scale = 0, cycle = 0, lastDistance = 0, stride = 0;
  return (travel, gait, svg, dt) => {
    const distance = travel.distance - lastDistance;
    lastDistance = travel.distance;
    if (gait < .48) {
      if (current) {
        current.el.setAttribute('display','none');
        layer.setAttribute('display','none');
        layer.setAttribute('opacity','0');
        current = null;
        stride = 0;
        cycle = 0;
      }
      return;
    }
    if (!current) scale = svg.getScreenCTM()?.a * artScale || .5;
    cycle = (cycle + distance / (cycleLength * scale)) % 1;
    const moving = phase(travel.speed, 0, 33);
    stride += (moving - stride) * (1 - Math.exp(-16 * dt));
    const vertical = Math.abs(travel.y);
    const threshold = current === plates[0] ? .54 : .42;
    const turning = gait < .84;
    let view = plates[0];
    if (vertical >= threshold) view = travel.y > 0 ? plates[1] : plates[2];
    if (turning) view = plates[1];
    if (Math.abs(travel.x) > .16) mirror = Math.sign(travel.x);
    if (current !== view) {
      current?.el.setAttribute('display','none');
      view.el.removeAttribute('display');
      current = view;
    }
    layer.removeAttribute('display');
    layer.setAttribute('opacity','1');
    const { pivot, spread } = view;
    const angleInCycle = 2 * Math.PI * cycle;
    // A step towards the viewer changes depth instead of crossing the feet.
    const profile = view.name === 'side' ? 1 : Math.abs(travel.x);
    const depth = view.name === 'side' ? 0 : travel.y * 4.5;
    const height = (view.thigh + view.shin) * .78;
    const pivoting = 1 - phase(gait, .48, .84);
    const bob = -3.2 * Math.sin(angleInCycle) ** 2 * stride + 3 * pivoting;
    const shift = (1 - profile) * Math.sin(angleInCycle) * 4 * stride - 4 * pivoting;
    const tilt = (1.4 + 1.3 * Math.cos(angleInCycle - .35)) * stride;
    layer.setAttribute('transform', move(223,501) + `scale(${mirror*artScale} ${artScale})` + move(-pivot[0], -pivot[1]-height-12));
    for (const [i, leg] of view.legs.entries()) {
      const foot = stepPose((cycle + i*.5) % 1, stride, profile, depth);
      placeLeg(leg, view, pivot[0] + (i-.5)*spread + shift + foot.hipShift, pivot[1] + bob,
        foot.x - shift - foot.hipShift, height + foot.y - bob, foot.pitch);
    }
    view.body.setAttribute('transform',move(shift,bob) + rotate(tilt,pivot));
    swingArms(view, angleInCycle, stride, profile);
  };
}
