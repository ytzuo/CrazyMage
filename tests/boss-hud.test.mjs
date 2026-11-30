import test from 'node:test';
import assert from 'node:assert/strict';
import { BOSS_PORTRAIT_KEYS, BOSS_TITLES, createBossHudSnapshot, selectBossHud } from '../src/game/enemies/bossHud.ts';

test('selectBossHud returns null without live bosses and ignores dead or normal enemies', () => {
  assert.equal(selectBossHud([]), null);
  assert.equal(selectBossHud([
    { id: 1, kind: 'chaser', current: 40, maximum: 40, dead: false },
    { id: 2, kind: 'boss', current: 0, maximum: 900, dead: true },
  ]), null);
});

test('selectBossHud switches title and enraged state at 50% HP for Guardian and Weaver', () => {
  const healthyGuardian = selectBossHud([
    { id: 5, kind: 'boss', current: 600, maximum: 900, dead: false },
  ]);
  assert.ok(healthyGuardian);
  assert.equal(healthyGuardian.name, BOSS_TITLES.boss.normal);
  assert.equal(healthyGuardian.enraged, false);
  assert.equal(healthyGuardian.count, 1);
  assert.ok(Math.abs(healthyGuardian.ratio - 600 / 900) < 1e-9);

  const enragedGuardian = createBossHudSnapshot(5, 'boss', 450, 900, 1);
  assert.equal(enragedGuardian.name, BOSS_TITLES.boss.enraged);
  assert.equal(enragedGuardian.enraged, true);

  const healthyWeaver = createBossHudSnapshot(10, 'weaver', 500, 675, 1);
  assert.equal(healthyWeaver.name, BOSS_TITLES.weaver.normal);
  assert.equal(healthyWeaver.enraged, false);

  const enragedWeaver = createBossHudSnapshot(10, 'weaver', 200, 675, 1);
  assert.equal(enragedWeaver.name, BOSS_TITLES.weaver.enraged);
  assert.equal(enragedWeaver.enraged, true);

  const healthyAstrolabe = createBossHudSnapshot(15, 'astrolabe', 600, 780, 1);
  assert.equal(healthyAstrolabe.name, BOSS_TITLES.astrolabe.normal);
  assert.equal(healthyAstrolabe.enraged, false);

  const enragedAstrolabe = createBossHudSnapshot(15, 'astrolabe', 390, 780, 1);
  assert.equal(enragedAstrolabe.name, BOSS_TITLES.astrolabe.enraged);
  assert.equal(enragedAstrolabe.enraged, true);
});

test('selectBossHud keeps earliest live Boss stable when multiple Bosses coexist and tracks count', () => {
  const hud = selectBossHud([
    { id: 20, kind: 'weaver', current: 300, maximum: 1000, dead: false },
    { id: 15, kind: 'astrolabe', current: 500, maximum: 780, dead: false },
    { id: 8, kind: 'boss', current: 800, maximum: 1200, dead: false },
    { id: 3, kind: 'chaser', current: 40, maximum: 40, dead: false },
  ]);
  assert.ok(hud);
  assert.equal(hud.id, 8);
  assert.equal(hud.kind, 'boss');
  assert.equal(hud.count, 3);
  assert.equal(BOSS_PORTRAIT_KEYS.boss.normal, 'enemy-boss-detail');
  assert.equal(BOSS_PORTRAIT_KEYS.weaver.enraged, 'enemy-weaver-enraged-detail');
  assert.equal(BOSS_PORTRAIT_KEYS.astrolabe.normal, 'enemy-astrolabe-detail');
  assert.equal(BOSS_PORTRAIT_KEYS.astrolabe.enraged, 'enemy-astrolabe-enraged-detail');
});
