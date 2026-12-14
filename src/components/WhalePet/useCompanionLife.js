import { useEffect, useRef, useState } from 'react';
import { invitation } from './chatMemory';

const QUIET_MS = 20000;
const CHASE_COOLDOWN = 24000;
const INVITATIONS = ['看这里！要陪我走两步吗？', '刚刚那段看懂了吗？我陪你歇一下。', '把光标在我旁边晃一晃，看看谁更快！'];

export default function useCompanionLife({ active, pet, drag, viewport, constrain, setPosition, setMessage }) {
  const [pose, setPose] = useState('');
  const [facing, setFacing] = useState('left');
  const turn = useRef(0);
  const lastChase = useRef(-Infinity);
  const travel = useRef({ x: 0, y: 1, distance: 0, speed: 0 });

  useEffect(() => {
    setPose('');
    if (!active) return undefined;
    const root = pet.current;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer, frame, cursor, previousX, lastTurn, sign, reversals;
    let activity = '';
    const available = () => !document.hidden && !preference.matches && !drag.current;
    const resetGesture = () => { previousX = null; sign = 0; reversals = 0; lastTurn = 0; };
    const stop = () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      activity = '';
      travel.current.speed = 0;
      setPose('');
      resetGesture();
    };
    const restart = () => {
      stop();
      if (!document.hidden && !preference.matches) timer = setTimeout(idle, QUIET_MS);
    };
    function walk(chase) {
      const rising = activity === 'sit';
      stop();
      const rect = root.getBoundingClientRect();
      let point = { x: rect.left, y: rect.top };
      const direction = point.x + rect.width / 2 > viewport.width / 2 ? -1 : 1;
      const destination = constrain({ x: point.x + direction * 82, y: point.y }, viewport, false);
      let previous = performance.now();
      const firstStep = previous + (rising ? 1100 : 350);
      let distanceLeft = chase ? 130 : 82;
      let heading = Math.PI / 2;
      travel.current.x = 0;
      travel.current.y = 1;
      const deadline = firstStep + (chase ? 2900 : 2550);
      activity = chase ? 'chase' : 'walk';
      setPose(activity);
      function step(now) {
        if (!available() || now >= deadline || distanceLeft < 1 || (chase && !cursor)) { restart(); return; }
        const dx = cursor ? cursor.x - point.x - rect.width / 2 : destination.x - point.x;
        const dy = cursor ? cursor.y - point.y - rect.height / 2 : destination.y - point.y;
        const distance = Math.hypot(dx, dy);
        const gap = cursor ? rect.width * .48 + 6 : 0;
        if (distance <= gap + 1) { restart(); return; }
        const dt = Math.min(now - previous, 55) / 1000;
        previous = now;
        const desired = Math.atan2(dy, dx);
        const delta = Math.atan2(Math.sin(desired-heading), Math.cos(desired-heading));
        heading += Math.sign(delta) * Math.min(Math.abs(delta), 9 * dt);
        const trail = travel.current;
        trail.x = Math.cos(heading); trail.y = Math.sin(heading);
        if (Math.abs(trail.x) > .16) setFacing(trail.x < 0 ? 'left' : 'right');
        const acceleration = Math.max(0, Math.min(1, (now - firstStep) / 320, (deadline - now) / 350));
        const remaining = Math.min(distanceLeft, Math.max(0, distance - gap));
        const speed = Math.min(chase ? 73 : 45, Math.sqrt(2 * 108 * remaining)) * acceleration;
        const alignment = Math.max(0, 4 * Math.cos(desired-heading) - 3);
        const nextSpeed = speed * alignment;
        trail.speed += Math.max(-dt*320, Math.min(dt*210, nextSpeed - trail.speed));
        const stride = Math.min(remaining, dt * trail.speed * alignment);
        if (stride > 0.01) {
          const target = constrain({ x: point.x + stride * trail.x, y: point.y + stride * trail.y }, viewport, false);
          const walked = Math.hypot(target.x - point.x, target.y - point.y);
          if (walked < .005) { restart(); return; }
          distanceLeft -= walked;
          trail.distance += walked;
          point = target;
          setPosition(target);
        }
        frame = requestAnimationFrame(step);
      }
      frame = requestAnimationFrame(step);
    }
    function idle() {
      if (!available()) { restart(); return; }
      const index = turn.current++;
      const habit = ['sit', 'walk', 'wave'][index % 3];
      if (habit === 'walk') { walk(false); return; }
      activity = habit;
      setPose(habit);
      if (habit === 'wave') {
        const wave = Math.floor(index / 3);
        setMessage(invitation('wave', wave) ?? INVITATIONS[wave % INVITATIONS.length]);
      }
      timer = setTimeout(restart, habit === 'sit' ? 6500 : 3200);
    }
    // Two deliberate sweeps near her invite a short chase. Normal reading and scrolling do not.
    function notice(event) {
      if (!available() || event.pointerType !== 'mouse' || event.buttons) return;
      cursor = { x: event.clientX, y: event.clientY };
      const now = performance.now();
      if (activity === 'chase' || now - lastChase.current < CHASE_COOLDOWN) return;
      const rect = root.getBoundingClientRect();
      const distance = Math.hypot(cursor.x - rect.left - rect.width / 2, cursor.y - rect.top - rect.height / 2);
      if (distance < rect.width * .65 || distance > rect.width * 2.3) { resetGesture(); return; }
      if (previousX == null || now - lastTurn > 1400) {
        previousX = cursor.x; lastTurn = now; sign = 0; reversals = 0; return;
      }
      const dx = cursor.x - previousX;
      if (Math.abs(dx) < 15) return;
      const next = Math.sign(dx);
      if (sign && sign !== next) reversals++;
      sign = next; previousX = cursor.x; lastTurn = now;
      if (reversals >= 2) {
        lastChase.current = now;
        setMessage(null);
        walk(true);
      }
    }
    const leave = (event) => {
      if (!event.relatedTarget) {
        cursor = null;
        resetGesture();
        if (activity === 'chase') restart();
      }
    };
    const inputs = ['pointerdown', 'click', 'keydown', 'focusin'];
    inputs.forEach(type => root.addEventListener(type, restart, true));
    window.addEventListener('pointermove', notice, { passive: true });
    window.addEventListener('pointerout', leave);
    window.addEventListener('blur', stop);
    window.addEventListener('focus', restart);
    preference.addEventListener('change', restart);
    restart();
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      inputs.forEach(type => root.removeEventListener(type, restart, true));
      window.removeEventListener('pointermove', notice);
      window.removeEventListener('pointerout', leave);
      window.removeEventListener('blur', stop);
      window.removeEventListener('focus', restart);
      preference.removeEventListener('change', restart);
    };
  }, [active, pet, drag, viewport, constrain, setPosition, setMessage]);
  return { pose, facing, travel };
}
