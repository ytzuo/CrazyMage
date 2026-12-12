import test from 'node:test';
import assert from 'node:assert/strict';
import { BuildStore } from '../src/game/upgrades/BuildStore.ts';
import { initialBuild, compileBuild, applyUpgrade } from '../src/game/upgrades/build.ts';
import { bossKinds } from '../src/game/enemies/roster.ts';
import { waveLimit, saveRecord, readRecords } from '../src/game/modes.ts';
import { RunStats, summarizeRun } from '../src/game/progression/RunStats.ts';
import { trialPanel, ownedPowers } from '../src/ui/TrialPanel.ts';
import { bossDrawWave, pathAt, trialEncounter, trialEnemy, compileTrial, TrialProgress, TRIAL_WAVES } from '../src/game/trial/rules.ts';

function take(store, kind, id = store.pendingChoice.options[0]) {
  const batch = store.pendingChoice;
  assert.equal(batch.kind, kind);
  const preview = store.preview(id);
  assert.equal(store.pendingChoice, batch);
  assert.ok(store.choose(batch.id, id, 0));
  assert.deepEqual(store.effectiveBuild, preview);
  assert.equal(store.choose(batch.id, id, 0), false);
}

test('three acts have six decisions, isolated rewards, distinct relics and optional costs', () => {
  const store = new BuildStore(() => 0);
  for (const school of ['fire', 'ice', 'lightning']) {
    store.reset(school, 'trial');
    const opening = store.pendingChoice;
    assert.equal(new Set(opening.options).size, 3);
    assert.match(trialPanel(opening), /选择初始遗物/);
    store.grantEliteKill(); store.grantEliteKill();
    assert.equal(store.reroll(opening.id), false);
    assert.equal(store.choose(opening.id, 'glass', 0), false);
    take(store, 'relic');
    assert.equal(store.snapshot.build.spellLevel, 1);
    for (let wave = 1; wave < TRIAL_WAVES; wave++) {
      store.completeWave(wave, wave % 5 === 0);
      store.completeWave(wave, wave % 5 === 0);
      take(store, 'normal');
      switch (wave % 5) {
        case 1: case 3: {
          const path = wave % 5 === 1 ? 'hunt' : 'vault';
          assert.match(trialPanel(store.pendingChoice), /选择下一处试炼/);
          take(store, 'route', path);
          assert.equal(pathAt(store.snapshot.build.route, wave + 1), path);
          assert.equal(pathAt(store.snapshot.build.route, wave + 2), undefined);
          break;
        }
        case 0: {
          const q = store.pendingChoice;
          assert.equal(q.options.length, 2);
          if (wave === 5) {
            assert.ok(store.reroll(q.id));
            assert.ok(store.pendingChoice.options.some(id => !q.options.includes(id)));
          }
          take(store, 'ultimate');
          take(store, 'relic');
          break;
        }
        case 2: take(store, 'relic'); break;
        case 4: {
          const html = trialPanel(store.pendingChoice);
          assert.match(html, /代价 ·/);
          assert.match(html, /拒绝契约/);
          take(store, 'pact', wave === 4 ? 'decline' : store.pendingChoice.options[0]);
          break;
        }
      }
      assert.equal(store.pendingChoice, null);
    }
    const { build, effective, history } = store.snapshot;
    assert.equal(history.filter(h => h.id === 'hunt' || h.id === 'vault').length, 6);
    assert.equal(new Set(effective.trial.owned).size, 8);
    assert.equal(effective.trial.owned.length, 8);
    assert.match(ownedPowers(effective.trial.owned), /琉璃之躯/);
    const report = summarizeRun({ mode:'trial', won:true, build, effective, gender:'male',
      stats:new RunStats().snapshot, elapsedTime:1000, clearedWaves:15, reachedWave:15, isNewRecord:true, record:{trialWaves:15} });
    assert.equal(report.waveLabel, '15 / 15 波');
    assert.equal(report.headline, '失控试炼通关');
    assert.equal(report.upgrades.filter(item => item.category === 'trial').length, 8);
    assert.ok(!report.upgrades.some(item => item.id === 'decline'));
    store.reset(school, 'race');
    assert.equal(store.effectiveBuild.trial, undefined);
    assert.equal(store.pendingChoice, null);
    assert.equal(store.snapshot.build.route, undefined);
    assert.equal(store.choose(opening.id, opening.options[0], 0), false);
  }
});

test('all six paths change the advertised encounter or reward and affect only their wave', () => {
  assert.deepEqual(trialEncounter('hunt', 20, 2), {count:20,elites:4});
  assert.deepEqual(trialEncounter('vault', 20, 2), {count:25,elites:3});
  assert.deepEqual(trialEncounter('spring', 20, 2), {count:14,elites:2});
  assert.deepEqual(trialEncounter('swarm', 20, 2), {count:30,elites:2});
  assert.equal(trialEnemy('forge', 4), 'brute');
  assert.equal(trialEnemy('ambush', 3), 'swift');
  assert.equal(trialEnemy(undefined, 3), undefined);
  for (const [i, path] of ['spring','swarm','ambush','forge'].entries()) {
    const store = new BuildStore(() => (i + 0.1) / 4);
    store.reset('ice', 'trial');
    take(store, 'relic');
    store.completeWave(1);
    take(store, 'normal');
    take(store, 'route', path);
    store.completeWave(2);
    assert.equal(store.rerollCount, path === 'forge' ? 2 : 0);
    if (path === 'forge') assert.equal(store.pendingChoice.options.length, 4);
    take(store, path === 'forge' ? 'elite' : 'normal');
    if (path === 'swarm') take(store, 'normal');
    if (path === 'ambush') take(store, 'ultimate');
    assert.equal(store.pendingChoice, null);
    store.completeWave(3);
    take(store, 'normal');
    assert.equal(store.pendingChoice.kind, 'route');
  }
});

