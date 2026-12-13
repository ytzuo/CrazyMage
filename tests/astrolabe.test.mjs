import test from 'node:test';
import assert from 'node:assert/strict';
import { ARENA, PLAYER } from '../src/game/config.ts';
import { bossKinds, bossSlots, createBossDrawBag, enemySpec, isBoss } from '../src/game/enemies/roster.ts';
import {
  ASTROLABE,
  astrolabeAnchorHealth,
  astrolabeAnchorPositions,
  astrolabeAnnulusHit,
  astrolabeCrossStartAngle,
  astrolabeMove,
  astrolabeRay,
  astrolabeSweepStartAngle,
} from '../src/game/enemies/AstrolabeRules.ts';

test('astrolabe has Boss identity and mid-tier stats', () => {
  assert.equal(isBoss('astrolabe'), true);
  const g15 = enemySpec('boss', 15);
  const w15 = enemySpec('weaver', 15);
  const a15 = enemySpec('astrolabe', 15);
  assert.ok(a15.health > w15.health && a15.health < g15.health);
  assert.ok(a15.damage > w15.damage && a15.damage < g15.damage);
  assert.equal(a15.radius, 48);
  assert.equal(a15.knockback, 15);
});

const bossRolls = [0.125, 0.375, 0.625, 0.875];

test('Boss slots switch from one to two at wave 20 and skip ordinary waves', () => {
  for (let wave = 0; wave <= 100; wave++) {
    const expected = wave > 0 && wave % 5 === 0 ? (wave < 20 ? 1 : 2) : 0;
    assert.equal(bossSlots(wave), expected, `wave ${wave}`);
    if (expected === 0) assert.deepEqual(bossKinds(wave, () => assert.fail('non-Boss waves must not draw')), []);
  }
});

test('each Boss wave before wave 20 can draw any of the four Bosses', () => {
  for (const wave of [5, 10, 15]) {
    assert.deepEqual(bossRolls.map(roll => bossKinds(wave, () => roll)), [['boss'], ['weaver'], ['astrolabe'], ['foundry']]);
  }
});

test('each Boss wave from wave 20 draws a distinct pair in any of twelve orders', () => {
  for (const wave of [20, 25, 30, 35, 100]) {
    const pairs = new Set();
    for (const first of bossRolls) {
      for (const second of [1 / 6, 0.5, 5 / 6]) {
        const rolls = [first, second];
        const picked = bossKinds(wave, () => rolls.shift());
        assert.equal(picked.length, 2);
        assert.notEqual(picked[0], picked[1]);
        assert.ok(isBoss(picked[0]) && isBoss(picked[1]));
        pairs.add(picked.join('+'));
      }
    }
    assert.equal(pairs.size, 12, `wave ${wave}`);
  }
});

test('run-scoped Boss shuffle bag cycles through all four Bosses without repeating across consecutive waves', () => {
  // Even under a constant roll (always 0.375, which previously drew Weaver every wave), the bag covers all 4 Bosses
  const bag = createBossDrawBag();
  const w5 = bossKinds(5, () => 0.375, bag);
  const w10 = bossKinds(10, () => 0.375, bag);
  const w15 = bossKinds(15, () => 0.375, bag);
  const w20 = bossKinds(20, () => 0.375, bag);
  assert.deepEqual(w5, ['weaver']);
  assert.equal(new Set([...w5, ...w10, ...w15, w20[0]]).size, 4, 'first four Boss slots cover all 4 distinct Bosses');
  assert.notEqual(w20[0], w20[1], 'wave 20 pair remains distinct');
  assert.ok(!w10.includes(w5[0]) && !w15.includes(w10[0]), 'single-Boss waves never repeat back-to-back');

  // Trial 15-wave run (1 + 1 + 2 = 4 Bosses) sees all 4 Bosses with zero duplicates
  const trialBag = createBossDrawBag();
  const t5 = bossKinds(5, () => 0.1, trialBag);
  const t10 = bossKinds(10, () => 0.1, trialBag);
  const t15 = bossKinds(20, () => 0.1, trialBag);
  assert.equal(new Set([...t5, ...t10, ...t15]).size, 4);
});

test('astrolabe cycles moves deterministically: ring -> sweep -> prism -> cross -> ring', () => {
  assert.equal(astrolabeMove(null), 'ring');
  assert.equal(astrolabeMove('ring'), 'sweep');
  assert.equal(astrolabeMove('sweep'), 'prism');
  assert.equal(astrolabeMove('prism'), 'cross');
  assert.equal(astrolabeMove('cross'), 'ring');
});

