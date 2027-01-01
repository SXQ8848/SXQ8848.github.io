import {useEffect, useRef, useSyncExternalStore} from 'react';
import {initial, dcMotor} from './switching';
import {period, timedFrame} from './timing';

// A chapter has two readers of the same clock, one in each MDX subsection.
// Never advance twice when both are visible, or while the chapter is offscreen.
function makeClock(kind) {
  let value = initial;
  const listeners = new Set();
  const visible = new Set();
  const duration = kind==='stepper' ? 72000 : kind==='hub' || kind==='frameless' ? 22000 : 11500;
  let handle, then, media, observer;
  function tick(now) {
    if (now - then >= 40) {
      const elapsed = Math.min(100,now-then)*value.rate;
      const dt = elapsed/duration;
      const sign = dcMotor(kind) && value.mode===1 ? -1 : 1;
      then = now;
      if(value.inspect) {
        const end=value.focus>=0?Math.min(period,Math.max(6,value.focus+3.5)):period;
        const us=Math.min(end,value.us+elapsed*(value.focus>=0?6:period)/6600);
        emit({...value,us,play:us<end});
        if(us===end) { handle=undefined; return; }
      } else {
        const us=(value.us+elapsed*period/2800)%period;
        emit({...value,us,t:(value.t+sign*dt+1)%1});
      }
    }
    handle=requestAnimationFrame(tick);
  }
  function emit(next) {
    value=next;
    listeners.forEach(f=>f());
  }
  function run() {
    const active=value.play && visible.size && !document.hidden;
    if(!active) {
      cancelAnimationFrame(handle);
      handle=undefined;
    } else if(handle===undefined) {
      then=performance.now();
      handle=requestAnimationFrame(tick);
    }
  }
  function update(patch) {
    const reset=['t','mode','slot','decay','strategy','fastPercent'].some(key=>key in patch);
    const next={...value,...(reset?{us:null,focus:-1,inspect:false}:{}),...patch};
    if(next.play && next.us===null) next.us=timedFrame(kind,next).us;
    emit(next);
    run();
  }
  function reduce() { if(media.matches) update({play:false}); }
  function watch(el) {
    if(!observer) {
      media=window.matchMedia('(prefers-reduced-motion: reduce)');
      media.addEventListener('change',reduce);
      document.addEventListener('visibilitychange',run);
      observer=new IntersectionObserver(entries=>{
        entries.forEach(e=>{
          e.target.dataset.visible=String(e.isIntersecting);
          if(e.isIntersecting) visible.add(e.target);
          else visible.delete(e.target);
        });
        run();
      });
      update({...initial, play:!media.matches});
    }
    const current=observer;
    current.observe(el);
    return ()=>{
      current.unobserve(el);
      visible.delete(el);
      if(!listeners.size) {
        current.disconnect();
        observer=undefined;
        media.removeEventListener('change',reduce);
        document.removeEventListener('visibilitychange',run);
        value=initial;
        visible.clear();
      }
      run();
    };
  }
  return {
    subscribe(fn) { listeners.add(fn); return ()=>listeners.delete(fn); },
    get:()=>value, server:()=>initial, watch, update,
  };
}

const clocks = new Map();

export function useDrive(kind) {
  if(!clocks.has(kind)) clocks.set(kind,makeClock(kind));
  const clock=clocks.get(kind);
  const el=useRef(null);
  const control=useSyncExternalStore(clock.subscribe,clock.get,clock.server);
  useEffect(()=>clock.watch(el.current),[clock]);
  return {el,control,update:clock.update,...timedFrame(kind,control)};
}
