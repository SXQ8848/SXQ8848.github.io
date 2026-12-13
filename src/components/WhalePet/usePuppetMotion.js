import { useEffect, useRef } from 'react';
import { ANKLE, KNEE, anklePosition, blend, foldedLeg, phase, seatMotion } from './posture';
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
    const sitting = blend(3.25), waving = blend(10), walkingWeight = blend(10), lifting = blend(16);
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
      const { fold, lap, lean, weight, drop, left, right } = seatMotion(seat);
      const gait = walkingWeight(Number(walking), dt, still) * (1 - phase(fold, 0, .45));
      // Lead with the eyes and shoulders, pivot through the three-quarter
      // drawing, then take the first step. Only one silhouette is ever shown.
      const pivot = phase(gait, .01, .48);
      const direction = travel.current.x;
      const wave = waving(Number(pose === 'wave' || pose === 'greet'), dt, still) * (1 - lap);
      const held = lifting(Number(carried), dt, still);
      if (lastPose !== pose) {
        if (lastPose === 'carried') groundCorrection = drop;
        poseTime = 0; lastPose = pose;
        if (carried) { swing = 0; velocity = 0; }
      }
      time += dt; poseTime += dt;
      const engaged = time - lastAttention < 3.8;
      const lookX = engaged ? gx : Math.sin(time * .71) * .20;
      const lookY = engaged ? gy : Math.sin(time * .47) * .11;
      const aimX = still ? 0 : lookX + (direction - lookX) * pivot;
      const aimY = still ? 0 : lookY + (travel.current.y - lookY) * pivot;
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
      const bodyAngle = (1-held) * (chest * 2.6 * (1-fold) - weight * .18) + .35 * shiver;
      const headAngle = (1-held) * (headX * 6.3 + breath * .6 + weight * .32 - lap * 2) + held * 7 - sway * .22 + shiver * 1.8;
      hair = ease(hair, headAngle * .63 - sway * .55, 5, dt);
      tail = ease(tail, -sway * .75 + breath * 4 - headX * 5 - lap * 16, 4, dt);
      const tf = (key, value) => bones[key].setAttribute('transform', value);
      groundCorrection = ease(groundCorrection, 0, 14, dt);
      tf('root', move(weight * (1-held),carried ? 0 : drop - groundCorrection + pivot * 4) + turn(sway,223,249));
      bones.root.setAttribute('opacity',gait < .48 ? '1' : '0');
      drawWalk(travel.current, gait, svg, dt);
      tf('torso', move(0,held * 9 - (1-held)*breath*1.25) + turn(bodyAngle,223,415-held*166));
      const nod = 11 * lean + (talking && !still ? Math.sin(time*5)*1.2 : 0);
      tf('head', move(headX*5*(1-held)-3*held+direction*pivot*9,5*held+(1-held)*(headY*3-breath*1.4+nod)) + turn(headAngle,223,249));
      tf('hair', turn(hair,222,176));
      tf('tail', turn(tail + shiver * 2,275,435));
      tf('dress', move(223,332) + `scale(${1+.09*fold} ${1-.17*fold})` + move(-223,-332));
      bones.seatedShins.setAttribute('opacity',phase(seat,.64,.95).toFixed(3));
      for (const [side, sign] of [['L',1],['R',-1]]) {
        const greeting = side === 'R' ? wave : 0;
        const arm = -sway*.66 + sign * ((1-held)*(28+breath*1.8 - lean*11 - lap*22 - pivot*16) + held*(2+shiver*3)) - greeting*41;
        const elbow = (1-held)*(9 - lean*25 - lap*55) + held*(-sign*sway*.21+shiver*4) + greeting*(65+Math.sin(waveClock)*12);
        const opening = side === 'L' ? left : right;
        const toeLift = 8 * Math.sin(Math.PI * opening);
        const hipRise = 10 * lap;
        const seatedLeg = foldedLeg(drop + toeLift - hipRise, -45 * opening - sign * weight);
        const leg = -sway*.36 + sign * ((1-fold)*((1-held)*2 + held*(1+shiver*2)) + seatedLeg.hip);
        const knee = seatedLeg.knee - (1-fold)*held*sign*sway*.18;
        const lowerLeg = leg + sign*knee;
        const ankle = anklePosition(leg, lowerLeg);
        tf('arm' + side,turn(arm));
        tf('armTip' + side,turn(elbow,0,39));
        tf('leg' + side,move(0,-hipRise) + turn(leg));
        tf('legTip' + side,turn(knee,0,KNEE));
        // Keep a supporting shoe level even as the shin folds behind it.
        const toeAngle = sign * (14 * opening + toeLift * .8) + lowerLeg * held;
        tf('shoe' + side, move(ankle.x,ankle.y-hipRise) + turn(toeAngle) + move(0,-ANKLE));
      }
      for (const iris of irises) iris.setAttribute('transform',move(aimX * 7,aimY * 3.8 + lean * 2));
      const blinkTime = time - blinkAt;
      const blink = still || blinkTime < 0 ? 0 : clamp(1 - Math.abs(blinkTime - .10) / .09,0,1);
      if (blinkTime > .22) blinkAt = time + (Math.random() < .14 ? .15 : 2.5 + Math.random() * 2.6);
      const slowBlink = phase(seat,.69,.78) * (1-phase(seat,.82,.92));
      bones.blink.setAttribute('opacity',Math.max(blink,slowBlink).toFixed(2));
      bones.pout.setAttribute('opacity',clamp(protest * 1.8,0,1).toFixed(2));
      const mouth = carried ? .84 : talking && !still ? Math.max(0,Math.sin(poseTime * 12)) : 0;
      bones.mouth.setAttribute('opacity',String(mouth));
    }
    function frame(now) {
      const moving = live.current.pose !== 'rest' || poseTime < 1.6 || time - lastAttention < .7;
      if (now - previous >= (moving ? 1000/65 : 30)) {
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
