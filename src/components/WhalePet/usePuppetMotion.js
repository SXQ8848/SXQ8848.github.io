import { useEffect, useRef } from 'react';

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
  }, [settings.pose, settings.facing, settings.talking, settings.active]);
  useEffect(() => {
    const svg = root.current;
    if (!svg || !settings.active) return undefined;
    const bones = Object.fromEntries(Array.from(svg.querySelectorAll('[data-bone]'), el => [el.dataset.bone, el]));
    const irises = Array.from(svg.querySelectorAll('[data-eye]'));
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let request = 0, previous = 0, time = 0, poseTime = 0, lastPose = '';
    let gx = 0, gy = 0, headX = 0, headY = 0, chest = 0, hair = 0, tail = 0;
    let swing = 0, velocity = 0, lastMouseX = null, lastAttention = -10;
    let blinkAt = 2.7, stride = 0;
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
      const { pose, facing, talking } = live.current;
      const carried = pose === 'carried';
      const walking = pose === 'walk' || pose === 'chase';
      if (lastPose !== pose) {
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
      if (still || !carried) { swing = 0; velocity = 0; }
      const breath = still ? 0 : Math.sin(time * 2.08);
      const protest = carried && !still && poseTime > .8 ? Math.pow(Math.max(0, Math.sin((poseTime - .8) * 2.4)), 4) : 0;
      const shiver = protest * Math.sin(poseTime * 20);
      const dir = facing === 'right' ? 1 : -1;
      stride += walking && !still ? dt * (pose === 'chase' ? 13 : 8.7) : 0;
      const step = walking && !still ? Math.sin(stride) : 0;
      const sway = carried ? swing : 0;
      const bodyAngle = carried ? .35 * shiver : chest * 2.6 + step * 1.3;
      const headAngle = carried ? 7 - sway * .22 + shiver * 1.8 : headX * 6.3 + breath * .6;
      hair = ease(hair, headAngle * .63 - sway * .55, 5, dt);
      tail = ease(tail, -sway * .75 + breath * 4 + step * 6 - headX * 5, 4, dt);
      const tf = (key, value) => bones[key].setAttribute('transform', value);
      tf('root', carried ? turn(sway,223,249) : move(0,-Math.abs(step)*3));
      tf('torso', move(0,carried ? 9 : -breath * 1.25) + turn(bodyAngle,223,carried ? 249 : 415));
      tf('head', move(carried ? -3 : headX * 5,carried ? 5 : headY * 3 - breath * 1.4) + turn(headAngle,223,249));
      tf('hair', turn(hair,222,176));
      tf('tail', turn(tail + shiver * 2,275,435));
      for (const [side, sign] of [['L',1],['R',-1]]) {
        const arm = carried ? -sway * .66 + sign * (2 + shiver * 3) : sign * (28 + breath * 1.8 + step * dir * 18);
        const leg = carried ? -sway * .36 + sign * (1 + shiver * 2) : sign * (2 - step * dir * 16);
        tf('arm' + side,turn(arm));
        tf('armTip' + side,turn(carried ? -sign * sway * .21 + shiver * 4 : 9 + step * 4,0,39));
        tf('leg' + side,move(0,walking ? -Math.max(0,sign * step) * 7 : 0) + turn(leg));
        tf('legTip' + side,turn(carried ? -sign * sway * .18 : Math.max(0,sign * step) * 9,0,43));
      }
      tf('wave',turn(still ? 0 : Math.sin(poseTime * 8) * 11,283,286));
      for (const iris of irises) iris.setAttribute('transform',move(aimX * 7,aimY * 3.8));
      const phase = time - blinkAt;
      const blink = still || phase < 0 ? 0 : clamp(1 - Math.abs(phase - .10) / .09,0,1);
      if (phase > .22) blinkAt = time + (Math.random() < .14 ? .15 : 2.5 + Math.random() * 2.6);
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
