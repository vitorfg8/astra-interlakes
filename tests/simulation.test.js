import test from 'node:test';
import assert from 'node:assert/strict';
import { Car, STEP } from '../src/physics.js';
import { Stopwatch } from '../src/timing.js';
import { bonnet, end, plateEdge } from '../src/coachwork.js';
import { drive } from './driver.js';

test('duas voltas completas, três setores e fantasma recuperável',()=>{
  let saved;
  const store={getItem:()=>saved,setItem:(_,value)=>{saved=value;}};
  const watch=new Stopwatch(store), car=new Car();
  for(let i=0;i<420/STEP && watch.lap<3;i++){
    const input=drive(car);
    car.step(STEP,input);
    watch.update(STEP,car,input);
  }
  assert.equal(watch.history.length,2);
  for(const lap of watch.history){
    assert.equal(lap.invalid,false);
    assert.equal(lap.splits.length,3);
    assert.ok(lap.time>100 && lap.time<210);
  }
  const loaded=new Stopwatch(store);
  assert.equal(loaded.best.time,Math.min(...watch.history.map(l=>l.time)));
  assert.ok(loaded.ghostAt(10));
  watch.reposition(180);
  assert.equal(watch.invalid,true);
});

test('capô simétrico, contínuo e com vincos dos dois lados',()=>{
  for(const t of [-1,-.1,0,.2,.5,.9,1]){
    for(let i=0;i<=100;i++){
      const s=1.025*i/100;
      const [x,y,z]=bonnet(s,t);
      assert.ok([x,y,z].every(Number.isFinite));
      assert.ok(bonnet(-s,t).every((a,k)=>a===[-x,y,z][k]));
      if(t===0||t===-.1)assert.ok(Math.hypot(...bonnet(s,t-.00001).map((a,k)=>a-[x,y,z][k]))<.0001);
    }
  }
  assert.ok(bonnet(.41,.2)[1]-bonnet(.47,.2)[1]>.018);
});

test('rebaixo da placa traseira alarga no topo e tem profundidade',()=>{
  assert.ok(plateEdge(.49)>plateEdge(.28));
  assert.ok(end(.35,.39,true)[2]-end(0,.39,true)[2]>.05);
});
