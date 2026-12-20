import { Conductors } from '../src/game/arena/Conductors.ts';
import { PearlBeds } from '../src/game/arena/PearlBeds.ts';
import { StarGates } from '../src/game/arena/StarGates.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sluices } from '../src/game/arena/Sluices.ts';
import { Health } from '../src/game/combat/Health.ts';

function fixture(Device) {
  let images = 0;
  const scene = {
    cameras: { main: { centerOn() {} } },
    add: {
      image(x, y) {
        images++;
        return new Proxy(
          {
            x,
            y,
            destroy() {
              images--;
            },
          },
          {
            get(target, prop, receiver) {
              return prop in target ? target[prop] : () => receiver;
            },
          },
        );
      },
    },
  };
  const device = new Device(scene);
  const player = {
    view: {
      x: 1200,
      y: 900,
      setPosition(x, y) {
        this.x = x;
        this.y = y;
      },
    },
    health: new Health(120),
    moving: true,
    movementBlockers: [],
    moveTo(x, y) {
      Object.assign(this.view, { x, y });
    },
  };
  const enemies = {
    enemies: [],
    hit(e, amount) {
      e.damage += amount;
    },
    freeze(e, ms) {
      e.frozen = ms;
    },
    effects: { skillBurst() {}, empower() {} },
    shots: {
      clears: 0,
      clearWithin() {
        this.clears++;
      },
    },
  };
  function enemy(x, y, kind = 'chaser') {
    const e = { view: { x, y }, health: { dead: false }, spec: { radius: 15, kind }, damage: 0 };
    enemies.enemies.push(e);
    return e;
  }
  const events = { wave: 1, tide: false, active: false };
  function step(ms = 25, healing = 1) {
    while (ms > 0) {
      const dt = Math.min(25, ms);
      device.update(dt, player, enemies, events, healing);
      ms -= dt;
    }
  }
  return { device, player, events, enemies, enemy, step, sites: device.markers, images: () => images };
}

test('sluices sweep inward after warning, ignore buried enemies, and close for a flood', () => {
  const { device, player, events, enemy, step, sites, images } = fixture(Sluices);
  assert.equal(sites.length, 4);
  const g = sites[0];
  const outer = enemy(g.x - 490, g.y),
    inner = enemy(g.x - 90, g.y),
    other = enemy(g.x - 490, g.y + 90);
  const buried = enemy(g.x - 490, g.y);
  buried.burrowed = true;
  player.moveTo(g.x, g.y);
  step(680);
  assert.equal(outer.damage, 0);
  step(180);
  assert.equal(inner.damage, 0);
  step(300);
  assert.ok(outer.damage > 0);
  assert.equal(inner.damage, 0);
  step(500);
  assert.ok(inner.damage > 0);
  assert.equal(other.damage + buried.damage, 0);
  const before = outer.damage;
  events.tide = true;
  step(4000);
  assert.equal(outer.damage, before);
  events.tide = false;
  step(20000);
  assert.equal(g.level, 1);
  assert.equal(outer.damage, before, 'standing still cannot retrigger');
  device.reset();
  assert.ok(sites.every((s) => s.level === 1));
  device.destroy();
  assert.equal(images(), 0);
});

test('star gates pair by glyph, freeze only at origin and give safe one-way travel', () => {
  const { device, player, sites, enemy, step, images } = fixture(StarGates);
  const [a, b, c, d] = sites;
  const frost = enemy(a.x, a.y),
    safe = enemy(b.x, b.y);
  assert.equal(a.glyph, b.glyph);
  assert.notEqual(a.glyph, c.glyph);
  player.moveTo(a.x + 100, a.y);
  step();
  assert.equal(b.level, 2);
  player.moving = false;
  player.moveTo(a.x, a.y);
  step();
  assert.equal(a.level, 1);
  player.moving = true;
  player.moveTo(1200, 900);
  step();
  player.movementBlockers = [{ x: b.x, y: b.y, radius: 24 }];
  player.moveTo(a.x, a.y);
  step();
  assert.equal(a.level, 1);
  player.movementBlockers = [];
  player.moveTo(1200, 900);
  step();
  player.moveTo(a.x, a.y);
  step();
  assert.equal(player.view.x, b.x);
  assert.equal(frost.frozen, 1800);
  assert.equal(safe.frozen, undefined);
  assert.equal(player.health.hurt(10), false);
  player.health.update(1000);
  assert.equal(player.health.hurt(10), true);
  assert.deepEqual(
    sites.map((s) => s.level),
    [0, 0, 1, 1],
  );
  step(16500);
  assert.equal(player.view.x, b.x);
  player.moveTo(c.x, c.y);
  step();
  assert.equal(player.view.x, d.x);
  device.reset();
  assert.ok(sites.every((s) => s.level === 1));
  device.destroy();
  assert.equal(images(), 0);
});

