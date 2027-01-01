import test from 'node:test';
import assert from 'node:assert/strict';
import {motors} from '../src/components/MotorLab/motion.js';
import {initial, frame, sinusoidal, advance, direction} from '../src/components/MotorLab/switching.js';

const read=(kind,opts)=>frame(kind,{...initial,...opts});
const on=f=>f.legs.map(l=>l.q).filter(Boolean);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);

test('all six source, return and floating leg combinations including low-side recirculation',()=>{
  [[1,4],[1,6],[3,6],[2,3],[2,5],[4,5]].forEach((pair,k)=>{
    const drive=read('bldc',{t:k/6});
    const recirc=read('bldc',{t:k/6,decay:true});
    assert.deepEqual(on(drive),pair);
    assert.deepEqual(on(recirc),pair.map(q=>q%2?q+1:q));
    assert.equal(drive.floating,'WVUWVU'[k]);
    assert.deepEqual(drive.state.currents,recirc.state.currents);
    assert.equal(drive.legs.find(l=>l.gate==='+').i,1);
    assert.equal(drive.legs.find(l=>l.gate==='-').i,-1);
  });
});

test('brushes and supply polarity are independent, braking current opposes forward drive',()=>{
  for(const kind of ['brushed','coreless']) {
    const a=read(kind,{t:0}),b=read(kind,{t:.5});
    assert.equal(a.state.current,-b.state.current);
    assert.deepEqual(on(a),on(b));
    [[1,4],[2,3],[],[2,4]].forEach((pair,mode)=>{
      const f=read(kind,{mode});
      assert.deepEqual(on(f),pair);
      assert.equal(f.legs[0].i,[1,-1,0,-1][mode]);
    });
    assert.deepEqual(on(read(kind,{decay:true})),[2,4]);
  }
});

test('two stepper bridges alternate, with reversed current in the second half',()=>{
  [[1,4],[5,8],[2,3],[6,7]].forEach((pair,k)=>{
    const f=read('stepper',{t:k/200});
    assert.deepEqual(on(f),pair);
    assert.deepEqual(on(read('stepper',{t:k/200,decay:true})),k%2?[6,8]:[2,4]);
    near(f.state.angle,1.8*k);
  });
});

test('PWM intervals reconstruct the commanded line voltages, never switch both devices in a leg',()=>{
  for(const kind of Object.keys(motors).filter(sinusoidal)){
    for(let k=0;k<=120;k++){
      const f=read(kind,{t:k/120});
      const duties=[0,0,0];
      near(f.slots.reduce((s,x)=>s+x.width,0),1);
      f.slots.forEach(({bits,width},slot)=>{
        assert.ok(width>=0);
        if(width<1e-8)return;
        const x=read(kind,{t:k/120,slot});
        assert.deepEqual(x.state,f.state);
        assert.equal(on(x).length,3);
        x.legs.forEach((leg,i)=>{
          assert.equal(leg.q,2*i+(bits[i]==='1'?1:2));
          duties[i]+=width*Number(bits[i]);
        });
        if(slot===0||slot===3)near(x.legs.reduce((sum,l)=>sum+l.i,0),0);
      });
      for(const i of [1,2]) near(duties[0]-duties[i],.43*(f.state.currents[0]-f.state.currents[i]));
    }
  }
});

test('phase currents balance and inactive legs carry no current',()=>{
  for(const kind of Object.keys(motors))for(let n=0;n<=200;n++){
    const f=read(kind,{t:n/200});
    near(f.legs.reduce((sum,l)=>sum+l.i,0),0);
    for(const l of f.legs) if(!l.q) assert.equal(direction(l.i),0);
  }
});

test('single-step controls wrap correctly and reverse each other',()=>{
  for(const [kind,[,,steps]] of Object.entries(motors)){
    near(advance(kind,0,-1),(steps-1)/steps);
    for(let i=0;i<steps;i++)near(advance(kind,advance(kind,i/steps,1),-1),i/steps);
  }
});
