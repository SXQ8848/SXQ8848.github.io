import test from 'node:test';
import assert from 'node:assert/strict';
import {motors, sample} from '../src/components/MotorLab/motion.js';
import {variants} from '../src/components/MotorLab/parts.js';

const near = (a, b) => assert.ok(Math.abs(a-b)<1e-8, a+' ≠ '+b);

test('every type has an example circuit and finite readouts', () => {
  assert.equal(Object.keys(motors).length, 8);
  for (const kind of Object.keys(motors)) {
    assert.ok(variants[kind].name);
    for (let k=0; k<=200; k++) {
      const s = sample(kind,k/200);
      assert.ok(Number.isFinite(s.angle ?? s.offset));
      for (const i of s.currents ?? [s.current]) assert.ok(Math.abs(i)<=1);
    }
  }
});

test('brushes reverse the coil current at both neutral positions', () => {
  for (const motor of ['brushed','coreless']) {
    assert.deepEqual([0,0.25,0.5,0.75,1].map(t=>sample(motor,t).current), [1,0,-1,0,1]);
  }
});

test('six-step sector boundaries, open phase and field lead', () => {
  ['+-Z','+Z-','Z+-','-+Z','-Z+','Z-+'].forEach((pattern,k)=>{
    assert.equal(sample('bldc',k/6).pattern,pattern);
    const s = sample('bldc',(k+.5)/6);
    assert.equal(s.currents[pattern.indexOf('Z')],0);
    near(s.field-s.angle,90);
    assert.deepEqual(s.currents.slice().sort(),[-1,0,1]);
  });
});

test('full-step pointer and winding excitation stay aligned for 200 steps', () => {
  for(let k=0;k<=200;k++){
    const s = sample('stepper',k/200);
    near(s.angle,k*1.8);
    assert.equal(s.phase,k%4);
    s.currents.forEach((i,n)=>near(i,[[1,0],[0,1],[-1,0],[0,-1]][k%4][n]));
  }
});

test('synchronous rotors have balanced phases and the stated pole count', () => {
  for (const [kind,pairs] of [['pmsm',2],['frameless',4],['hub',5]]) {
    for(let k=0;k<100;k++){
      const s=sample(kind,k/100);
      near(s.currents.reduce((sum,i)=>sum+i,0),0);
      near(s.field-s.electrical,90);
      near(s.electrical, (pairs*k*3.6+1e-10)%360);
    }
  }
});

test('linear motor reverses at each end of the track', () => {
  [0,.25,.5,.75,1].forEach((t,k)=>{
    const s = sample('linear',t);
    near(s.offset,[-120,0,120,0,-120][k]);
    near(s.currents.reduce((sum,i)=>sum+i,0),0);
  });
  assert.ok(sample('linear',0).drive>0 && sample('linear',.5).drive<0);
});
