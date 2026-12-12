import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { WaterSpell, deposit } from '../src/game/spells/WaterSpell.ts';
import { TempleWater, WhalePass } from '../src/game/arena/Temple.ts';
import { initialBuild, compileBuild, applyUpgrade } from '../src/game/upgrades/build.ts';
import { BuildStore } from '../src/game/upgrades/BuildStore.ts';

globalThis.importScripts = () => {};
globalThis.window = {};
globalThis.document = { documentElement: {} };
const Graphics = createRequire(import.meta.url)('phaser/src/gameobjects/graphics/Graphics');
delete globalThis.window;
delete globalThis.document;
delete globalThis.importScripts;

const graphics = () => Object.assign(Object.create(Graphics.prototype), {
  commandBuffer: [],
  setDepth() { return this; },
  destroy() { this.clear(); },
});
const scene = { add: { graphics } };
const base = compileBuild(initialBuild(1, 'water'));
const origin = { x: 1200, y: 900 };
const aim = { x: 1, y: 0 };

const enemy = (id, x, y, kind = 'chaser') => ({
  id,
  view: { x, y, setPosition(nx, ny) { this.x = nx; this.y = ny; } },
  health: { maximum: 300, dead: false },
  spawning: 0,
  burrowed: false,
  spec: { kind, radius: 15 },
});

const rider = (x = 1200, y = 900) => ({
  view: { x, y },
  invulnerable: false,
  moveTo(nx, ny) { this.view.x = nx; this.view.y = ny; },
});

function fixture(spec = base.water, enemies = [enemy(1, 1420, 900)]) {
  const hits = [];
  const shakes = [];
  const water = new WaterSpell(scene, spec);
  const sys = {
    enemies,
    combatStopped: false,
    anchorCount: 0,
    hit(e, n, d, source, b, p, i, s, derive, channel) {
      hits.push({ id: e.id, n, channel, source, x: e.view.x, y: e.view.y });
      return true;
    },
    effects: { shake(dur, mag) { shakes.push({ dur, mag }); } },
  };
  const step = (ms, player) => {
    for (let t = 0; t < ms; t += 25) water.update(25, sys, player ? player.view : origin, 1, player);
  };
  return { water, hits, shakes, step, sys };
}

test('fusion preserves area, merges bridging pools and bounds size and count', () => {
  const pools = [];
  for (const x of [100, 300, 200]) deposit(pools, { x, y: 500 }, base.water);
  assert.equal(pools.length, 1);
  assert.ok(Math.abs(pools[0].radius - 70 * Math.sqrt(3)) < 0.001);
  assert.equal(pools[0].x, 200);
  for (let i = 0; i < 20; i++) deposit(pools, pools[0], base.water);
  assert.equal(pools[0].radius, 200);
  for (let i = 0; i < 25; i++) deposit(pools, { x: 500 + i * 160, y: 500 }, base.water);
  assert.equal(pools.length, 16);
});

test('basic wave expands, pushes enemies, leaves a pool, and rolls over water for +30% damage without consuming it', () => {
  assert.equal(base.water.damage, 24);
  assert.equal(base.water.cooldown, 850);
  assert.equal(base.water.waveSpeed, 500);
  assert.equal(base.water.range, 440);
  assert.equal(base.water.startWidth, 60);
  assert.equal(base.water.maxWidth, 160);
  assert.equal(base.water.targets, 6);

  // Enemy off-axis at y=970 (70px from center): out of initial 60px width, inside expanded 160px width near x=1560.
  const e1 = enemy(1, 1340, 900);
  const e2 = enemy(2, 1560, 970);
  const { water, hits, step } = fixture(base.water, [e1, e2]);
  assert.ok(water.cast(1200, 900, aim));
  assert.ok(!water.cast(1200, 900, aim));
  step(1000);

  const basicHits = hits.filter(h => h.channel === 'basic');
  assert.equal(basicHits.length, 2);
  assert.equal(basicHits[0].n, 24);
  assert.equal(basicHits[1].n, 24);
  assert.ok(e1.view.x > 1340, 'wave should push enemy forward');
  assert.equal(water.poolCount, 1);
  assert.equal(water.speed({ x: 1640, y: 900 }), 1.15);

  // Cast a second wave through a seeded pool ahead of the enemy -> +30% damage, pool stays intact.
  const e3 = enemy(3, 1500, 900);
  const f2 = fixture(base.water, [e3]);
  f2.water.seedPool(1320, 900);
  assert.ok(f2.water.cast(1200, 900, aim));
  f2.step(1000);
  const boosted = f2.hits.find(h => h.channel === 'basic' && h.id === 3);
  assert.ok(boosted && Math.abs(boosted.n - 24 * 1.3) < 0.001);
  assert.ok(f2.water.poolCount >= 1, 'basic wave should retain existing pool');
});

