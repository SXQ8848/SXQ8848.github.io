import test from 'node:test';
import assert from 'node:assert/strict';
import {initial} from '../src/components/MotorLab/switching.js';
import {timedFrame} from '../src/components/MotorLab/timing.js';
import {afterTurnOff} from '../src/components/MotorLab/brushedDecay.js';

const frame=(strategy,us,mode=0,kind='brushed',fastPercent=50)=>
  timedFrame(kind,{...initial,strategy,us,mode,fastPercent});
const gates=f=>f.legs.map(l=>l.q).filter(Boolean);
const diodes=f=>f.legs.map(l=>l.diode).filter(Boolean);
const near=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,a+' != '+b);

test('low-side PWM transfers a single diode into synchronous conduction',()=>{
  for(const mode of [0,1]){
    const edge=frame(0,40.5,mode);
    assert.deepEqual(diodes(edge),mode?[4]:[2]);
    assert.deepEqual(gates(edge),mode?[2]:[4]);
    assert.deepEqual(gates(frame(0,42,mode)),[2,4]);
    assert.deepEqual(gates(frame(0,25,mode)),mode?[2,3]:[1,4]);
  }
});

test('coast PWM sends current to VM through the opposite pair in both directions',()=>{
  for(const mode of [0,1]){
    const fast=frame(1,42,mode);
    near(fast.voltage,mode?12:-12);
    near(frame(1,25,mode).voltage,mode?-12:12);
    near(frame(0,42,mode).voltage,0);
    assert.deepEqual(diodes(fast),mode?[1,4]:[2,3]);
    assert.deepEqual(gates(fast),[]);
    assert.equal(fast.dead,false);
    assert.ok(fast.legs.find(l=>l.path==='+').i<0);
    assert.ok(fast.legs.find(l=>l.path==='-').i>0);
    assert.equal(Math.sign(fast.winding[0]),mode?-1:1);
    assert.ok(Math.abs(fast.winding[0])<Math.abs(frame(1,40,mode).winding[0]));
  }
});

test('mixed command places high impedance first, including across PWM wraparound',()=>{
  for(let percent=10;percent<=90;percent+=10){
    const time=percent*.2;
    const at=elapsed=>frame(2,(40+elapsed)%50,0,'brushed',percent);
    assert.equal(at(time-.001).fast,true);
    assert.deepEqual(gates(at(time+.001)),[2,4]);
    near(at(0).cycle.intervals.reduce((sum,p)=>sum+(p.level<0?p.dt:0),0),time);
    near(at(0).cycle.dc.mean,2*(29-time)/50);
  }
});

test('all periods close continuously and enforce zero-current diode cutoff',()=>{
  for(const kind of ['brushed','coreless'])for(const mode of [0,1])for(const strategy of [0,1,2]){
    for(const share of [10,50,90]){
      const {cycle:c}=frame(strategy,0,mode,kind,share);
      near(c.points[0].y[0],c.points.at(-1).y[0]);
      for(const p of c.intervals){
        assert.ok(p.initial>=0 && p.final>=0);
        near(c.dc.sample(p,0),p.initial*c.dc.sign);
        near(c.dc.sample(p,p.dt),p.final*c.dc.sign);
      }
      let area=0;
      for(const p of c.intervals)for(let k=0;k<500;k++)
        area+=c.dc.sample(p,p.dt*(k+.5)/500)*p.dt/500;
      near(area/50,c.dc.mean,1e-6);
    }
    const zero=frame(1,48,mode,'coreless');
    assert.equal(zero.coast,true);
    near(zero.voltage,0);
    near(zero.winding[0],0);
    assert.deepEqual(diodes(zero),[]);
    assert.deepEqual(zero.legs.map(l=>l.path),['Z','Z']);
    assert.deepEqual(gates(frame(strategy,25,2,kind)),[]);
    assert.deepEqual(gates(frame(strategy,25,3,kind)),[2,4]);
  }
});

test('equal-start decay values agree with the worked example',()=>{
  const {dc}=frame(0,0).cycle;
  assert.deepEqual([0,10,20].map(t=>Math.round(1000*afterTurnOff(dc,20,t))),[819,647,456]);
  assert.equal(afterTurnOff(frame(0,0,0,'coreless').cycle.dc,20,20),0);
});
