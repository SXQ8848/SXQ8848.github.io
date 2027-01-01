import test from 'node:test';
import assert from 'node:assert/strict';
import {initial, direction} from '../src/components/MotorLab/switching.js';
import {motors} from '../src/components/MotorLab/motion.js';
import {timedFrame, cycleAt, period, blank} from '../src/components/MotorLab/timing.js';

const read=(kind,patch={})=>timedFrame(kind,{...initial,...patch});
const qs=f=>f.legs.map(l=>l.q).filter(Boolean);
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' != '+y);

test('BLDC first sector hands off from Q1 to Q2 diode then Q2 channel',()=>{
  const [a,b,c]=[39.99,40,41].map(us=>read('bldc',{us}));
  assert.deepEqual(qs(a),[1,4]);
  assert.deepEqual(qs(b),[4]);
  assert.equal(b.legs[0].diode,2);
  assert.equal(b.legs[0].path,'-');
  assert.equal(b.legs[2].diode,null);
  assert.deepEqual(qs(c),[2,4]);
  assert.ok(a.winding[0]<b.winding[0] && b.winding[0]>c.winding[0]);
  const rise=read('bldc',{us:10.5});
  assert.equal(rise.legs[0].diode,2);
  assert.deepEqual(qs(read('bldc',{us:11})),[1,4]);
});

test('dead interval is one microsecond on both transitions of every PWM leg',()=>{
  for(const kind of Object.keys(motors)) for(let k=0;k<20;k++){
    const c=cycleAt(kind,{...initial,t:k/20});
    c.commandsByLeg.forEach((cmd,index)=>{
      const dead=c.intervals.filter(seg=>seg.gates[index]==='D');
      near(dead.reduce((t,seg)=>t+seg.dt,0),cmd.fixed?0:2*blank);
      if(cmd.fixed)return;
      for(const edge of [cmd.rise,cmd.fall]){
        const f=read(kind,{t:k/20,us:edge+.5});
        const leg=f.legs[index];
        assert.equal(leg.q,null);
        assert.equal(leg.diode,direction(leg.i)===0?null:2*index+(leg.i>0?2:1));
      }
    });
  }
});

test('waveform integrals are periodic, preserve the reference and balance at the star point',()=>{
  for(const kind of Object.keys(motors))for(let k=0;k<60;k++){
    const c=cycleAt(kind,{...initial,t:k/60});
    c.points[0].y.forEach((v,index)=>{
      near(c.points.at(-1).y[index],v);
      if(c.dc) {
        // The brushed motor uses an exponential RL response in amperes.
        // With ideal low-side recirculation its mean is the mean drive voltage / R.
        near(c.dc.mean,(30-blank)/period*c.dc.vm/c.dc.r);
      } else {
        const mean=c.intervals.reduce((a,seg,n)=>a+seg.dt*(c.points[n].y[index]+c.points[n+1].y[index])/2,0)/period;
        near(mean,c.base.legs[c.base.legs.length===3?index:2*index].i);
      }
    });
    for(const p of c.points)if(p.y.length===3)near(p.y.reduce((a,b)=>a+b,0),0);
    for(const seg of c.intervals){
      const f=read(kind,{t:k/60,us:(seg.start+seg.end)/2});
      assert.deepEqual(f.legs.map(l=>l.gate),seg.gates);
      for(const [index,leg] of f.legs.entries()){
        assert.ok(!(leg.q && leg.diode));
        assert.equal(direction(leg.i),direction(c.base.legs[index].i));
        if(leg.gate==='Z')near(leg.i,0);
      }
    }
  }
});

test('braking and coasting are static, reverse drive changes the chopping leg',()=>{
  for(const kind of ['coreless','brushed']){
    for(const mode of [2,3]){
      const a=read(kind,{mode,us:5}),b=read(kind,{mode,us:45});
      assert.equal(a.cycle.edges.length,0);
      assert.deepEqual(a.legs,b.legs);
    }
    assert.equal(read(kind,{mode:1,us:40.5}).legs[1].diode,4);
  }
});

test('manual PWM combinations are displayed in realizable portions of a period',()=>{
  for(const kind of ['pmsm','frameless','hub','linear'])for(let k=0;k<20;k++){
    const f=read(kind,{t:k/20});
    f.cycle.windows.forEach((win,slot)=>{
      if(!win)return;
      const selected=read(kind,{slot,t:k/20});
      assert.equal(selected.active,slot);
      assert.equal(selected.dead,false);
    });
  }
});