test('surf dash moves player while invulnerable, pushes enemies sideways, consumes up to 3 pools, and triggers end burst', () => {
  assert.equal(base.skill.name, '踏浪而行');
  assert.equal(base.skill.cooldown, 9000);
  assert.equal(base.skill.reach, 320);
  assert.equal(base.skill.damage, 40);
  assert.equal(base.skill.initialDamage, 60);
  assert.equal(base.skill.radius, 130);
  assert.equal(base.skill.duration, 5000);

  const p = rider(1000, 900);
  const sideEnemy = enemy(1, 1140, 912);
  const endEnemy = enemy(2, 1600, 900);
  const { water, hits, step } = fixture(base.water, [sideEnemy, endEnemy]);

  // Seed 4 pools along the surf path: at most 3 should be consumed (+180px reach, +60% burst damage).
  for (const x of [1080, 1230, 1380, 1530]) water.seedPool(x, 900);
  assert.equal(water.poolCount, 4);

  assert.ok(water.surfDash(1000, 900, aim, base.skill, p));
  assert.equal(p.invulnerable, true);
  assert.equal(water.surfing, true);

  step(200, p);
  assert.equal(p.invulnerable, true);
  assert.ok(sideEnemy.view.y > 940, 'enemy on path should be pushed laterally aside');
  assert.ok(hits.some(h => h.id === 1 && h.channel === 'skill' && h.n === 40));

  step(900, p);
  assert.equal(p.invulnerable, false, 'invulnerability must clear after surf');
  assert.equal(water.surfing, false);
  // Base 320 + 3 * 60 = 500px total dash -> player ends around x = 1500
  assert.ok(Math.abs(p.view.x - 1500) <= 15, `expected player near 1500, got ${p.view.x}`);
  // End burst detaches ~78px ahead (~1578) with 130px radius -> hits endEnemy for 60 * 1.6 = 96
  const burstHit = hits.find(h => h.id === 2 && h.channel === 'skill');
  assert.ok(burstHit && Math.abs(burstHit.n - 60 * 1.6) < 0.001, `expected 96 burst damage, got ${burstHit?.n}`);
  assert.ok(water.poolCount >= 1, 'surf should leave puddles along its path');
});

