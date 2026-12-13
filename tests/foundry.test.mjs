import test from 'node:test';
import assert from 'node:assert/strict';
import { slideCircle } from '../src/game/combat/collision.ts';
import { ARENA, PLAYER } from '../src/game/config.ts';
import {
  FOUNDRY, foundryAnvils, foundryFlowHits, foundryMove, foundryRay, foundrySlagTarget, foundryWave, foundryWaveHits,
} from '../src/game/enemies/FoundryRules.ts';

test('Foundry alternates wall-reaching attacks at long range without extending anvil or slag range', () => {
  assert.equal(foundryMove(FOUNDRY.stompRange), 'stomp');
  assert.equal(foundryMove(FOUNDRY.stompRange + 1), 'flow');
  assert.equal(foundryMove(FOUNDRY.anvilMin, 'slag'), 'flow');
  assert.equal(foundryMove(FOUNDRY.anvilMin, 'flow'), 'wave');
  assert.equal(foundryMove(FOUNDRY.slagRange, 'wave'), 'slag');
  assert.equal(foundryMove(2000), 'flow');
  assert.equal(foundryMove(2000, 'flow'), 'wave');
  assert.equal(foundryMove(2000, 'wave'), 'flow');
  assert.equal(foundryAnvils({ x: 200, y: 900 }, { x: 2200, y: 900 }), null);
});

test('solid anvils block a direct retreat but leave a route around the pair', () => {
  const origin = { x: 500, y: 500 };
  const target = { x: 800, y: 500 };
  const anvils = foundryAnvils(origin, target);
  assert.ok(anvils);
  const [left, right] = anvils;
  assert.equal(left.x, target.x + FOUNDRY.anvilLead);
  assert.equal(right.y - left.y, FOUNDRY.anvilSpacing);
  const bounds = { minX: 114, minY: 114, maxX: 2286, maxY: 1686 };
  const player = { ...target };
  slideCircle(player, 1100, target.y, PLAYER.radius, anvils, bounds);
  assert.ok(player.x < left.x, 'cannot sweep straight through the middle of the pair');
  for (const anvil of anvils) {
    assert.ok(Math.hypot(player.x - anvil.x, player.y - anvil.y) >= anvil.radius + PLAYER.radius - 1e-6);
  }
  slideCircle(player, 800, player.y, PLAYER.radius, anvils, bounds);
  slideCircle(player, 800, 610, PLAYER.radius, anvils, bounds);
  slideCircle(player, 1100, 610, PLAYER.radius, anvils, bounds);
  assert.deepEqual(player, { x: 1100, y: 610 });
});

test('anvil placements rotate near a wall instead of clipping through it', () => {
  const origin = { x: ARENA.inset + 54, y: 440 };
  const target = { x: ARENA.inset + 32, y: 740 };
  const anvils = foundryAnvils(origin, target);
  assert.equal(anvils?.length, 2);
  for (const anvil of anvils) assert.ok(anvil.x >= ARENA.inset + FOUNDRY.anvilRadius);
});

test('a locked furnace stream stops on the first aligned anvil and has a fixed width', () => {
  const origin = { x: 500, y: 400 };
  const ray = foundryRay(origin, 0, [{ x: 1350, y: 400 }, { x: 1150, y: 400 }]);
  assert.equal(ray.blockedBy, 1);
  assert.equal(ray.x + ray.length, 1150 - FOUNDRY.anvilRadius);
  assert.equal(foundryFlowHits(ray, { x: 1000, y: 400 }), true);
  assert.equal(foundryFlowHits(ray, { x: 700, y: 400 + FOUNDRY.flowHalfWidth + PLAYER.radius + 1 }), false);
  assert.equal(foundryFlowHits(ray, { x: 1200, y: 400 }), false);
});

test('unaligned anvils leave the stream open, and the warning ends at the arena wall', () => {
  const origin = { x: ARENA.width - 350, y: 900 };
  const ray = foundryRay(origin, 0, [{ x: origin.x + 140, y: origin.y + FOUNDRY.anvilRadius + 1 }]);
  assert.equal(ray.blockedBy, null);
  assert.equal(ray.x + ray.length, ARENA.width - ARENA.inset);
  assert.equal(foundryFlowHits(ray, { x: origin.x + 180, y: origin.y }), true);
  const acrossArena = foundryRay(origin, Math.PI, []);
  assert.equal(acrossArena.x - acrossArena.length, ARENA.inset);
  assert.equal(foundryFlowHits(acrossArena, { x: ARENA.inset + PLAYER.radius, y: 900 }), true);
});

test('a traveling crossbar hits only its swept section, and enraged fire widens at the side', () => {
  const origin = { x: 650, y: 750 };
  const ordinary = foundryWave(origin, 0, false);
  const enraged = foundryWave(origin, 0, true);
  assert.equal(ordinary.x + ordinary.travel + FOUNDRY.waveThickness / 2, ARENA.width - ARENA.inset);
  assert.equal(ordinary.left + ordinary.right, FOUNDRY.waveSpan);
  assert.equal(enraged.left + enraged.right, FOUNDRY.enragedWaveSpan);
  const target = { x: ordinary.x + 160, y: ordinary.y };
  assert.equal(foundryWaveHits(ordinary, 10, 70, target), false);
  assert.equal(foundryWaveHits(ordinary, 10, 270, target), true);
  assert.equal(foundryWaveHits(ordinary, 210, 270, target), false);
  const flank = { x: target.x, y: ordinary.y + 180 };
  assert.equal(foundryWaveHits(ordinary, 10, 270, flank), false);
  assert.equal(foundryWaveHits(enraged, 10, 270, flank), true);
  const farTarget = { x: ARENA.width - ARENA.inset - PLAYER.radius, y: ordinary.y };
  assert.equal(foundryWaveHits(ordinary, 10, 430, farTarget), false);
  assert.equal(foundryWaveHits(ordinary, ordinary.travel - 15, ordinary.travel, farTarget), true);
});

test('the crossbar trims its wall-side end and declines a cast directly into a nearby wall', () => {
  const origin = { x: ARENA.inset + 54, y: 750 };
  const wave = foundryWave(origin, Math.PI / 2, true);
  assert.ok(wave.left > wave.right);
  assert.equal(wave.right, 54);
  assert.equal(foundryWave(origin, Math.PI, true), null);
});

test('a wave aimed at a far corner retains width and reaches an edge-hugging player', () => {
  const origin = { x: ARENA.width / 2, y: ARENA.height / 2 };
  const corner = { x: ARENA.width - ARENA.inset, y: ARENA.height - ARENA.inset };
  const angle = Math.atan2(corner.y - origin.y, corner.x - origin.x);
  const wave = foundryWave(origin, angle, false);
  assert.ok(wave.left > 0 && wave.right > 0);
  assert.equal(foundryWaveHits(wave, wave.travel - 30, wave.travel, {
    x: corner.x - PLAYER.radius, y: corner.y - PLAYER.radius,
  }), true);
});

test('slag fields stay inside the arena even when the player hugs a corner', () => {
  const margin = ARENA.inset + FOUNDRY.slagRadius;
  const x = ARENA.inset + PLAYER.radius, y = ARENA.height - ARENA.inset - PLAYER.radius;
  assert.deepEqual(foundrySlagTarget({ x, y }), { x: margin, y: ARENA.height - margin });
  assert.deepEqual(foundrySlagTarget({ x: 1200, y: 900 }), { x: 1200, y: 900 });
});
