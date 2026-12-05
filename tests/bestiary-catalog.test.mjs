import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, demoModes, formHullKind, hasSpecialMechanic } from '../src/bestiary/catalog.ts';
import { ELITE_AFFIX_SPECS, eliteSpec } from '../src/game/enemies/eliteRules.ts';
import { enemySpec } from '../src/game/enemies/roster.ts';

test('bestiary catalog covers every regular enemy, every Boss, and all 9 map/shared elite affixes', () => {
  const normalEntries = CATALOG.filter(e => e.group === 'normal');
  const eliteEntries = CATALOG.filter(e => e.group === 'elite');
  const bossEntries = CATALOG.filter(e => e.group === 'boss');

  assert.equal(normalEntries.length, 10);
  assert.equal(eliteEntries.length, 4);
  assert.equal(bossEntries.length, 3);

  const coveredAffixes = new Set();
  for (const entry of eliteEntries) {
    for (const form of entry.forms) {
      assert.ok(form.elite, `${form.name} should declare an elite affix`);
      coveredAffixes.add(form.elite);
      assert.deepEqual(demoModes(entry, form), ['movement', 'mechanic']);
      assert.equal(hasSpecialMechanic(entry, form), true);
      assert.ok(form.action && form.action.length > 0, `${form.name} should expose an interactive mechanic button`);
      assert.ok(form.attack.length > 0 && form.mechanics.length > 0);
      const hull = formHullKind(entry, form);
      const spec = eliteSpec(enemySpec(hull, entry.firstWave, 'race'));
      assert.ok(spec.health > enemySpec(hull, entry.firstWave, 'race').health);
    }
  }

  const expectedAffixes = Object.keys(ELITE_AFFIX_SPECS);
  assert.equal(coveredAffixes.size, expectedAffixes.length, 'all 9 elite affixes must appear in bestiary');
  for (const affix of expectedAffixes) {
    assert.ok(coveredAffixes.has(affix), `missing elite affix ${affix} in bestiary`);
  }
});

test('every bestiary entry and form has a unique display name and valid demo modes', () => {
  const names = new Set();
  for (const entry of CATALOG) {
    for (const form of entry.forms) {
      const key = `${entry.name}:${form.name}`;
      assert.ok(!names.has(key), `duplicate bestiary portrait key ${key}`);
      names.add(key);
      const modes = demoModes(entry, form);
      assert.ok(modes.includes('movement') && modes.length >= 2);
    }
  }
  assert.equal(names.size, 35, '20 normal/variant + 9 elite + 6 boss forms = 35 total forms');
});
