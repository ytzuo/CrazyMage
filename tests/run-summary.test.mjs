import test from 'node:test';
import assert from 'node:assert/strict';
import { RunStats, buildArchetype, summarizeRun } from '../src/game/progression/RunStats.ts';
import { applyUpgrade, compileBuild, initialBuild } from '../src/game/upgrades/build.ts';

test('RunStats accumulates damage channels, kills, casts, taken damage and resets cleanly', () => {
  const stats = new RunStats();
  stats.recordDamage(40.5, 'basic');
  stats.recordDamage(18.2, 'derived');
  stats.recordDamage(70, 'skill');
  stats.recordDamage(120, 'ultimate');
  stats.recordDamage(-10, 'basic');
  stats.recordDamage(Number.NaN, 'skill');
  stats.recordKill(false);
  stats.recordKill(true);
  stats.recordTaken(15, 20);
  stats.recordTaken(-5, 0);
  stats.recordCast('basic');
  stats.recordCast('basic');
  stats.recordCast('skill');
  stats.recordCast('ultimate');

  const snap = stats.snapshot;
  assert.equal(stats.snapshot, snap, 'cached snapshot should be reused until mutated');
  assert.ok(Math.abs(snap.totalDamage - 248.7) < 1e-9);
  assert.deepEqual(snap.damage, { basic: 40.5, derived: 18.2, skill: 70, ultimate: 120 });
  assert.equal(snap.kills, 2);
  assert.equal(snap.bossKills, 1);
  assert.equal(snap.damageTaken, 15);
  assert.equal(snap.shieldAbsorbed, 20);
  assert.equal(snap.basicCasts, 2);
  assert.equal(snap.skillCasts, 1);
  assert.equal(snap.ultimateCasts, 1);

  stats.reset();
  const cleared = stats.snapshot;
  assert.equal(cleared.totalDamage, 0);
  assert.equal(cleared.kills, 0);
  assert.equal(cleared.bossKills, 0);
  assert.equal(cleared.damageTaken, 0);
  assert.equal(cleared.shieldAbsorbed, 0);
  assert.equal(cleared.basicCasts, 0);
  assert.equal(cleared.skillCasts, 0);
  assert.equal(cleared.ultimateCasts, 0);
});

test('buildArchetype derives distinct school titles and tags from acquired upgrades', () => {
  const freshFire = initialBuild(1, 'fire', 'race');
  assert.equal(buildArchetype(freshFire, 'defeat').title, '火焰学徒');

  let barrage = initialBuild(2, 'fire', 'race');
  barrage = applyUpgrade(barrage, 'fire.multi');
  barrage = applyUpgrade(barrage, 'fire.explosion');
  const fireArchetype = buildArchetype(barrage, 'victory');
  assert.equal(fireArchetype.title, '炽焰弹幕');
  assert.ok(fireArchetype.tags.includes('20波通关'));
  assert.ok(fireArchetype.tags.includes('多重火球'));

  let iceArray = initialBuild(3, 'ice', 'endless');
  iceArray = applyUpgrade(iceArray, 'ice.echo');
  iceArray = applyUpgrade(iceArray, 'ice.ground');
  const iceArchetype = buildArchetype(iceArray, 'defeat');
  assert.equal(iceArchetype.title, '冰棘阵列');
  assert.ok(iceArchetype.tags.includes('无尽深潜'));

  let storm = initialBuild(4, 'lightning', 'race');
  storm = applyUpgrade(storm, 'lightning.fork');
  storm = applyUpgrade(storm, 'lightning.chain');
  assert.equal(buildArchetype(storm, 'defeat').title, '织雷风暴');

  let charge = initialBuild(5, 'lightning', 'race');
  charge = applyUpgrade(charge, 'lightning.charge');
  assert.equal(buildArchetype(charge, 'defeat').title, '蓄雷裁决');
});

test('summarizeRun compiles consistent damage breakdown, DPS, upgrades and compiled build metrics', () => {
  let build = initialBuild(7, 'ice', 'race');
  build = applyUpgrade(build, 'ice.radius');
  build = applyUpgrade(build, 'ice.shards');
  build = applyUpgrade(build, 'skill.ice.power');
  build = applyUpgrade(build, 'ultimate.ice.mastery');
  build = applyUpgrade(build, 'passive.shield');
  const effective = compileBuild(build);

  const stats = new RunStats();
  stats.recordDamage(500, 'basic');
  stats.recordDamage(250, 'derived');
  stats.recordDamage(150, 'skill');
  stats.recordDamage(100, 'ultimate');
  stats.recordKill(false);
  stats.recordKill(true);
  stats.recordTaken(40, 20);
  stats.recordCast('basic');
  stats.recordCast('skill');
  stats.recordCast('ultimate');

  const summary = summarizeRun({
    mode: 'race',
    won: true,
    gender: 'female',
    build,
    effective,
    stats: stats.snapshot,
    elapsedTime: 100000,
    clearedWaves: 20,
    reachedWave: 20,
    record: { fastestMs: 100000 },
    isNewRecord: true,
  });

  assert.equal(summary.outcome, 'victory');
  assert.equal(summary.headline, '20 波挑战完成');
  assert.equal(summary.archetype.title, '碎晶风暴');
  assert.equal(summary.genderLabel, '女法师');
  assert.equal(summary.isNewRecord, true);
  assert.equal(summary.totalDamage, 1000);
  assert.equal(summary.dps, 10);
  assert.equal(summary.kills, 2);
  assert.equal(summary.bossKills, 1);
  assert.equal(summary.damageTaken, 40);
  assert.equal(summary.shieldAbsorbed, 20);
  assert.deepEqual(
    summary.damageBreakdown.map(item => [item.channel, item.amount, item.share]),
    [
      ['basic', 500, 50],
      ['derived', 250, 25],
      ['skill', 150, 15],
      ['ultimate', 100, 10],
    ],
  );
  assert.equal(summary.totalUpgradeStacks, 5);
  assert.deepEqual(
    summary.upgrades.map(u => u.category),
    ['spell', 'spell', 'skill', 'ultimate', 'passive'],
  );
  assert.ok(summary.attackSummary.includes('冰矛'));
  assert.ok(summary.playerMetrics.some(m => m.label === '护盾上限' && m.value === '20'));
});

test('summarizeRun handles zero-damage zero-time defeat gracefully without NaN', () => {
  const build = initialBuild(8, 'fire', 'endless');
  const effective = compileBuild(build);
  const stats = new RunStats();

  const summary = summarizeRun({
    mode: 'endless',
    won: false,
    gender: 'male',
    build,
    effective,
    stats: stats.snapshot,
    elapsedTime: 0,
    clearedWaves: 0,
    reachedWave: 1,
    record: undefined,
    isNewRecord: false,
  });

  assert.equal(summary.outcome, 'defeat');
  assert.equal(summary.headline, '你倒下了');
  assert.equal(summary.dps, 0);
  assert.equal(summary.totalDamage, 0);
  assert.ok(summary.damageBreakdown.every(item => item.amount === 0 && item.share === 0));
  assert.equal(summary.upgrades.length, 0);
  assert.equal(summary.waveLabel, '完成 0 波（止步第 1 波）');
});
