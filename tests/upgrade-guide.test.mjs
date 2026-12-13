import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, category, schoolOf, previewBuild, metrics, note } from '../src/upgrade-guide/catalog.ts';
import { initialBuild, applyUpgrade, compileBuild } from '../src/game/upgrades/build.ts';
import { SCHOOLS } from '../src/game/upgrades/definitions.ts';
import { UPGRADE_PRESENTATION, upgradeSummary } from '../src/ui/UpgradePresentation.ts';

test('guide includes every unique upgrade with valid initial and maximum-layer builds',()=>{
  assert.equal(CATALOG.length,58);assert.equal(new Set(CATALOG.map(c=>c.id)).size,58);
  for(const card of CATALOG) {
    let build=initialBuild(0,schoolOf(card));
    assert.deepEqual(previewBuild(card,0),compileBuild(build));
    for(let layer=1;layer<=card.maxStacks;layer++) {
      build=applyUpgrade(build,card.id);
      assert.deepEqual(previewBuild(card,layer),compileBuild(build));
      const rows=metrics(card,layer);
      assert.ok(rows.length>=1&&rows.length<=3,card.id);
      assert.ok(rows.every(row=>row.label&&row.before&&row.after&&!/NaN|undefined|Infinity/.test(row.before+row.after)),card.id);
      assert.ok(rows.some(row=>row.before!==row.after),card.id);
    }
    assert.deepEqual(previewBuild(card,99),compileBuild(build));
  }
});

test('guide presents attack tradeoffs and derived effects from the shared compiler',()=>{
  const card=id=>CATALOG.find(c=>c.id===id);
  assert.equal(category(card('ultimate.ice.mastery')),'ultimate');
  assert.deepEqual(metrics(card('fire.multi'),1),[
    {label:'火球数量',before:'1',after:'3'}, {label:'单枚伤害',before:'20',after:'13'},
  ]);
  assert.equal(metrics(card('ice.echo'),3)[0].after,'4');
  assert.equal(metrics(card('ice.echo'),3)[1].after,'24');
  const health=metrics(card('passive.health'),3);
  assert.equal(health[0].after,'180');assert.equal(health[1].after,'60');
  assert.equal(metrics(card('lightning.conduction'),1)[0].after,'95%');
  assert.equal(metrics(card('skill.ice.power'),2)[0].after,String(previewBuild(card('skill.ice.power'),2).skill.initialDamage));
});

test('all four schools share unified Tidal-style upgrade copy across definitions, cards, and guide',()=>{
  for(const card of CATALOG) {
    assert.ok(UPGRADE_PRESENTATION[card.id]?.symbol,card.id);
    if(card.effect.kind==='passive') continue;
    assert.equal(upgradeSummary(card.id,'race'),card.description,card.id);
    assert.equal(note(card),card.description,card.id);
    assert.ok(card.description.endsWith('。'),card.id);
  }
  for(const school of SCHOOLS) {
    assert.match(upgradeSummary(`${school}.damage`,'race'),/伤害提高 30%。$/);
    assert.equal(UPGRADE_PRESENTATION[`skill.${school}.reach`]?.symbol,'⇢');
    assert.equal(UPGRADE_PRESENTATION[`skill.${school}.tempo`]?.symbol,'◷');
    assert.match(upgradeSummary(`skill.${school}.tempo`,'race'),/^缩短.+冷却时间。$/);
    assert.equal(UPGRADE_PRESENTATION[`ultimate.${school}.reach`]?.symbol,'◎');
  }
});
