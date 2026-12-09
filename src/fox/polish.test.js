import assert from 'node:assert/strict';
import test from 'node:test';
import { createGame, movementAmplitude, resetPlayer, updatePlayer, startRound } from './game.js';
import { createCameraRig, updateCameraRig } from './cameraRig.js';
import { createLocomotionBlend, updateLocomotionBlend } from './animationBlend.js';
import { blocked, cameraClearance, ground, obstacles } from './world.js';

function pose(g, rig, dt = 1/60, width = 1280, active = true) {
  updateCameraRig(rig, g.player, g.view, dt, width, active);
  g.view.snap = false;
  return rig;
}
function armLength(g, rig) {
  return Math.hypot(rig.position.x-g.player.x, rig.position.y-rig.height-.89, rig.position.z-g.player.z);
}
function checkPose(g, rig) {
  const {x,y,z} = rig.position;
  assert.ok([x,y,z,rig.aim.x,rig.aim.y,rig.aim.z].every(Number.isFinite));
  assert.ok(y >= ground(x,z)+.24, `camera below terrain: ${x},${y},${z}`);
  assert.ok(cameraClearance(g.player.x,rig.height+.89,g.player.z,x-g.player.x,y-rig.height-.89,z-g.player.z) >= .9999, 'final ray intersects obstruction');
  assert.ok(armLength(g,rig)>=1.65-1e-9, 'camera collapses into fox');
}

test('gentle joystick onset and unchanged normal movement', () => {
  assert.equal(movementAmplitude(.09),0);
  assert.ok(movementAmplitude(.10)<.002);
  assert.equal(movementAmplitude(.35),.35);
  assert.equal(movementAmplitude(1.4),1);
  for (let m=.001;m<1;m+=.001) assert.ok(movementAmplitude(m)>=movementAmplitude(m-.001)-1e-9);
  const g=createGame();g.input.y=-.1;
  for(let i=0;i<60;i++)updatePlayer(g,1/60);
  assert.ok(g.player.speed<.01);
});

test('camera snaps to round and exploration resets without stale position', () => {
  const g=createGame(), rig=createCameraRig();
  pose(g,rig);
  startRound(g); pose(g,rig); checkPose(g,rig);
  assert.ok(Math.abs(rig.height-ground(g.player.x,g.player.z))<1e-9);
  assert.ok(Math.hypot(rig.aim.x-g.player.x,rig.aim.z-g.player.z)<1.25);
  const resetId=g.player.resetId;
  g.round=null;resetPlayer(g);pose(g,rig);checkPose(g,rig);
  assert.equal(g.player.resetId,resetId+1);
  assert.ok(Math.abs(rig.height-ground(g.player.x,g.player.z))<1e-9);
});

test('near-wall rescue maintains useful camera arm at cabins and trees', () => {
  let count=0, rescued=0, baselineShort=0, minArm=Infinity;
  for(const [x,z,w,h] of obstacles) {
    for(const [dx,dz,yaw] of [[w+.22,0,-Math.PI/2],[-w-.22,0,Math.PI/2],[0,h+.22,Math.PI],[0,-h-.22,0]]) {
      const g=createGame();Object.assign(g.player,{x:x+dx,z:z+dz});
      if(blocked(g.player.x,g.player.z))continue;
      g.player.y=ground(g.player.x,g.player.z);g.view.yaw=yaw;
      const d=g.view.distance, pitch=g.view.pitch;
      const oldArm=d*cameraClearance(g.player.x,g.player.y+.89,g.player.z,Math.sin(yaw)*d*Math.cos(pitch),d*Math.sin(pitch),Math.cos(yaw)*d*Math.cos(pitch));
      if(oldArm<1.65)baselineShort++;
      const rig=pose(g,createCameraRig());checkPose(g,rig);count++;rescued+=Number(rig.rescued);minArm=Math.min(minArm,armLength(g,rig));
      for(let i=0;i<30;i++){pose(g,rig);checkPose(g,rig);}
    }
  }
  assert.ok(count>100 && rescued>100);
  console.log(`Near-wall cases: ${count}; old arm below 1.65: ${baselineShort}; rescued: ${rescued}; minimum new initial arm: ${minArm.toFixed(3)}`);
});

test('camera zoom is eased and similar at 30, 60 and 120 Hz', () => {
  const samples=[];
  for(const hz of [30,60,120]) {
    const g=createGame(),rig=pose(g,createCameraRig());
    const before=rig.distance;g.view.distance=7;
    pose(g,rig,1/hz);assert.ok(rig.distance>before && rig.distance<7);
    for(let i=1;i<hz;i++)pose(g,rig,1/hz);
    samples.push(rig.distance);checkPose(g,rig);
  }
  assert.ok(Math.max(...samples)-Math.min(...samples)<1e-8);
});

test('camera remains usable through walking, sprinting, reversal, jump and orbit', () => {
  let frames=0;
  for(const hz of [30,60,120])for(const width of [390,1280]) {
    const g=createGame(),rig=pose(g,createCameraRig(),1/hz,width);
    for(let i=0;i<6*hz;i++) {
      const t=i/hz;
      g.input.y=t<1.5?-1:t<3?1:0;g.input.x=t>=3&&t<4.5?1:0;
      g.input.sprint=t>1 && t<4;
      if(i===Math.round(hz*2.4))g.input.jump=true;
      if(t>=4.5) {g.view.manual=1;g.view.yaw+=2/hz;}
      updatePlayer(g,1/hz);pose(g,rig,1/hz,width);checkPose(g,rig);frames++;
    }
  }
  console.log(`Dynamic camera frames checked: ${frames}`);
});

test('animation blend remains normalized through sprint, airborne and landing', () => {
  for(const hz of [30,60,120]) {
    const w=createLocomotionBlend();
    for(const [speed,air,seconds] of [[0,false,1],[1.2,false,1],[4.25,false,1],[7.7,false,1],[7.7,true,.4],[2,false,1],[0,false,1]]) {
      for(let i=0;i<Math.round(seconds*hz);i++){
        updateLocomotionBlend(w,speed,air,1/hz);
        assert.ok([w.idle,w.walk,w.run].every(x=>x>=0&&x<=1));
        assert.ok(Math.abs(w.idle+w.walk+w.run-1)<1e-12);
        assert.ok(w.walkRate>=.45&&w.walkRate<=3&&w.runRate>=.18&&w.runRate<=7.7/2.82);
      }
    }
    assert.ok(w.idle>.999 && w.run<.001);
    const before={...w};updateLocomotionBlend(w,7.7,true,0);assert.deepEqual(w,before);
  }
});