test('whale ultimate requires 18 kills, scales up to +80% with pools, runs 4 phases, and lays puddles in rainstorm', () => {
  assert.equal(base.ultimate.name, '海神降临');
  assert.equal(base.ultimate.killsRequired, 18);
  assert.equal(base.ultimate.whaleLength, 550);
  assert.equal(base.ultimate.leapDamage, 60);
  assert.equal(base.ultimate.damage, 180);
  assert.equal(base.ultimate.radius, 300);
  assert.equal(base.ultimate.ringDamage, 55);
  assert.equal(base.ultimate.rainDamage, 18);
  assert.equal(base.ultimate.duration, 4000);

  const leapTarget = enemy(1, 1280, 900);
  const slamTarget = enemy(2, 1480, 900);
  const ringTarget = enemy(3, 1880, 900);
  const { water, hits, shakes, step } = fixture(base.water, [leapTarget, slamTarget, ringTarget]);

  // Seed 2 separate standard pools (+16% bonus)
  water.seedPool(900, 700);
  water.seedPool(1500, 1100);
  assert.equal(water.poolCount, 2);

  assert.ok(water.summon(1200, 900, aim, base.ultimate));
  assert.equal(water.poolCount, 0, 'ultimate absorbs all field pools');
  assert.equal(water.surging, true);

  // Phase 1 (0..1000ms): deep-sea arrival, no hits yet
  step(950);
  assert.equal(hits.length, 0);

  // Phase 2 (1000..2200ms): whale breaches, deals leap damage (60) and pushes toward target (1480, 900)
  step(1250);
  assert.ok(hits.some(h => h.id === 1 && h.source === 'ultimate' && h.n === 60));
  assert.ok(leapTarget.view.x > 1280, 'leap should push enemy toward landing point');

  // Phase 3 (2200..2800ms): whale slam deals 180 * 1.16 = 208.8 + camera shake + expanding ring (55)
  step(1000);
  const slamHit = hits.find(h => h.id === 2 && h.source === 'ultimate' && Math.abs(h.n - 180 * 1.16) < 0.01);
  assert.ok(slamHit, 'expected pool-boosted slam damage 208.8');
  assert.ok(shakes.length >= 1, 'whale slam should trigger camera shake');
  assert.ok(hits.some(h => h.id === 3 && h.source === 'ultimate' && h.n === 55), 'tsunami ring should hit outer enemy');

  // Phase 4 (2800..6800ms + fall): rainstorm deals 18 damage per drop and creates puddles
  step(4400);
  assert.ok(hits.some(h => h.source === 'ultimate' && h.n === 18), 'rainstorm should deal 18 damage drops');
  assert.ok(water.poolCount >= 1, 'rainstorm should deposit puddles for the next loop');
  assert.equal(water.surging, false, 'whale sequence should finish cleanly');
});

test('all 12 water upgrades compose cleanly and stay bounded in a sustained endless run', () => {
  let build = initialBuild(1, 'water', 'endless');
  const mods = ['damage', 'double', 'width', 'flow', 'pierce', 'splash', 'rain', 'basin', 'undertow', 'surge', 'pressure', 'tide'];
  for (const id of mods) build = applyUpgrade(build, 'water.' + id);
  const eff = compileBuild(build);
  const { water, step } = fixture(eff.water, [enemy(1, 1360, 900), enemy(2, 1460, 920)]);
  for (let i = 0; i < 160; i++) {
    water.cast(1200, 900, { x: Math.cos(i), y: Math.sin(i) });
    step(850);
    assert.ok(water.projectileCount <= 108 && water.poolCount <= 16);
  }
  water.reset();
  assert.equal(water.projectileCount + water.impactCount, 0);

  const store = new BuildStore(() => 0);
  for (const school of ['fire', 'ice', 'lightning', 'water']) {
    store.reset(school, 'race');
    store.completeWave(1);
    assert.ok(store.pendingChoice.options.every(id => id.includes(school) || id.startsWith('passive.')));
  }
});

test('current reverses, pauses during the whale and a spring heals only five ticks', () => {
  const sea = new TempleWater();
  const pos = { x: 1200, y: 1250 + 115 * Math.sin(1200 / 310) };
  let hp = 0;
  const player = { view: pos, health: { heal(n) { hp += n; } } };
  sea.spring(pos.x, pos.y);
  assert.equal(sea.speed(pos, aim), 1.35);
  for (let i = 0; i < 6; i++) sea.update(scene, 1000, player, true, 1);
  assert.equal(hp, 15);
  assert.equal(sea.time, 0);
  sea.update(scene, 15000, player, false, 1);
  assert.equal(sea.speed(pos, aim), 0.8);
  sea.reset();
  assert.equal(sea.time, 0);
});

