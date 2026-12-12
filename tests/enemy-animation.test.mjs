import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ENEMY_ART_RES,
  computeEnemyPose,
  enemyArmLayout,
  enemyArtScale,
  enemyFocusLayout,
  enemyLegLayout,
  isFloatingCaster,
} from '../src/game/enemies/enemyAnimation.ts';
import { computeWormSegments, WORM_SEGMENT_COUNT } from '../src/game/enemies/wormAnimation.ts';

function baseInput(overrides = {}) {
  return {
    kind: 'chaser',
    variant: 'normal',
    baseScale: 0.25,
    facing: 1,
    aimX: 1,
    aimY: 0,
    idlePhase: 0.7,
    walkPhase: 0.9,
    walkAmount: 0,
    moveDx: 1,
    moveDy: 0,
    charge: 0,
    strike: 0,
    dashing: false,
    flash: 0,
    windupMs: 0,
    ...overrides,
  };
}

test('regular enemies use 2x supersampled scale while Bosses keep 1x logical scale', () => {
  assert.equal(ENEMY_ART_RES, 2);
  assert.equal(enemyArtScale('chaser', 20), 20 / 40 / 2);
  assert.equal(enemyArtScale('brute', 36), 36 / 58 / 2);
  assert.equal(enemyArtScale('ranged', 16), 16 / 40 / 2);
  assert.equal(enemyArtScale('boss', 44), 44 / 40);
});

test('all ten regular enemy kinds partition cleanly into legged actors, floating focus casters, or legless worm', () => {
  for (const kind of ['chaser', 'swift', 'brute', 'whirlwind', 'bomber']) {
    assert.ok(enemyLegLayout(kind), `${kind} should have leg layout`);
    assert.equal(enemyFocusLayout(kind), null);
    assert.equal(isFloatingCaster(kind), false);
  }
  assert.equal(enemyLegLayout('burrower'), null);
  assert.equal(enemyFocusLayout('burrower'), null, 'burrower uses dedicated 5-segment worm rig instead of focus layer');
  assert.equal(isFloatingCaster('burrower'), false);
  for (const [kind, variant, behind] of [
    ['ranged', 'normal', false],
    ['ranged', 'volley', false],
    ['artillery', 'normal', false],
    ['artillery', 'triple', false],
    ['priest', 'normal', false],
    ['priest', 'ward', true],
    ['hook', 'normal', false],
    ['hook', 'tether', false],
  ]) {
    assert.equal(enemyLegLayout(kind), null);
    const focus = enemyFocusLayout(kind, variant);
    assert.ok(focus, `${kind}/${variant} should have focus layout`);
    assert.equal(focus.behind, behind);
    assert.equal(isFloatingCaster(kind), true);
  }
});

test('grounded enemies settle bodyY at -3 when idle while breathing via scale', () => {
  for (const kind of ['chaser', 'swift', 'brute', 'whirlwind', 'burrower', 'bomber']) {
    const a = computeEnemyPose(baseInput({ kind, idlePhase: 0 }));
    const b = computeEnemyPose(baseInput({ kind, idlePhase: 0.65 }));
    assert.equal(a.bodyY, -3);
    assert.equal(b.bodyY, -3);
    assert.notEqual(a.scaleY, b.scaleY, `${kind} should breathe subtly when idle`);
  }
});

test('floating casters hover continuously and animate independent focus accessories', () => {
  for (const [kind, variant] of [
    ['ranged', 'normal'],
    ['artillery', 'normal'],
    ['artillery', 'triple'],
    ['priest', 'normal'],
    ['priest', 'ward'],
    ['hook', 'normal'],
    ['hook', 'tether'],
  ]) {
    const a = computeEnemyPose(baseInput({ kind, variant, idlePhase: 0.2 }));
    const b = computeEnemyPose(baseInput({ kind, variant, idlePhase: 1.4 }));
    assert.ok(a.bodyY < -3 && b.bodyY < -3, `${kind} should float above baseline`);
    assert.notEqual(a.bodyY, b.bodyY);
    assert.ok(
      a.focusY !== b.focusY || a.focusRotation !== b.focusRotation || a.focusScaleX !== b.focusScaleX,
      `${kind}/${variant} focus layer should animate independently`,
    );
  }
});