test('pearls mature, respect healing modifiers and only gold grants a moving projectile screen', () => {
  const { device, sites, step, player, events, enemies, images } = fixture(PearlBeds);
  const go = (i) => player.moveTo(sites[i].x, sites[i].y);
  player.health.hurt(80);
  go(0);
  step();
  assert.equal(player.health.current, 45);
  assert.equal(enemies.shots.clears, 0);
  events.active = true;
  step(500);
  events.active = false;
  step();
  assert.deepEqual(
    sites.map((s) => s.level),
    [0, 2, 2, 2, 2, 2],
  );
  go(1);
  step(25, 0.5);
  assert.equal(player.health.current, 50);
  assert.equal(enemies.shots.clears, 1);
  step(12000);
  assert.equal(sites[1].level, 1, 'waiting on the shell does not harvest it');
  go(2);
  step();
  assert.equal(player.health.current, 66);
  player.moveTo(1200, 900);
  step(2950);
  const before = enemies.shots.clears;
  step(200);
  assert.equal(enemies.shots.clears, before + 1);
  device.reset();
  assert.ok(sites.every((s) => s.level === 1));
  device.destroy();
  assert.equal(images(), 0);
});

test('conductors form one bounded triangle, lightning recharges nodes and overlap never double hits', () => {
  const { device, sites, step, player, enemy, images } = fixture(Conductors);
  const [a, b, c, d] = sites;
  const edge = enemy((a.x + b.x) / 2, a.y),
    corner = enemy(c.x, c.y),
    off = enemy(1200, 900),
    boss = enemy(a.x, a.y, 'boss');
  const go = (r) => {
    player.moveTo(r.x, r.y);
    step();
  };
  go(a);
  assert.equal(edge.damage, 0);
  go(b);
  assert.equal(edge.damage, 24);
  assert.equal(edge.shockMs, 200);
  assert.equal(boss.shockMs, undefined);
  assert.equal(corner.damage, 0);
  device.strike([c]);
  step();
  assert.equal(corner.damage, 24);
  assert.equal(off.damage, 0);
  go(d);
  assert.deepEqual(
    sites.map((s) => s.level),
    [2, 2, 2, 1, 1, 1],
  );
  step(250);
  assert.equal(corner.damage, 24);
  step(5000);
  assert.deepEqual(
    sites.map((s) => s.level),
    [0, 0, 0, 1, 1, 1],
  );
  device.strike([a]);
  assert.equal(a.level, 2);
  step(8000);
  assert.equal(a.level, 0);
  step(3000);
  assert.equal(a.level, 1);
  device.reset();
  assert.ok(sites.every((s) => s.level === 1));
  device.destroy();
  assert.equal(images(), 0);
});

test('every map has a visible starting device on portrait screens and keeps spawn clear', () => {
  for (const kind of [PearlBeds, StarGates, Sluices, Conductors]) {
    const { sites } = fixture(kind);
    assert.ok(sites.length >= 4 && sites.length <= 6);
    assert.ok(sites.some((s) => s.x >= 1255 && s.x <= 1340 && s.y > 900 && s.y <= 1130));
    for (const s of sites) {
      assert.ok(s.x > 180 && s.x < 2220 && s.y > 180 && s.y < 1620);
      assert.ok(Math.hypot(s.x - 1200, s.y - 900) > 165);
    }
  }
});

test('device lighting reuses its images, minimap snapshots never contain scene objects', () => {
  for (const kind of [PearlBeds, StarGates, Sluices, Conductors]) {
    const { device, images, sites } = fixture(kind);
    device.prepareLights(0xfabfea);
    const baseline = images();
    const snap = device.snapshot();
    assert.deepEqual(Object.keys(snap[0]).sort(), ['glyph', 'level', 'x', 'y']);
    sites[0].level = 0;
    device.light(1500);
    assert.equal(device.snapshot(), snap);
    assert.equal(snap[0].level, 0);
    for (let i = 0; i < 10; i++) {
      device.reset();
      device.light(0);
    }
    assert.equal(images(), baseline);
    assert.equal(device.snapshot()[0].level, 1);
    device.destroy();
    assert.equal(images(), 0);
  }
});
