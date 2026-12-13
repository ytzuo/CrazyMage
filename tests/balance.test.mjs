import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOSS_FREEZE_COOLDOWN_MS,
  bossFreezeCooldownMs,
  bossRestMs,
  enragedWarningMs,
  predictTargetPoint,
  waveDifficulty,
} from '../src/game/enemies/difficulty.ts';
import { enemySpec } from '../src/game/enemies/roster.ts';
import { compileTrial, trialCooldownRate } from '../src/game/trial/rules.ts';
import { PLAYER } from '../src/game/config.ts';
import { ELITE_CONFIG } from '../src/game/enemies/eliteRules.ts';

test('trial scales through three acts without raising spawn counts or changing other curves', () => {
  for (const [wave,hp,hit] of [[1,1,1],[5,1.7,1.38],[10,3.1,1.95],[15,4.8,2.55]]) {
    const stats = waveDifficulty(wave,'trial');
    assert.ok(Math.abs(stats.health-hp)<1e-8 && Math.abs(stats.damage-hit)<1e-8);
    assert.equal(stats.count, waveDifficulty(wave,'race').count);
  }
  assert.equal(waveDifficulty(15,'trial').speed,1.4);
  assert.equal(enemySpec('chaser',15,'race').health,134);
  assert.equal(enemySpec('chaser',15,'endless').health,168);
});

test('all four bosses hit harder after wave five and recover faster without losing warning time', () => {
  for (const kind of ['boss','weaver','astrolabe','foundry']) {
    const base = enemySpec(kind,1);
    for (const [wave,rest,half] of [[5,3000,2500],[10,2550,2050],[15,2400,1900],[20,2400,1900]]) {
      const spec = enemySpec(kind,wave,'race');
      assert.equal(spec.windup,base.windup);
      assert.equal(spec.damage,Math.round(base.damage*waveDifficulty(wave).damage*(wave>=10?1.15:1)));
      for (const [current,expected] of [[51,rest],[50,half],[1,half]]) {
        assert.equal(bossRestMs({wave,spec,health:{current,maximum:100}}),expected);
        assert.equal(bossFreezeCooldownMs({wave,spec,health:{current,maximum:100}}),Math.min(expected,BOSS_FREEZE_COOLDOWN_MS));
      }
    }
    assert.ok(enemySpec(kind,15,'trial').damage < PLAYER.health);
  }
});

test('elite rewards and relics retain their triggers at reduced values', () => {
  assert.deepEqual([PLAYER.waveHealing, ELITE_CONFIG.killHeal, ELITE_CONFIG.killSkillCooldownCut, ELITE_CONFIG.killExtraUltimateKills],[12,3,.2,1]);
  const t = compileTrial(['frenzy','storm','anchor','spark','dynamo','chalice','moon']);
  assert.deepEqual([t.cooldownRate,t.moveRate,t.stationary,t.killCut,t.basicCut,t.killHeal],[1.45,1.2,1.3,.04,.05,2]);
  assert.ok(t.noWaveHeal && t.ultimateCut === .6);
});

test('frenzy, storm and altar add their bonuses once', () => {
  const trial = compileTrial(['frenzy','storm']);
  assert.equal(trialCooldownRate(trial,false,1),1.45);
  assert.equal(trialCooldownRate(trial,true,1),1.65);
  assert.equal(trialCooldownRate(trial,true,1.35),2);
});

test('final trial hit values leave room for a mistake at base health', () => {
  const hits = ['boss','weaver','astrolabe','foundry'].map(k => enemySpec(k,15,'trial').damage);
  assert.deepEqual(hits,[100,88,94,82]);
});

test('enraged telegraph scaling and velocity-led target prediction stay bounded', () => {
  assert.equal(enragedWarningMs(800, false), 800);
  assert.equal(enragedWarningMs(800, true), 704);

  const still = predictTargetPoint(1000, 900, 0, 0, 400, 150);
  assert.deepEqual(still, { x: 1000, y: 900 });

  const walking = predictTargetPoint(1000, 900, 300, 0, 400, 150);
  assert.deepEqual(walking, { x: 1120, y: 900 });

  const sprinting = predictTargetPoint(1000, 900, 900, 0, 400, 150);
  assert.deepEqual(sprinting, { x: 1150, y: 900 });
});
