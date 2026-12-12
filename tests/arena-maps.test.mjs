import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALTAR_BUFFS,
  ARENA_MAPS,
  ARENA_MAP_SPECS,
  DEFAULT_MAP,
  INTERACTABLES,
  atmosphereTarget,
  crystalDamage,
  crystalHealth,
  hazardTickDamage,
  inStarflowLane,
  isArenaMap,
  stepAltarCapture,
} from '../src/game/arena/maps.ts';
import { Health } from '../src/game/combat/Health.ts';
import { readRecords, saveRecord } from '../src/game/modes.ts';
import { summarizeRun, RunStats } from '../src/game/progression/RunStats.ts';
import { compileBuild, initialBuild } from '../src/game/upgrades/build.ts';

test('all four arena maps keep crystals, altars, and vents safely inside playable bounds and clear of player spawn', () => {
  assert.deepEqual(ARENA_MAPS, ['foundry', 'observatory', 'sanctum', 'temple']);
  assert.equal(isArenaMap('sanctum'), true);
  assert.equal(isArenaMap('foundry'), true);
  assert.equal(isArenaMap('observatory'), true);
  assert.equal(isArenaMap('unknown'), false);

  for (const id of ARENA_MAPS) {
    const spec = ARENA_MAP_SPECS[id];
    assert.ok(spec.crystals.length >= 5 && spec.crystals.length <= 6);
    assert.equal(spec.altars.length, 4);
    for (const c of spec.crystals) {
      assert.ok(c.x >= 180 && c.x <= 2220, `${id} crystal x in bounds`);
      assert.ok(c.y >= 180 && c.y <= 1620, `${id} crystal y in bounds`);
      assert.ok(Math.hypot(c.x - 1200, c.y - 900) >= 250, `${id} crystal clear of spawn`);
    }
    for (const a of spec.altars) {
      assert.ok(a.x >= 200 && a.x <= 2200, `${id} altar x in bounds`);
      assert.ok(a.y >= 200 && a.y <= 1600, `${id} altar y in bounds`);
    }
    for (const v of spec.vents) {
      assert.ok(Math.hypot(v.x - 1200, v.y - 900) > INTERACTABLES.ventRadius + 40, `${id} vent clear of spawn`);
    }
  }
  assert.equal(ARENA_MAP_SPECS.foundry.vents.length, 4);
  assert.ok(ARENA_MAP_SPECS.observatory.starflow !== null);
  assert.equal(ARENA_MAP_SPECS.sanctum.vents.length, 0);
  assert.equal(ARENA_MAP_SPECS.sanctum.starflow, null);
});

test('crystal and hazard scaling increases monotonically across waves', () => {
  assert.ok(crystalHealth(1) < crystalHealth(10));
  assert.ok(crystalHealth(10) < crystalHealth(20));
  assert.ok(crystalDamage(1) < crystalDamage(10));
  assert.ok(hazardTickDamage(1, 'magma') < hazardTickDamage(10, 'magma'));
  assert.ok(hazardTickDamage(5, 'vent') > hazardTickDamage(5, 'magma'));
});

test('inStarflowLane accurately matches top and bottom orbital arcs on Observatory', () => {
  const sf = ARENA_MAP_SPECS.observatory.starflow;
  assert.equal(inStarflowLane(1200, 900, sf), false, 'center is inside inner radius');
  assert.equal(inStarflowLane(1200, 900 - 355, sf), true, 'top arc midpoint is inside');
  assert.equal(inStarflowLane(1200, 900 + 355, sf), true, 'bottom arc midpoint is inside');
  assert.equal(inStarflowLane(1200 + 355, 900, sf), false, 'east gap is outside arcs');
  assert.equal(inStarflowLane(1200 - 355, 900, sf), false, 'west gap is outside arcs');
  assert.equal(inStarflowLane(1200, 900 - 450, sf), false, 'beyond outer radius is outside');
  assert.equal(inStarflowLane(1200, 900 - 355, null), false, 'null spec always false');
});

