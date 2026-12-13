import test from 'node:test';
import assert from 'node:assert/strict';
import { isBoss, enemyKind, enemySpec, ENEMY_TYPES, WHIRLWIND, BURROWER } from '../src/game/enemies/roster.ts';
import { HOOK, hookEndpoint, hookPullTarget } from '../src/game/enemies/HookRules.ts';
import { ARENA, PLAYER } from '../src/game/config.ts';
import { rollVariant } from '../src/game/enemies/variants.ts';
import { waveDifficulty } from '../src/game/enemies/difficulty.ts';

test('wave one retains the original encounter and later waves grow', () => {
  assert.deepEqual(waveDifficulty(1), {count:6, health:1, damage:1, speed:1});
  const w2 = waveDifficulty(2);
  assert.equal(w2.count, 8);
  assert.ok(Math.abs(w2.health - 1.142) < 1e-12);
  assert.ok(Math.abs(w2.damage - 1.085) < 1e-12);
  assert.ok(Math.abs(w2.speed - 1.025) < 1e-12);
  assert.equal(waveDifficulty(3).count, 10);
});
test('enemy growth is monotonic and stops at explicit limits', () => {
  let previous=waveDifficulty(1);
  for(let wave=2;wave<=100;wave++) {
    const current=waveDifficulty(wave);
    for(const key of Object.keys(current)) assert.ok(current[key]>=previous[key]);
    assert.ok(current.count<=48&&current.speed<=1.3);
    previous=current;
  }
  const late = waveDifficulty(1000);
  assert.equal(late.count, 48);
  assert.equal(late.speed, 1.3);
  assert.ok(late.health > 2 && late.damage > 2);
});

test('new threats enter progressively and all normal types remain in later waves', () => {
  const kinds=wave=>new Set(Array.from({length:waveDifficulty(wave).count},(_,i)=>enemyKind(wave,i)));
  assert.deepEqual(kinds(1),new Set(['chaser']));
  assert.deepEqual(kinds(2),new Set(['chaser','swift']));
  assert.ok(kinds(3).has('ranged'));assert.ok(!kinds(3).has('brute'));
  assert.deepEqual(kinds(4),new Set(['chaser','swift','ranged','brute','artillery']));
  assert.ok(!kinds(4).has('whirlwind'));
  assert.ok(kinds(5).has('whirlwind'));
  assert.ok(!kinds(5).has('burrower'));
  assert.ok(kinds(6).has('burrower'));
  assert.ok(!kinds(6).has('hook'));
  assert.ok(kinds(7).has('hook'));
  assert.equal(kinds(100).size,10);
});
test('fragile enemies trade health for range or speed; brutes retain size and power', () => {
  const {chaser,swift,ranged,brute}=ENEMY_TYPES;
  assert.ok(swift.health<chaser.health&&swift.speed>chaser.speed);
  assert.ok(ranged.health<chaser.health&&ranged.range>chaser.range);
  assert.ok(brute.radius>chaser.radius&&brute.health>chaser.health&&brute.damage>chaser.damage);
  assert.ok(brute.windup>chaser.windup&&brute.knockback<chaser.knockback);
  const growth = waveDifficulty(1000);
  for(const kind of Object.keys(ENEMY_TYPES)) {
    const spec=enemySpec(kind,1000),base=ENEMY_TYPES[kind];
    assert.equal(spec.health,Math.round(base.health*growth.health));
    assert.equal(spec.damage,Math.round(base.damage*growth.damage*(isBoss(kind)?1.15:1)));
    assert.equal(spec.speed,base.speed*growth.speed);assert.equal(spec.radius,base.radius);
    assert.ok(Object.isFrozen(spec));
  }
});

test('whirlwind melee enemy enters at wave five with gale variant and bounded spin parameters', () => {
  assert.equal(WHIRLWIND.firstWave, 5);
  assert.ok(WHIRLWIND.galeRadius > WHIRLWIND.radius && WHIRLWIND.galeDuration > WHIRLWIND.duration);
  assert.ok(WHIRLWIND.galeSpeedScale > WHIRLWIND.spinSpeedScale && WHIRLWIND.spinKnockbackScale > 0 && WHIRLWIND.spinKnockbackScale < 1);
  assert.equal(rollVariant('whirlwind', () => 0.1, 5), 'gale');
  assert.equal(rollVariant('whirlwind', () => 0.99, 5), 'normal');
});

test('burrower enemy enters at wave six with spine variant and bounded subterranean timings', () => {
  assert.equal(BURROWER.firstWave, 6);
  assert.ok(BURROWER.burrowSpeed > ENEMY_TYPES.burrower.speed);
  assert.ok(BURROWER.spineEmergeRadius > BURROWER.emergeRadius && BURROWER.spineSurfaceRecovery > BURROWER.surfaceRecovery);
  assert.equal(BURROWER.spineShotCount, 4);
  assert.equal(rollVariant('burrower', () => 0.1, 6), 'spine');
  assert.equal(rollVariant('burrower', () => 0.99, 6), 'normal');
});

test('hook enemy enters at wave seven with tether variant, clipped rays, and safe bounded pull', () => {
  assert.equal(HOOK.firstWave, 7);
  assert.equal(rollVariant('hook', () => 0.1, 7), 'tether');
  assert.equal(rollVariant('hook', () => 0.99, 7), 'normal');

  const end = hookEndpoint(ARENA.width - ARENA.inset - 50, 900, 1, 0, HOOK.range);
  assert.ok(end.x <= ARENA.width - ARENA.inset - HOOK.hookRadius + 1e-6, 'hook clips cleanly at arena wall');

  const pull = hookPullTarget(1000, 900, 1300, 900);
  assert.equal(pull.x, 1300 - HOOK.pullDistance);
  assert.equal(pull.y, 900);

  const closePull = hookPullTarget(1000, 900, 1090, 900);
  assert.equal(closePull.x, 1000 + HOOK.pullStopGap, 'pull stops at safe gap and never overlaps caster center');

  const wallPull = hookPullTarget(ARENA.inset, 900, ARENA.inset + 40, 900);
  assert.ok(wallPull.x >= ARENA.inset + PLAYER.radius, 'pull destination stays strictly inside playable walls');
});