test('trial powers compile across schools, compose in either order and survive normal upgrades', () => {
  for (const school of ['fire', 'ice', 'lightning']) {
    const base = initialBuild(1, school, 'trial');
    const start = compileBuild(base);
    const powers = ['shell','stone','glass'];
    const build = applyUpgrade(applyUpgrade({...base, powers}, 'passive.health'), 'passive.shield');
    const a = compileBuild(build);
    const b = compileBuild({...build, powers:[...powers].reverse()});
    const key = school === 'fire' ? 'fireball' : school;
    assert.deepEqual(a[key], b[key]);
    assert.equal(a.player.maximum, 70);
    assert.equal(a.player.shield, 50);
    assert.equal(a.player.speed, start.player.speed * 0.75);
    assert.equal(a.skill.damage, start.skill.damage * 1.65);
    assert.equal(a.skill.initialDamage, start.skill.initialDamage * 1.65);
    assert.equal(a.ultimate.damage, start.ultimate.damage * 1.65);
    assert.ok(Math.abs(a[key].damage - start[key].damage * 1.65) < 1e-8);
    const c = compileBuild({...base,powers:['ritual','eclipse']});
    assert.equal(c.skill.damage, start.skill.damage * 1.8);
    assert.ok(Math.abs(c.skill.cooldown - start.skill.cooldown * 1.4) < 1e-8);
    assert.equal(c.ultimate.damage, start.ultimate.damage * 2);
    assert.equal(c[key].damage, start[key].damage * .5);
    const d = compileBuild({...base,powers:['focus','frenzy']});
    assert.equal(d.trial.healing, .5);
    assert.equal(d.trial.noWaveHeal, true);
    assert.equal(d.trial.cooldownRate, 1.45);
    assert.equal(d.skill.damage, start.skill.damage * .5);
    assert.equal(d.ultimate.damage, start.ultimate.damage * .5);
    assert.equal(d[key].damage, start[key].damage * 1.6);
  }
});

test('third pact waits for a valid replacement or refusal without mutating the build', () => {
  for (const remove of ['glass','ritual','decline']) {
    const store = new BuildStore(() => 0);
    store.reset('fire','trial');
    take(store,'relic');
    for (const wave of [3,8,13]) {
      store.completeWave(wave);
      take(store,'normal');
      take(store,'route','vault');
      store.completeWave(wave+1);
      take(store,'normal');
      if (wave < 13) take(store,'pact');
    }
    const before = store.snapshot;
    take(store,'pact','frenzy');
    assert.equal(store.snapshot.build,before.build);
    assert.equal(store.snapshot.history,before.history);
    assert.deepEqual(store.pendingChoice.options,['glass','ritual','decline']);
    assert.match(trialPanel(store.pendingChoice),/狂热脉搏.*替换/);
    take(store,'pact',remove);
    assert.equal(store.pendingChoice,null);
    assert.deepEqual(store.effectiveBuild.trial.owned, before.build.powers.map(id => id === remove ? 'frenzy' : id));
    assert.equal(store.snapshot.history.at(-1).id, remove === 'decline' ? remove : 'frenzy');
    assert.equal(store.effectiveBuild.player.maximum,remove === 'glass' ? 120 : 60);
  }
});

test('trial finale draws two different bosses without changing the other modes', () => {
  assert.equal(waveLimit('trial'), 15);
  assert.equal(waveLimit('race'), 20);
  assert.equal(waveLimit('endless'), Infinity);
  for (const mode of ['trial','race','endless']) {
    for (const wave of [5,10,15]) {
      const bosses = bossKinds(bossDrawWave(mode,wave), () => 0.8);
      assert.equal(new Set(bosses).size, mode === 'trial' && wave === 15 ? 2 : 1);
    }
  }
});

test('trial progress is isolated by map, school and mode', () => {
  const previous = globalThis.localStorage;
  const data = new Map();
  globalThis.localStorage = {getItem:key=>data.get(key) ?? null, setItem:(key,value)=>data.set(key,value)};
  try {
    assert.ok(saveRecord('trial', 'fire', 14));
    assert.ok(saveRecord('endless', 'fire', 56));
    assert.ok(saveRecord('race', 'fire', 123000));
    assert.equal(saveRecord('trial', 'fire', 16), false);
    assert.equal(saveRecord('trial', 'fire', 9), false);
    assert.ok(saveRecord('trial', 'fire', 15));
    assert.deepEqual(readRecords().fire, {fastestMs:123000, mostWaves:56, trialWaves:15});
    assert.equal(readRecords().ice, undefined);
    assert.equal(readRecords('foundry').fire, undefined);
  } finally { globalThis.localStorage = previous; }
});

test('trial counters only advance with owned relics and active combat time', () => {
  const progress = new TrialProgress();
  const base = compileTrial([]);
  const buffs = compileTrial(['chalice','anchor','fever']);
  const hp = {current:35,maximum:100};
  assert.equal(progress.damageScale(base,900,false,hp),1);
  assert.equal(progress.damageScale(buffs,799,false,hp),1);
  assert.equal(progress.damageScale(buffs,1,false,hp),1.3);
  hp.current--;
  assert.equal(progress.damageScale(buffs,1,false,hp),1.3 * 1.6);
  assert.equal(progress.damageScale(buffs,1,true,hp),1.6);
  assert.equal(progress.damageScale(buffs,50,false,hp),1.6);
  const frenzy = compileTrial(['chalice','frenzy']);
  assert.deepEqual([base,buffs,buffs,buffs,buffs,buffs,frenzy].map(t => progress.onKill(t)),[0,0,0,2,0,0,1]);
});