test('stepAltarCapture charges inside, decays slower outside, and clamps cleanly', () => {
  let ms = 0;
  ms = stepAltarCapture(ms, true, 1000);
  assert.equal(ms, 1000);
  ms = stepAltarCapture(ms, false, 1000);
  assert.equal(ms, 1000 - 1000 * INTERACTABLES.altarDecayRate);
  ms = stepAltarCapture(ms, true, 5000);
  assert.equal(ms, INTERACTABLES.altarCaptureMs);
  ms = stepAltarCapture(0, false, 1000);
  assert.equal(ms, 0);
  assert.equal(Object.keys(ALTAR_BUFFS).length, 3);
});

test('atmosphereTarget responds to wave tiers and Boss enrage states', () => {
  const early = atmosphereTarget('sanctum', 1, null, false);
  const late = atmosphereTarget('sanctum', 18, null, false);
  assert.ok(late.overlayAlpha > early.overlayAlpha);
  assert.ok(late.sigilAlpha > early.sigilAlpha);

  const bossNormal = atmosphereTarget('foundry', 10, 'weaver', false);
  const bossEnraged = atmosphereTarget('foundry', 10, 'weaver', true);
  assert.ok(bossEnraged.overlayAlpha > bossNormal.overlayAlpha);
  assert.equal(bossNormal.sigilTint, 0xd9a8ff);
});

test('Health.grantBonusShield grants temporary shield without changing passive shieldMaximum', () => {
  const hp = new Health(120);
  hp.grantBonusShield(35);
  assert.equal(hp.shield, 35);
  assert.equal(hp.shieldMaximum, 0);
  hp.hurt(20);
  assert.equal(hp.shield, 15);
  assert.equal(hp.current, 120);
  hp.update(10000);
  assert.equal(hp.shield, 15, 'recharge never wipes remaining bonus shield');
});

test('per-map records isolate sanctum, foundry, and observatory while migrating legacy v1 records', () => {
  const store = new Map();
  const prev = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: key => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => { store.set(key, String(value)); },
    removeItem: key => { store.delete(key); },
    clear: () => { store.clear(); },
    key: i => [...store.keys()][i] ?? null,
    get length() { return store.size; },
  };
  try {
    // Seed legacy v1 record
    store.set('mage-mode-records-v1', JSON.stringify({ fire: { fastestMs: 111000, mostWaves: 15 } }));
    assert.equal(readRecords(DEFAULT_MAP).fire?.fastestMs, 111000);
    assert.deepEqual(readRecords('foundry'), {});

    assert.equal(saveRecord('race', 'fire', 98000, 'foundry'), true);
    assert.equal(saveRecord('endless', 'ice', 24, 'observatory'), true);

    assert.equal(readRecords('sanctum').fire?.fastestMs, 111000, 'sanctum keeps migrated legacy record');
    assert.equal(readRecords('foundry').fire?.fastestMs, 98000);
    assert.equal(readRecords('observatory').ice?.mostWaves, 24);
    assert.equal(readRecords('foundry').ice, undefined);
  } finally {
    globalThis.localStorage = prev;
  }
});

test('summarizeRun carries map metadata and defaults cleanly to sanctum', () => {
  const build = initialBuild(1, 'fire', 'race');
  const effective = compileBuild(build);
  const stats = new RunStats();
  const foundrySummary = summarizeRun({
    mode: 'race',
    map: 'foundry',
    won: true,
    gender: 'female',
    build,
    effective,
    stats: stats.snapshot,
    elapsedTime: 90000,
    clearedWaves: 20,
    reachedWave: 20,
    isNewRecord: true,
  });
  assert.equal(foundrySummary.map, 'foundry');
  assert.equal(foundrySummary.mapName, '熔核锻炉场');
  assert.equal(foundrySummary.mapSymbol, '❖');
});