test('archetype attack, dash, bomber overload, and hit flinch produce distinct readable poses', () => {
  const bruteWindup = computeEnemyPose(baseInput({ kind: 'brute', charge: 0.8 }));
  const bruteStrike = computeEnemyPose(baseInput({ kind: 'brute', strike: 1 }));
  assert.equal(bruteWindup.legsLocked, true);
  assert.ok(bruteWindup.bodyY < -10, 'brute rises during heavy slam windup');
  assert.ok(bruteStrike.bodyX > 10 && bruteStrike.scaleX > bruteWindup.scaleX, 'brute slams forward with impact squash');

  const dasherDash = computeEnemyPose(baseInput({ kind: 'swift', variant: 'dasher', dashing: true }));
  assert.equal(dasherDash.legsLocked, true);
  assert.ok(dasherDash.scaleX > 0.25 && dasherDash.scaleY < 0.25, 'dasher stretches sleekly during dash');

  const bomberIdle = computeEnemyPose(baseInput({ kind: 'bomber' }));
  const bomberCharge = computeEnemyPose(baseInput({ kind: 'bomber', charge: 0.9, windupMs: 120 }));
  assert.ok(bomberCharge.scaleX > bomberIdle.scaleX * 1.15, 'bomber swells noticeably while charging');

  const rangedWindup = computeEnemyPose(baseInput({ kind: 'ranged', charge: 0.8 }));
  const rangedRecoil = computeEnemyPose(baseInput({ kind: 'ranged', strike: 1 }));
  assert.ok(rangedWindup.focusRotation > 0 && rangedRecoil.focusRotation < 0, 'ranged staff aims forward then recoils');

  const neutral = computeEnemyPose(baseInput({ kind: 'chaser', flash: 0 }));
  const hit = computeEnemyPose(baseInput({ kind: 'chaser', flash: 1 }));
  assert.ok(hit.scaleX > neutral.scaleX && hit.scaleY < neutral.scaleY, 'hit flinch squashes cleanly');
});

test('all four melee enemies have articulated arm layouts and visibly swing arms on windup and strike/spin', () => {
  for (const kind of ['chaser', 'swift', 'brute']) {
    assert.ok(enemyArmLayout(kind), `${kind} should expose articulated melee arms`);
    const windup = computeEnemyPose(baseInput({ kind, charge: 0.9 }));
    const strike = computeEnemyPose(baseInput({ kind, strike: 1 }));
    assert.ok(windup.rightArmRotation > 1.2, `${kind} leading arm should rear back/up during windup`);
    assert.ok(strike.rightArmRotation < -0.9, `${kind} leading arm should slash/slam forward on strike`);
    assert.ok(strike.rightArmX > windup.rightArmX, `${kind} leading arm should extend forward on strike`);
  }
  assert.ok(enemyArmLayout('whirlwind'), 'whirlwind should expose articulated twin-blade arms');
  const wwWindup = computeEnemyPose(baseInput({ kind: 'whirlwind', charge: 0.9 }));
  assert.equal(wwWindup.legsLocked, true, 'whirlwind plants legs while coiling up');
  assert.ok(wwWindup.rightArmRotation > 1.2 && wwWindup.leftArmRotation > 1.2, 'whirlwind coils both blades to build spin torque on windup');
  const wwSpinA = computeEnemyPose(baseInput({ kind: 'whirlwind', spinning: true, spinPhase: 0 }));
  const wwSpinB = computeEnemyPose(baseInput({ kind: 'whirlwind', spinning: true, spinPhase: Math.PI }));
  assert.equal(wwSpinA.legsLocked, true, 'whirlwind locks walk stride during spin');
  assert.notEqual(wwSpinA.flipX, wwSpinB.flipX, 'whirlwind flips facing smoothly across spin revolution');
  assert.ok(Math.abs(wwSpinA.leftArmRotation) > 1.2 && Math.abs(wwSpinA.rightArmRotation) > 1.2, 'whirlwind flings both blades outward horizontally during spin');
  for (const kind of ['ranged', 'artillery', 'bomber', 'priest', 'hook', 'burrower']) {
    assert.equal(enemyArmLayout(kind), null, `${kind} should not create melee arm layers`);
  }
  const guardWindup = computeEnemyPose(baseInput({ kind: 'brute', variant: 'guardian', charge: 0.9 }));
  assert.ok(guardWindup.leftArmRotation < 0 && guardWindup.rightArmRotation > 1.8, 'guardian braces shield while raising right fist');
});