test('one heading per whale pass, staggered parallel fronts and bounded duration', () => {
  const event = new WhalePass();
  for (const strong of [false, true]) {
    for (const [index, [dx, dy]] of [[1,0],[0,1],[-1,0],[0,-1]].entries()) {
      let n = 0;
      event.start(strong, () => n++ === 0 ? (index + .5) / 4 : .1);
      assert.equal(event.fronts.length, strong ? 8 : 6);
      for (const [i, f] of event.fronts.entries()) {
        assert.deepEqual([f.dx, f.dy], [dx, dy]);
        assert.equal(f.angle, Math.atan2(dy, dx));
        assert.ok(f.start + (2 * f.run + 21) / .52 < 21000);
        for (let j = 1; j < f.bands.length; j++) {
          assert.ok(f.bands[j].lo - f.bands[j - 1].hi >= 240);
        }
        if (i) assert.notDeepEqual(f.bands, event.fronts[i - 1].bands);
        if (i >= 2) assert.deepEqual(f.bands, event.fronts[i - 2].bands);
      }
    }
  }
});

test('all four whale directions share warning, safe gaps, damage and knockback geometry', () => {
  const g = graphics();
  for (const [index, [dx, dy]] of [[1,0],[0,1],[-1,0],[0,-1]].entries()) {
    const event = new WhalePass();
    event.start(true, () => (index + .5) / 4);
    const f = event.fronts[0];
    assert.deepEqual([f.dx, f.dy], [dx, dy]);
    event.fronts.length = 1;
    const band = f.bands[1];
    const point = lane => ({ x: 1200 - dy * lane, y: 900 + dx * lane });
    const pos = point((band.lo + band.hi) / 2);
    const safe = point((band.hi + f.bands[2].lo) / 2);
    const mob = enemy(1, pos.x, pos.y), boss = enemy(2, pos.x, pos.y, 'boss');
    const elite = enemy(3, pos.x, pos.y);
    elite.elite = true;
    const hits = [];
    const sys = { enemies: [mob, boss, elite], hit(e, n) { hits.push([e.id,n]); } };
    const player = { view: safe, health: { dead: false }, hurt() { assert.fail('safe gap'); } };
    event.step(f.start - 500, player, sys, g.clear());
    const crossing = f.start + f.run / .52;
    event.step(crossing, player, sys, g.clear());
    assert.deepEqual(hits, [[3,30],[1,75]]);
    assert.equal(mob.view.x, pos.x + 180 * dx);
    assert.equal(mob.view.y, pos.y + 180 * dy);
    player.view = pos;
    let count = 0;
    player.hurt = n => { assert.equal(n,12); count++; return true; };
    player.moveTo = (x,y) => assert.deepEqual([x,y],[pos.x+180*dx,pos.y+180*dy]);
    for (let dt = 0; dt <= 400; dt += 20) event.step(crossing + dt, player, sys, g.clear());
    assert.equal(count, 1);
    assert.equal(hits.length, 2);
  }
});

test('tidal sounds follow actual hits, detachment and whale impact exactly once', () => {
  const cues = [];
  const water = new WaterSpell(scene, base.water, id => cues.push(id));
  const { sys } = fixture();
  const advance = ms => {
    for (let t = 0; t < ms; t += 10) water.update(10, sys, origin);
  };
  water.cast(1200, 900, aim);
  advance(900);
  assert.deepEqual(cues, ['impact']);
  water.reset();
  water.surfDash(1200, 900, aim, base.skill, rider());
  advance(600);
  assert.equal(cues.length, 1);
  advance(300);
  assert.deepEqual(cues, ['impact', 'water_break']);
  water.summon(1200, 900, aim, base.ultimate);
  advance(2410);
  assert.equal(cues.length, 2);
  advance(10);
  assert.equal(cues[2], 'water_crash');
  advance(4500);
  assert.equal(cues.length, 3);
});
