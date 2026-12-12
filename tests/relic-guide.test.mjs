import test from 'node:test';
import assert from 'node:assert/strict';
import { RELICS } from '../src/game/trial/rules.ts';
import { relicUrl } from '../src/ui/RelicArt.ts';
import { catalog, FILTERS, matches, relicCard } from '../src/relic-guide/catalog.ts';

test('guide shows every trial relic once with its in-game art and effect', () => {
  assert.deepEqual(catalog.map(entry => entry.id), Object.keys(RELICS));
  for (const entry of catalog) {
    const card = relicCard(entry);
    const { name, effect } = RELICS[entry.id];
    assert.ok(card.includes(name) && card.includes(effect));
    assert.ok(card.includes(`src="${relicUrl(entry.id)}"`));
    assert.ok(FILTERS.slice(1).includes(entry.category));
  }
});

test('relic filters combine with name, effect and case-insensitive skill search', () => {
  const find = (filter, query) => catalog.filter(entry => matches(entry, filter, query)).map(entry => entry.id);
  assert.deepEqual(find('全部', ' 沙漏 '), ['hourglass']);
  assert.deepEqual(find('全部', '护盾'), ['shell', 'thorn']);
  assert.deepEqual(find('充能', '护盾'), ['thorn']);
  assert.deepEqual(find('生存', 'q'), ['tide']);
  assert.deepEqual(find('冷却', '12%'), ['dynamo']);
  assert.deepEqual(find('伤害', '护盾'), []);
  assert.deepEqual(find('全部', ''), Object.keys(RELICS));
});
