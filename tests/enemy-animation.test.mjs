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
  assert.ok(enemyFocusLayout('burrower'), 'burrower worm should have articulated head/maw focus layout');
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

  const wormSlither = computeEnemyPose(baseInput({ kind: 'burrower', walkAmount: 1, walkPhase: 1.2 }));
  const wormDive = computeEnemyPose(baseInput({ kind: 'burrower', burrowPhase: 'diving', burrowProgress: 0.75 }));
  const wormEmerge = computeEnemyPose(baseInput({ kind: 'burrower', strike: 1 }));
  assert.notEqual(wormSlither.focusX, 0, 'worm head/maw sways out of phase while slithering');
  assert.ok(wormDive.bodyY > 5 && wormDive.focusY > 8, 'worm plunges head-first into soil while diving');
  assert.ok(wormEmerge.bodyY < -10 && wormEmerge.focusScaleX > 1.2, 'worm stretches skyward and flares toothed maw wide on emergence');
});
