import assert from "node:assert/strict";
import test from "node:test";
import { angleDelta, createGame, orbit, updatePlayer } from "./game.js";
import { cameraClearance, ground } from "./world.js";

function advance(game, seconds, hz) {
  for (let frame = 0; frame < Math.round(seconds * hz); frame++) updatePlayer(game, 1 / hz);
}

function nearHeading(actual, expected, tolerance = .035) {
  assert.ok(Math.abs(angleDelta(expected, actual)) < tolerance, `heading ${actual} should approach ${expected}`);
}

for (const hz of [30, 60, 120]) {
  test(`ordinary steering follows facing without feeding back at ${hz} Hz`, () => {
    const game = createGame();
    game.input.y = -1;
    advance(game, .25, hz);
    game.input.x = 1;
    game.input.y = 0;
    advance(game, 1.6, hz);
    nearHeading(game.player.angle, Math.PI / 2);
    nearHeading(game.view.yaw, -Math.PI / 2);

    // Change stick direction without lifting it. The camera has already swung 90 degrees.
    game.input.x = -1;
    advance(game, 2, hz);
    nearHeading(game.player.angle, -Math.PI / 2);
    nearHeading(game.view.yaw, Math.PI / 2);
    const z = game.player.z;
    orbit(game, 0, 12);
    advance(game, .5, hz);
    nearHeading(game.player.angle, -Math.PI / 2);
    assert.ok(Math.abs(game.player.z - z) < .01);
  });

  test(`manual hold, release and shortest-angle recenter at ${hz} Hz`, () => {
    const game = createGame();
    game.view.orbiting = true;
    orbit(game, -380, 0);
    const held = game.view.yaw;
    advance(game, 1.2, hz);
    game.view.orbiting = false;
    advance(game, .65, hz);
    nearHeading(game.view.yaw, held);
    advance(game, 2.4, hz);
    nearHeading(game.view.yaw, game.player.angle + Math.PI);

    game.player.angle = -.08;
    game.player.look = game.player.angle;
    game.view.yaw = -Math.PI + .06;
    const previous = game.view.yaw;
    advance(game, .1, hz);
    assert.ok(game.view.yaw < previous && previous - game.view.yaw < .14);
  });
}

test("a close wall shortens a long camera arm in world units", () => {
  const x = -10, z = -7.55;
  const fraction = cameraClearance(x, ground(x, z) + 1.25, z, 0, 1.2, -10);
  assert.ok(fraction >= 0 && fraction < .04);
  assert.equal(cameraClearance(x, ground(x, z) + 1.25, z, 0, 1.2, 5), 1);
});
