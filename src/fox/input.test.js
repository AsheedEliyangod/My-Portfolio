import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, updatePlayer, startRound, pounce, recenterCamera, angleDelta } from './game.js';
import { clearInput, controlPreferences, defaultControls, pressKey, releaseKey, moveIntent, stickTravel, lookDelta, zoomDistance } from './input.js';
import { blocked, ground } from './world.js';
const step = (g,n=1,hz=60) => { for(let i=0;i<n;i++) updatePlayer(g,1/hz); };

test('keyboard aliases, diagonal clamp and keyboard priority over touch',()=>{
  const g=createGame(),i=g.input;
  i.x=-1;i.y=1;
  pressKey(i,'KeyW',false);pressKey(i,'ArrowUp',false);pressKey(i,'KeyD',false);
  let m=moveIntent(i);assert.ok(Math.abs(m.x- Math.SQRT1_2)<1e-12);assert.ok(Math.abs(m.z+Math.SQRT1_2)<1e-12);assert.equal(m.magnitude,1);
  releaseKey(i,'KeyW');assert.ok(moveIntent(i).z<0);
  pressKey(i,'KeyA',false);assert.equal(moveIntent(i).x,0);
  pressKey(i,'KeyS',false);assert.equal(moveIntent(i).magnitude,0);
  for(const code of [...i.keys])releaseKey(i,code);
  m=moveIntent(i);assert.ok(m.x<0&&m.z>0);assert.equal(m.magnitude,1);
});
test('discrete keyboard presses cannot repeat or reactivate stale keys after clear',()=>{
  const i=createGame().input;
  assert.equal(pressKey(i,'Space',false),true);assert.equal(i.jump,true);i.jump=false;
  assert.equal(pressKey(i,'Space',true),false);assert.equal(i.jump,false);
  clearInput(i);assert.equal(pressKey(i,'Space',true),false);assert.equal(i.keys.size,0);
  pressKey(i,'Space',false);assert.equal(i.jump,true);releaseKey(i,'Space');
  pressKey(i,'KeyE',false);assert.equal(i.interact,true);i.interact=false;
  assert.equal(pressKey(i,'KeyE',false),false);assert.equal(i.interact,false);
  pressKey(i,'KeyC',false);assert.equal(i.recenter,true);clearInput(i);assert.equal(i.recenter,false);
});
test('sprint hold and toggle handle both Shift keys without double toggles',()=>{
  const i=createGame().input,c={...defaultControls,toggleSprint:true};
  pressKey(i,'ShiftLeft',false,c);assert.equal(moveIntent(i,c).sprint,true);
  pressKey(i,'ShiftRight',false,c);assert.equal(moveIntent(i,c).sprint,true);
  releaseKey(i,'ShiftLeft');releaseKey(i,'ShiftRight');assert.equal(moveIntent(i,c).sprint,true);
  pressKey(i,'ShiftRight',false,c);assert.equal(moveIntent(i,c).sprint,false);
  assert.equal(moveIntent(i).sprint,true);clearInput(i);assert.equal(moveIntent(i,c).sprint,false);
  i.sprint=true;assert.equal(moveIntent(i).sprint,true);clearInput(i);assert.equal(moveIntent(i).sprint,false);
});
test('stick knob travel follows actual diameter and remains circular',()=>{
  for(const d of [74,96,128]) {
    const center=stickTravel(0,0,d,d*.38);assert.equal(center.x,0);assert.equal(center.y,0);
    const edge=stickTravel(100,100,d,d*.38);assert.ok(Math.abs(Math.hypot(edge.x,edge.y)-1)<1e-12);
    assert.ok(edge.radius+d*.38/2<=d/2);const half=stickTravel(edge.radius/2,0,d,d*.38);assert.equal(half.x,.5);
  }
});
test('preferences reject corrupt values and zoom/look obey limits',()=>{
  assert.deepEqual(controlPreferences(null),defaultControls);
  assert.deepEqual(controlPreferences({cameraSensitivity:NaN,cameraFollow:'false',toggleSprint:1}),defaultControls);
  const c=controlPreferences({cameraSensitivity:99,invertY:true,cameraFollow:false,toggleSprint:true});
  assert.equal(c.cameraSensitivity,1.65);assert.equal(c.cameraFollow,false);assert.equal(c.toggleSprint,true);
  const a=lookDelta(10,10,'mouse',720,c);assert.equal(a.x,16.5);assert.equal(a.y,-16.5);
  const touch=lookDelta(10,10,'touch',240);assert.equal(touch.x,13);
  assert.equal(zoomDistance(4.85,1),4.8545);assert.equal(zoomDistance(3.5,-10000),3.45);assert.equal(zoomDistance(8.9,10000),9);
  assert.ok(Math.abs(zoomDistance(5,3,1)-zoomDistance(5,48))<1e-12);
});
test('auto-follow can be disabled and recenter preserves a held movement basis',()=>{
  const g=createGame();g.controls.cameraFollow=false;g.view.yaw=1.2;g.input.y=-1;step(g,40);
  assert.equal(g.view.yaw,1.2);const basis=g.player.basis;g.view.yaw=2.1;g.view.pitch=.7;
  recenterCamera(g);assert.ok(Math.abs(angleDelta(g.player.angle+Math.PI,g.view.yaw))<1e-12);assert.equal(g.view.pitch,.24);assert.equal(g.player.basis,basis);
  pressKey(g.input,'KeyC',false);step(g);assert.equal(g.input.recenter,false);assert.equal(g.player.basis,basis);
});
test('near-landing jump is buffered once; held Space does not bounce',()=>{
  for(const hz of [30,60,120]) {
    const g=createGame();pressKey(g.input,'Space',false);step(g,1,hz);assert.equal(g.player.onGround,false);
    releaseKey(g.input,'Space');let count=0;
    while(g.player.vy>0 || g.player.y-ground(g.player.x,g.player.z)>.38) {step(g,1,hz);assert.ok(++count<hz);}
    pressKey(g.input,'Space',false);let landed=false, relaunched=false;
    for(let j=0;j<Math.ceil(.4*hz);j++) {step(g,1,hz);landed ||= g.player.onGround;if(landed&&!g.player.onGround&&g.player.vy>0){relaunched=true;break;}}
    assert.ok(relaunched,`buffer failed at ${hz}`);step(g,hz*2,hz);assert.equal(g.player.onGround,true);assert.equal(g.player.jumpBuffer,0);
  }
});
test('clearing input cancels a pending jump or pounce before the next step',()=>{
  const g=createGame();startRound(g);g.input.jump=true;step(g);step(g,20);
  g.input.jump=true;g.input.interact=true;step(g);assert.ok(g.player.jumpBuffer>0&&g.player.actionBuffer>0);
  clearInput(g.input);step(g,120);assert.ok(g.player.onGround);assert.equal(g.player.jumpBuffer,0);assert.equal(g.player.actionBuffer,0);assert.equal(g.round.score,0);
});
test('queued pounce waits for cooldown and consumes on a miss as well as a hit',()=>{
  const g=createGame();startRound(g);g.rabbits.forEach(r=>r.sleep=99);g.player.pounceLeft=.12;g.input.interact=true;step(g);assert.ok(g.player.actionBuffer>0);
  step(g,10);assert.equal(g.player.airKind,'pounce');assert.equal(g.player.onGround,false);assert.equal(g.player.actionBuffer,0);assert.equal(g.round.score,0);
  step(g,80);assert.equal(g.player.onGround,true);assert.equal(g.player.actionBuffer,0);assert.equal(g.round.score,0);
  const h=createGame();startRound(h);h.input.interact=true;step(h);assert.equal(h.player.airKind,'pounce');assert.equal(h.round.score,1);step(h,45);assert.equal(h.round.score,1);
});
test('pounce request expires outside forgiveness window; ordinary interaction remains for UI',()=>{
  const g=createGame();startRound(g);g.player.pounceLeft=.6;g.input.interact=true;step(g,45);assert.equal(g.player.airKind,null);assert.equal(g.player.actionBuffer,0);
  g.round=null;g.input.interact=true;step(g);assert.equal(g.input.interact,true);
});
test('full-speed stops, short direction changes and bounds stay safe across simulation rates',()=>{
  for(const hz of [30,60,120]) {
    const g=createGame();g.input.y=-1;g.input.sprint=true;step(g,hz,hz);assert.ok(g.player.speed>7.6);
    const z=g.player.z;g.input.y=0;step(g,hz,hz);const stop=z-g.player.z;
    assert.ok(stop>.5&&stop<.75,`stop ${stop} at ${hz}`);assert.ok(g.player.speed<.002);
    console.log(`Input03 ${hz} Hz sprint release: ${stop.toFixed(3)} world units`);
    for(let i=0;i<4*hz;i++){g.input.x=Math.cos(i/hz*8);g.input.y=Math.sin(i/hz*8);step(g,1,hz);assert.equal(blocked(g.player.x,g.player.z),false);assert.ok(Number.isFinite(g.player.angle));}
  }
});