test('burrower worm crawls flat on ground and dives/emerges strictly head-first', () => {
  const wormBase = {
    facing: 1,
    aimX: 1,
    idlePhase: 0,
    walkPhase: 0,
    walkAmount: 0,
    burrowPhase: 'surface',
    phaseProgress: 0,
    flash: 0,
    sizeScale: 1,
  };

  // Flat horizontal peristaltic crawl along the ground
  const crawlA = computeWormSegments({ ...wormBase, walkAmount: 1, walkPhase: 0.4 });
  const crawlB = computeWormSegments({ ...wormBase, walkAmount: 1, walkPhase: 2.4 });
  assert.equal(crawlA.segments.length, WORM_SEGMENT_COUNT);
  assert.ok(crawlA.segments.every(s => s.visible), 'all 5 worm segments visible while crawling');
  assert.ok(crawlA.segments[0].x > crawlA.segments[4].x + 25, 'head leads ahead of tail horizontally when facing right');
  assert.ok(crawlA.segments.every(s => s.y >= 1 && s.y <= 9), 'crawling worm stays low and flat on the ground');
  assert.notEqual(crawlA.segments[2].scaleX, crawlB.segments[2].scaleX, 'peristaltic wave stretches and compresses rings');

  // Head-first dive: head pitches straight down and vanishes underground BEFORE the tail!
  const diveEarly = computeWormSegments({ ...wormBase, burrowPhase: 'diving', phaseProgress: 0.25 });
  const diveMid = computeWormSegments({ ...wormBase, burrowPhase: 'diving', phaseProgress: 0.55 });
  const diveDone = computeWormSegments({ ...wormBase, burrowPhase: 'diving', phaseProgress: 1.0 });
  assert.equal(diveEarly.holeVisible, true);
  assert.ok(diveEarly.segments[0].rotation > 0.8, 'head pitches sharply nose-down into burrow hole first');
  assert.equal(diveMid.segments[0].visible, false, 'head has already entered underground mid-dive');
  assert.equal(diveMid.segments[4].visible, true, 'tail is still visibly above ground following head in');
  assert.ok(diveDone.segments.every(s => !s.visible), 'all segments completely submerged at end of dive');

  // Head-first emerge: head bursts straight upward out of hole FIRST while tail is still underground!
  const emergeEarly = computeWormSegments({ ...wormBase, burrowPhase: 'emerge', phaseProgress: 0.14 });
  const emergeDone = computeWormSegments({ ...wormBase, burrowPhase: 'emerge', phaseProgress: 1.0 });
  assert.equal(emergeEarly.holeVisible, true);
  assert.equal(emergeEarly.segments[0].visible, true, 'head emerges out of ground first');
  assert.ok(emergeEarly.segments[0].rotation < -1.2, 'head points straight upward breaking out of burrow hole');
  assert.equal(emergeEarly.segments[4].visible, false, 'tail remains underground until head and torso clear hole');
  assert.ok(emergeDone.segments.every(s => s.visible), 'all 5 segments emerge cleanly onto the floor');
});

test('inkbook shoulder tabs stay connected and focus pivots follow the paper cutouts', () => {
  assert.deepEqual(enemyFocusLayout('ranged'), { pivotX: 92, pivotY: 80, behind: false });
  assert.deepEqual(enemyFocusLayout('priest'), { pivotX: 64, pivotY: 31, behind: false });
  for (const kind of ['chaser', 'swift', 'brute', 'whirlwind']) {
    for (const facing of [-1, 1]) {
      for (let i = 0; i <= 20; i++) {
        const p = computeEnemyPose(baseInput({ kind, facing, aimX: facing,
          charge: Math.max(0, 1 - i / 10), strike: Math.max(0, i / 10 - 1) }));
        for (const offset of [p.leftArmX, p.leftArmY, p.rightArmX, p.rightArmY]) {
          assert.ok(Math.abs(offset) <= 6, kind + ' shoulder offset ' + offset);
        }
      }
    }
  }
});
