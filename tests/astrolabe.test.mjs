import test from 'node:test';
import assert from 'node:assert/strict';
import { ARENA, PLAYER } from '../src/game/config.ts';
import { bossKind, bossKinds, bossSlots, enemySpec, isBoss } from '../src/game/enemies/roster.ts';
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

test('astrolabe joins Boss identity, three-Boss rotation, and mid-tier stats', () => {
  assert.equal(isBoss('astrolabe'), true);
  assert.deepEqual([5, 10, 15, 20, 25, 30, 35].map(bossKind), [
    'boss',
    'weaver',
    'astrolabe',
    'boss',
    'weaver',
    'astrolabe',
    'boss',
  ]);
  const g15 = enemySpec('boss', 15);
  const w15 = enemySpec('weaver', 15);
  const a15 = enemySpec('astrolabe', 15);
  assert.ok(a15.health > w15.health && a15.health < g15.health);
  assert.ok(a15.damage > w15.damage && a15.damage < g15.damage);
  assert.equal(a15.radius, 48);
  assert.equal(a15.knockback, 15);
  assert.equal(bossSlots(5), 1);
  assert.equal(bossSlots(15), 1);
  assert.equal(bossSlots(20), 2);
  assert.equal(bossSlots(25), 1);
  assert.equal(bossSlots(19), 0);
});

test('wave 20 spawns two distinct random Bosses covering all three pairings', () => {
  assert.deepEqual(bossKinds(1), []);
  assert.deepEqual(bossKinds(5), ['boss']);
  assert.deepEqual(bossKinds(10), ['weaver']);
  assert.deepEqual(bossKinds(15), ['astrolabe']);
  assert.deepEqual(bossKinds(25), ['weaver']);
  assert.deepEqual(bossKinds(30), ['astrolabe']);

  const pairs = new Set();
  for (const r1 of [0, 0.34, 0.67, 0.99]) {
    for (const r2 of [0, 0.51, 0.99]) {
      let step = 0;
      const picked = bossKinds(20, () => (step++ === 0 ? r1 : r2));
      assert.equal(picked.length, 2);
      assert.notEqual(picked[0], picked[1]);
      assert.ok(isBoss(picked[0]) && isBoss(picked[1]));
      pairs.add([...picked].sort().join('+'));
    }
  }
  assert.deepEqual([...pairs].sort(), ['astrolabe+boss', 'astrolabe+weaver', 'boss+weaver']);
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
  assert.equal(astrolabeAnchorHealth(780), Math.round(780 * ASTROLABE.anchorHpRatio));
  assert.ok(astrolabeAnchorHealth(enemySpec('astrolabe', 15).health) > astrolabeAnchorHealth(780));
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
