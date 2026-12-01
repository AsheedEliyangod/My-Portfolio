import assert from "node:assert/strict";
import test from "node:test";
import {createGame, updatePlayer, startRound, pounce} from "./game.js";
import {ground} from "./world.js";

function advance(g, seconds, hz=60) {
  for (let i=0;i<Math.round(seconds*hz);i++) updatePlayer(g,1/hz);
}

test("analog acceleration, sprint buildup and stopping distance",()=>{
  const g=createGame();
  g.input.y=-.35;
  advance(g,.1);
  assert.ok(g.player.speed>0 && g.player.speed<1.25);
  advance(g,.7);
  assert.ok(Math.abs(g.player.speed-4.25*.35)<.04);
  g.input.y=-1;g.input.sprint=true;
  advance(g,.12);assert.ok(g.player.speed>2 && g.player.speed<6);
  advance(g,.9);assert.ok(g.player.speed>7.5);
  const z=g.player.z;g.input.y=0;advance(g,.8);
  assert.ok(z-g.player.z>.3 && z-g.player.z<1);
  assert.ok(g.player.speed<.02);
});

test("a rolling stick and rapid reversals keep ground velocity aligned with facing",()=>{
  for(const hz of [30,60,120]) {
    const g=createGame();g.player.x=7;g.player.z=0;
    for(let i=0;i<3*hz;i++) {
      const t=i/hz;
      const direction=t<2 ? t*Math.PI : (Math.floor(t*5)%2)*Math.PI;
      g.input.x=.62*Math.sin(direction);g.input.y=-.62*Math.cos(direction);
      updatePlayer(g,1/hz);
      assert.ok(Math.abs(g.player.y-ground(g.player.x,g.player.z))<.0001);
      assert.ok(g.player.vx*Math.sin(g.player.angle)+g.player.vz*Math.cos(g.player.angle)>=-.0001);
    }
  }
});

test("a successful pounce follows through and scores once per launch",()=>{
  const g=createGame();startRound(g);
  assert.ok(pounce(g));assert.equal(g.player.airKind,"pounce");
  const start=g.player.z;advance(g,.14);
  assert.ok(start-g.player.z>.6);assert.equal(g.round.score,1);
  advance(g,.45);assert.ok(g.player.onGround);
});
