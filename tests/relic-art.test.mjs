import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { RELICS, PACTS } from '../src/game/trial/rules.ts';
import { isRelic, relicUrl, summaryCollections } from '../src/ui/RelicArt.ts';
import { trialPanel, ownedPowers } from '../src/ui/TrialPanel.ts';
import { applyUpgrade, compileBuild, initialBuild } from '../src/game/upgrades/build.ts';
import { RunStats, summarizeRun } from '../src/game/progression/RunStats.ts';

test('each relic has unique transparent PNG artwork shared by selection and inventory', () => {
  const hashes = new Set();
  for (const id of Object.keys(RELICS)) {
    const src = relicUrl(id);
    const png = readFileSync(new URL(src));
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
    assert.equal(png.readUInt32BE(16), 192);
    assert.equal(png.readUInt32BE(20), 192);
    assert.equal(png[25], 6, 'RGBA');
    hashes.add(createHash('sha256').update(png).digest('hex'));
    const selection = trialPanel({ id:'test', kind:'relic', wave:0, options:[id] });
    for (const html of [selection, ownedPowers([id])]) {
      assert.ok(html.includes(`src="${src}"`));
      assert.ok(html.includes(RELICS[id].name));
    }
  }
  assert.equal(hashes.size, Object.keys(RELICS).length);
  assert.ok(Object.keys(PACTS).every(id => !isRelic(id)));
  assert.match(ownedPowers(['glass','moon']), /1 件[\s\S]*契约 · 1 份[\s\S]*生命和护盾上限减半/);
  assert.match(ownedPowers(), /尚未获得遗物/);
});

test('report and export separate relics and pacts from upgrade stacks', () => {
  for (const mode of ['trial','race','endless']) {
    const build = applyUpgrade(applyUpgrade({...initialBuild(1, 'fire', mode),
      powers:mode === 'trial' ? ['storm','glass','moon'] : []}, 'fire.damage'), 'fire.damage');
    const report = summarizeRun({mode, build, effective:compileBuild(build), stats:new RunStats().snapshot,
      elapsedTime:1000, clearedWaves:3, reachedWave:4, won:false, gender:'male', isNewRecord:false});
    const sections = summaryCollections(report);
    assert.equal(report.totalUpgradeStacks, 2);
    assert.equal(sections.length, mode === 'trial' ? 2 : 1);
    assert.equal(sections.at(-1).title, '强化卡');
    assert.deepEqual(sections.at(-1).items.map(item => item.id), ['fire.damage']);
    if (mode === 'trial') {
      assert.equal(sections[0].title, '遗物');
      assert.equal(sections[0].count, '2 件 · 契约 1 份');
      assert.deepEqual(sections[0].items.map(item => item.id), ['storm','moon','glass']);
    }
  }
});
