import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ELITE_AFFIX_SPECS,
  ELITE_CONFIG,
  MAP_ELITE_AFFIXES,
  SHARED_ELITE_AFFIXES,
  computeAstralBlinkTarget,
  eliteBaseKind,
  eliteCountForWave,
  eliteSpec,
  fissionChildSpec,
  isEliteTrophyWave,
  maxActiveElites,
  rollEliteAffix,
} from '../src/game/enemies/eliteRules.ts';
import { ENEMY_TYPES } from '../src/game/enemies/roster.ts';
import { BuildStore } from '../src/game/upgrades/BuildStore.ts';
import { RunStats } from '../src/game/progression/RunStats.ts';

test('elite wave density delivers high-frequency elites across Race and scales cleanly in Endless', () => {
  let raceTotal = 0;
  for (let w = 1; w <= 20; w++) {
    const c = eliteCountForWave(w, 'race');
    if (w % 5 === 0) assert.equal(c, 0, `Race Boss wave ${w} has no elites`);
    raceTotal += c;
  }
  assert.equal(raceTotal, 24, 'Race mode schedules 24 elites across 11 non-Boss waves');
  assert.equal(eliteCountForWave(21, 'race'), 0);

  // Endless mode adds 1 escort elite on Boss waves 25+ and scales non-Boss elites 3..5
  assert.equal(eliteCountForWave(21, 'endless'), 3);
  assert.equal(eliteCountForWave(25, 'endless'), 1);
  assert.equal(eliteCountForWave(31, 'endless'), 4);
  assert.equal(eliteCountForWave(51, 'endless'), 5);
  assert.equal(maxActiveElites('race'), 3);
  assert.equal(maxActiveElites('endless'), 4);

  // Milestone 4-card trophy waves
  assert.equal(isEliteTrophyWave(8, 'race'), true);
  assert.equal(isEliteTrophyWave(14, 'race'), true);
  assert.equal(isEliteTrophyWave(19, 'race'), true);
  assert.equal(isEliteTrophyWave(7, 'race'), false);
  assert.equal(isEliteTrophyWave(24, 'endless'), true);
  assert.equal(isEliteTrophyWave(25, 'endless'), false);
});

test('map-themed elite affixes heavily favor each map signature pool while respecting exclusions', () => {
  assert.equal(Object.keys(ELITE_AFFIX_SPECS).length, 11);
  assert.equal(SHARED_ELITE_AFFIXES.length, 3);

  for (const mapId of ['sanctum', 'foundry', 'observatory', 'temple']) {
    const mapPool = new Set(MAP_ELITE_AFFIXES[mapId]);
    assert.equal(mapPool.size, 2);

    // Low roll (< 0.65) selects map-exclusive affix
    const mapAffix = rollEliteAffix(mapId, () => 0.1);
    assert.ok(mapPool.has(mapAffix), `${mapId} low roll hits map-exclusive pool`);

    // Exclusion avoids immediate duplicate inside map pool
    const otherMapAffix = rollEliteAffix(mapId, () => 0.1, mapAffix);
    assert.ok(mapPool.has(otherMapAffix) && otherMapAffix !== mapAffix);

    // High roll (>= 0.65) selects shared affix unless mapOnly=true
    const sharedAffix = rollEliteAffix(mapId, () => 0.9);
    assert.ok(SHARED_ELITE_AFFIXES.includes(sharedAffix));

    const forcedMap = rollEliteAffix(mapId, () => 0.95, null, true);
    assert.ok(mapPool.has(forcedMap));
  }
});

test('elite hull selection avoids bomber/priest/boss and scales agile threat stats cleanly', () => {
  for (let w = 1; w <= 20; w++) {
    for (let i = 0; i < 6; i++) {
      const kind = eliteBaseKind(w, i);
      assert.ok(!['bomber', 'priest', 'boss', 'weaver', 'astrolabe'].includes(kind));
    }
  }
  const base = ENEMY_TYPES.brute;
  const elite = eliteSpec(base);
  assert.equal(elite.health, Math.round(base.health * ELITE_CONFIG.healthMult));
  assert.equal(elite.damage, Math.round(base.damage * ELITE_CONFIG.damageMult));
  assert.ok(elite.radius > base.radius);
  assert.ok(elite.knockback < base.knockback);

  const child = fissionChildSpec(elite);
  assert.ok(child.health < elite.health);
  assert.ok(child.radius < elite.radius);
});

test('computeAstralBlinkTarget stays within arena walls and never teleports onto the player', () => {
  let seed = 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const cases = [
    [1200, 900, 1260, 900],
    [160, 160, 220, 200],
    [2240, 1640, 2160, 1580],
    [1200, 900, 1200, 900],
  ];
  for (const [ex, ey, px, py] of cases) {
    const dest = computeAstralBlinkTarget(ex, ey, px, py, rand);
    assert.ok(dest.x >= 136 && dest.x <= 2400 - 136);
    assert.ok(dest.y >= 136 && dest.y <= 1800 - 136);
    assert.ok(Math.hypot(dest.x - px, dest.y - py) >= ELITE_CONFIG.astralMinPlayerDist - 1);
  }
});

test('BuildStore tracks elite-earned rerolls (cap 3), rerolls choices, and deals 4-card elite trophies', () => {
  let step = 0.07;
  const store = new BuildStore(() => {
    step = (step + 0.23) % 1;
    return step;
  });
  store.reset('fire', 'race');
  assert.equal(store.snapshot.rerolls, 0);

  // Every 2 elite kills grants +1 reroll up to cap 3
  assert.equal(store.grantEliteKill(), false);
  assert.equal(store.grantEliteKill(), true);
  assert.equal(store.snapshot.rerolls, 1);

  for (let i = 0; i < 10; i++) store.grantEliteKill();
  assert.equal(store.snapshot.rerolls, ELITE_CONFIG.maxRerolls);

  // Elite trophy wave deals 4 unique cards
  store.completeWave(8, false, true);
  const choice = store.pendingChoice;
  assert.ok(choice !== null);
  assert.equal(choice.kind, 'elite');
  assert.equal(choice.options.length, 4);
  assert.equal(new Set(choice.options).size, 4);

  // Reroll consumes 1 charge and produces a new batchId with fresh cards
  const oldId = choice.id;
  const oldOpts = [...choice.options];
  assert.equal(store.reroll(oldId), true);
  assert.equal(store.snapshot.rerolls, ELITE_CONFIG.maxRerolls - 1);
  const next = store.pendingChoice;
  assert.ok(next !== null);
  assert.notEqual(next.id, oldId);
  assert.equal(next.options.length, 4);
  assert.notDeepEqual([...next.options], oldOpts);

  // Wrong batchId cannot reroll
  assert.equal(store.reroll(oldId), false);
});

test('RunStats tracks eliteKills independently from bossKills and resets cleanly', () => {
  const stats = new RunStats();
  stats.recordKill(false, false);
  stats.recordKill(false, true);
  stats.recordKill(false, true);
  stats.recordKill(true, false);
  assert.equal(stats.snapshot.kills, 4);
  assert.equal(stats.snapshot.eliteKills, 2);
  assert.equal(stats.snapshot.bossKills, 1);
  stats.reset();
  assert.equal(stats.snapshot.eliteKills, 0);
});
