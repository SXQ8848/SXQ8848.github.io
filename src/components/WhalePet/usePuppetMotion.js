import { useEffect, useRef } from 'react';
import { ANKLE, KNEE, anklePosition, blend, foldedLeg, phase } from './posture';
import { animateWalk } from './WalkingArt';

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const ease = (n, target, rate, dt) => n + (target - n) * (1 - Math.exp(-rate * dt));
const turn = (angle, x = 0, y = 0) => `rotate(${angle.toFixed(2)} ${x} ${y})`;
const move = (x, y) => `translate(${x.toFixed(2)} ${y.toFixed(2)})`;

export default function usePuppetMotion(root, settings) {
  const live = useRef(settings);
  const refresh = useRef(null);
  useEffect(() => {
    live.current = settings;
    refresh.current?.();
  }, [settings.pose, settings.travel, settings.talking, settings.active]);
  useEffect(() => {
    const svg = root.current;
    if (!svg || !settings.active) return undefined;
    const bones = Object.fromEntries(Array.from(svg.querySelectorAll('[data-bone]'), el => [el.dataset.bone, el]));
    const irises = Array.from(svg.querySelectorAll('[data-eye]'));
    const drawWalk = animateWalk(bones.walking);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let request = 0, previous = 0, time = 0, poseTime = 0, lastPose = '';
    let gx = 0, gy = 0, headX = 0, headY = 0, chest = 0, hair = 0, tail = 0;
    let swing = 0, velocity = 0, lastMouseX = null, lastAttention = -10;
    let blinkAt = 2.7;
    const sitting = blend(5.5), waving = blend(10), walkingWeight = blend(9), lifting = blend(16);
    let waveClock = 0, groundCorrection = 0;
    function pointer(e) {
      if (motion.matches) return;
      if (live.current.pose === 'carried' && lastMouseX !== null) {
        velocity = clamp(velocity + (e.clientX - lastMouseX) * 1.25, -200, 200);
      }
      lastMouseX = e.clientX;
      if (e.pointerType === 'touch') return;
      const box = svg.getBoundingClientRect();
      const dx = e.clientX - box.left - box.width * .49;
      const dy = e.clientY - box.top - box.height * .41;
      const radius = Math.max(65, Math.hypot(dx, dy));
      gx = dx / radius; gy = dy / radius; lastAttention = time;
    }
    function center() { gx = gy = 0; lastMouseX = null; lastAttention = -10; }
    function leave(e) { if (!e.relatedTarget) center(); }
    function render(dt, still) {
      const { pose, travel, talking } = live.current;
      const carried = pose === 'carried';
      const walking = pose === 'walk' || pose === 'chase';
      const seat = sitting(Number(pose === 'sit'), dt, still);
      const fold = phase(seat, .06, .93);
      const lap = phase(seat, .38, .97);
      const bow = Math.sin(Math.PI * fold);
      const drop = 54 * fold;
      const gait = walkingWeight(Number(walking), dt, still) * (1 - fold);
      const wave = waving(Number(pose === 'wave' || pose === 'greet'), dt, still) * (1 - lap);
      const held = lifting(Number(carried), dt, still);
      if (lastPose !== pose) {
        if (lastPose === 'carried') groundCorrection = drop;
        poseTime = 0; lastPose = pose;
        if (carried) { swing = 0; velocity = 0; }
      }
      time += dt; poseTime += dt;
      const engaged = time - lastAttention < 3.8;
      const aimX = still ? 0 : engaged ? gx : Math.sin(time * .71) * .20;
      const aimY = still ? 0 : engaged ? gy : Math.sin(time * .47) * .11;
      headX = ease(headX, aimX, 8, dt); headY = ease(headY, aimY, 8, dt);
      chest = ease(chest, headX, 3.7, dt);
      // Angular inertia around the nape. Gravity pulls it back when the pointer stops.
      velocity += (-40 * swing - 5.4 * velocity) * dt;
      swing = clamp(swing + velocity * dt, -25, 25);
      if (still) { swing = 0; velocity = 0; }
      const breath = still ? 0 : Math.sin(time * 2.08);
      const protest = carried && !still && poseTime > .8 ? Math.pow(Math.max(0, Math.sin((poseTime - .8) * 2.4)), 4) : 0;
      const shiver = protest * Math.sin(poseTime * 20);
      if (!still && wave > .005) waveClock += dt * 8;
      const sway = swing * held;
      const bodyAngle = (1-held) * (chest * 2.6 * (1-fold) + bow * 3) + .35 * shiver;
      const headAngle = (1-held) * (headX * 6.3 + breath * .6 + bow * 6 - lap * 2) + held * 7 - sway * .22 + shiver * 1.8;
      hair = ease(hair, headAngle * .63 - sway * .55, 5, dt);
      tail = ease(tail, -sway * .75 + breath * 4 - headX * 5 - lap * 16, 4, dt);
      const tf = (key, value) => bones[key].setAttribute('transform', value);
      groundCorrection = ease(groundCorrection, 0, 14, dt);
      tf('root', move(0,carried ? 0 : drop - groundCorrection) + turn(sway,223,249));
      const walkArt = phase(gait, .43, .72);
      bones.root.setAttribute('opacity',(1-walkArt).toFixed(3));
      drawWalk(travel.current, walkArt, svg, gait < .83 || !walking);
      tf('torso', move(0,held * 9 - (1-held)*breath*1.25) + turn(bodyAngle,223,415-held*166));
      tf('head', move(headX*5*(1-held)-3*held,5*held+(1-held)*(headY*3-breath*1.4+bow*4)) + turn(headAngle,223,249));
      tf('hair', turn(hair,222,176));
      tf('tail', turn(tail + shiver * 2,275,435));
      tf('dress', move(223,325) + `scale(${1+.13*lap} ${1-.28*lap})` + move(-223,-325));
      bones.seatedShins.setAttribute('opacity',phase(seat,.40,.88).toFixed(3));
      for (const [side, sign] of [['L',1],['R',-1]]) {
        const greeting = side === 'R' ? wave : 0;
        const arm = -sway*.66 + sign * ((1-held)*(28+breath*1.8 + bow*18 - lap*19) + held*(2+shiver*3)) - greeting*41;
        const elbow = (1-held)*(9-lap*31) + held*(-sign*sway*.21+shiver*4) + greeting*(65+Math.sin(waveClock)*12);
        // Place one heel, then the other, in an open V as her weight settles.
        const opening = side === 'L' ? phase(seat,.09,.73) : phase(seat,.25,.90);
        const toeLift = 7 * Math.sin(Math.PI*opening);
        const hipRise = 12 * lap;
        const seatedLeg = foldedLeg(drop + toeLift - hipRise, -58 * opening);
        const leg = -sway*.36 + sign * ((1-fold)*((1-held)*2 + held*(1+shiver*2)) + seatedLeg.hip);
        const knee = seatedLeg.knee - (1-fold)*held*sign*sway*.18;
        const lowerLeg = leg + sign*knee;
        const ankle = anklePosition(leg, lowerLeg);
        tf('arm' + side,turn(arm));
        tf('armTip' + side,turn(elbow,0,39));
        tf('leg' + side,move(0,-hipRise) + turn(leg));
        tf('legTip' + side,turn(knee,0,KNEE));
        tf('shoe' + side,move(ankle.x,ankle.y-hipRise) + turn(lowerLeg*(1-fold)+sign*23*opening) + `scale(${1+.22*lap})` + move(0,-ANKLE));
      }
      for (const iris of irises) iris.setAttribute('transform',move(aimX * 7,aimY * 3.8));
      const blinkTime = time - blinkAt;
      const blink = still || blinkTime < 0 ? 0 : clamp(1 - Math.abs(blinkTime - .10) / .09,0,1);
      if (blinkTime > .22) blinkAt = time + (Math.random() < .14 ? .15 : 2.5 + Math.random() * 2.6);
      bones.blink.setAttribute('opacity',blink.toFixed(2));
      bones.pout.setAttribute('opacity',clamp(protest * 1.8,0,1).toFixed(2));
      const mouth = carried ? .84 : talking && !still ? Math.max(0,Math.sin(poseTime * 12)) : 0;
      bones.mouth.setAttribute('opacity',String(mouth));
    }
    function frame(now) {
      if (now - previous >= 30) {
        render(Math.min((now - previous)/1000,.05),false);
        previous = now;
      }
      request = requestAnimationFrame(frame);
    }
    function policy() {
      cancelAnimationFrame(request);
      if (motion.matches) {
        headX = headY = chest = hair = tail = 0;
        render(0,true);
      } else if (!document.hidden) {
        previous = performance.now();
        request = requestAnimationFrame(frame);
      }
    }
    refresh.current = () => { if (motion.matches) render(0,true); };
    policy();
    window.addEventListener('pointermove',pointer,{passive:true});
    window.addEventListener('pointerout',leave);
    window.addEventListener('blur',center);
    motion.addEventListener('change',policy);
    return () => {
      cancelAnimationFrame(request); refresh.current = null;
      window.removeEventListener('pointermove',pointer);
      window.removeEventListener('pointerout',leave);
      window.removeEventListener('blur',center);
      motion.removeEventListener('change',policy);
    };
  }, [root, settings.active]);
}