test('Ring Tide annulus leaves inner core pocket and far exterior safe', () => {
  const cx = 1200, cy = 900;
  // Center and inner safe pocket (r=0, r=120; padding=18 -> 120+18=138 < 170)
  assert.equal(astrolabeAnnulusHit(cx, cy, ASTROLABE.ringSafeInner, ASTROLABE.ringOuterRadius, cx, cy), false);
  assert.equal(astrolabeAnnulusHit(cx, cy, ASTROLABE.ringSafeInner, ASTROLABE.ringOuterRadius, cx + 120, cy), false);
  // Danger ring middle (r=290) and inner/outer edge touching player radius
  assert.equal(astrolabeAnnulusHit(cx, cy, ASTROLABE.ringSafeInner, ASTROLABE.ringOuterRadius, cx + 290, cy), true);
  assert.equal(astrolabeAnnulusHit(cx, cy, ASTROLABE.ringSafeInner, ASTROLABE.ringOuterRadius, cx + ASTROLABE.ringSafeInner - PLAYER.radius + 1, cy), true);
  assert.equal(astrolabeAnnulusHit(cx, cy, ASTROLABE.ringSafeInner, ASTROLABE.ringOuterRadius, cx + ASTROLABE.ringOuterRadius + PLAYER.radius - 1, cy), true);
  // Safely outside outer ring
  assert.equal(astrolabeAnnulusHit(cx, cy, ASTROLABE.ringSafeInner, ASTROLABE.ringOuterRadius, cx + ASTROLABE.ringOuterRadius + PLAYER.radius + 5, cy), false);
});

test('Orbital Sweep starts offset from the player angle for both 2-beam and 3-beam forms', () => {
  for (const aim of [0, 0.7, -1.9, Math.PI]) {
    for (const enraged of [false, true]) {
      const start = astrolabeSweepStartAngle(aim, enraged);
      const beams = enraged ? 3 : 2;
      const expectedGap = enraged ? Math.PI / 3 : Math.PI / 4;
      for (let i = 0; i < beams; i++) {
        const beamAngle = start + (i * Math.PI * 2) / beams;
        const delta = Math.abs(Math.atan2(Math.sin(beamAngle - aim), Math.cos(beamAngle - aim)));
        assert.ok(delta >= expectedGap - 1e-6, `beam ${i} too close to player angle`);
      }
    }
  }
});

test('Prism Matrix anchor positions stay inside arena walls and anchor HP scales cleanly', () => {
  const margin = ARENA.inset + ASTROLABE.anchorDropRadius + 16;
  const corners = [
    [ARENA.inset + 20, ARENA.inset + 20],
    [ARENA.width - ARENA.inset - 20, ARENA.height - ARENA.inset - 20],
    [1200, 900],
  ];
  for (const [px, py] of corners) {
    for (const count of [ASTROLABE.anchorsNormal, ASTROLABE.anchorsEnraged]) {
      const pts = astrolabeAnchorPositions(px, py, count, 0.5);
      assert.equal(pts.length, count);
      for (const p of pts) {
        assert.ok(p.x >= margin - 1e-6 && p.x <= ARENA.width - margin + 1e-6);
        assert.ok(p.y >= margin - 1e-6 && p.y <= ARENA.height - margin + 1e-6);
      }
    }
  }
  assert.equal(astrolabeAnchorHealth(100), ASTROLABE.anchorMinHp);
  assert.equal(astrolabeAnchorHealth(1320), Math.round(1320 * ASTROLABE.anchorHpRatio));
  assert.ok(astrolabeAnchorHealth(enemySpec('astrolabe', 15).health) > astrolabeAnchorHealth(1320));
});

test('astrolabeRay clips rays cleanly at arena boundaries', () => {
  const margin = ARENA.inset + ASTROLABE.sweepRadius;
  for (let i = 0; i < 40; i++) {
    const x = margin + (i % 8) * 260;
    const y = margin + Math.floor(i / 8) * 320;
    const angle = i * 0.41;
    const end = astrolabeRay(x, y, angle, ASTROLABE.sweepLength, margin);
    assert.ok(end.x >= margin - 1e-6 && end.x <= ARENA.width - margin + 1e-6);
    assert.ok(end.y >= margin - 1e-6 && end.y <= ARENA.height - margin + 1e-6);
    assert.ok(end.length >= 0 && end.length <= ASTROLABE.sweepLength + 1e-6);
  }
});

test('Celestial Cross starts offset so player stands centered in a safe wedge for 4-beam and 6-beam stages', () => {
  for (const aim of [0, 0.55, -1.7, Math.PI]) {
    for (const beams of [ASTROLABE.crossBeamsNormal, ASTROLABE.crossBeamsEnragedThird]) {
      const start = astrolabeCrossStartAngle(aim, beams);
      const expectedHalfWedge = Math.PI / beams;
      for (let i = 0; i < beams; i++) {
        const beamAngle = start + (i * Math.PI * 2) / beams;
        const delta = Math.abs(Math.atan2(Math.sin(beamAngle - aim), Math.cos(beamAngle - aim)));
        assert.ok(delta >= expectedHalfWedge - 1e-6, `cross beam ${i} too close to player angle`);
      }
    }
  }
});
