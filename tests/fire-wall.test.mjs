import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { FireWall, fireFront, FIRE_HALF_ANGLE } from '../src/game/effects/FireWall.ts';

globalThis.importScripts = () => {};
globalThis.window = {};
globalThis.document = { documentElement: {} };
const Graphics = createRequire(import.meta.url)('phaser/src/gameobjects/graphics/Graphics');
delete globalThis.window;
delete globalThis.document;
delete globalThis.importScripts;

test('fire wall keeps its damage front and draws bounded animated geometry at every upgrade', () => {
  const g = Object.assign(Object.create(Graphics.prototype), { commandBuffer: [] });
  const wall = new FireWall();
  assert.equal(FIRE_HALF_ANGLE * 360 / Math.PI, 100);
  assert.equal(fireFront(520, 0), 60);
  assert.equal(fireFront(520, .5), 290);
  assert.equal(fireFront(520, 1), 520);
  for (const range of [520, 1500]) {
    for (let round = 0; round < 6; round++) {
      for (let frame = 0; frame < 27; frame++) {
        const t = frame / 27;
        wall.draw(g.clear(), fireFront(range, t), t, round);
        assert.ok(g.commandBuffer.length > 0 && g.commandBuffer.length < 10000);
        assert.ok(g.commandBuffer.every(Number.isFinite));
      }
    }
  }
  wall.draw(g.clear(), 400, .5, 0);
  const first = [...g.commandBuffer];
  wall.draw(g.clear(), 400, .5, 1);
  assert.notDeepEqual(g.commandBuffer, first);
});
