import { Conductors } from '../src/game/arena/Conductors.ts';
import { PearlBeds } from '../src/game/arena/PearlBeds.ts';
import { FrostOrreries } from '../src/game/arena/FrostOrreries.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { FireVents } from '../src/game/arena/FireVents.ts';
import { Health } from '../src/game/combat/Health.ts';

function fixture(Device) {
  let images = 0;
  const scene = {
    add: {
      image(x, y, key) {
        images++;
        return new Proxy(
          {
            x,
            y,
            key,
            setTexture(value) {
              this.key = value;
              return this;
            },
            setVisible(value) {
              this.visible = value;
              return this;
            },
            setPosition(x, y) {
              this.x = x;
              this.y = y;
              return this;
            },
            setRotation(value) {
              this.rotation = value;
              return this;
            },
            setY(value) {
              this.y = value;
              return this;
            },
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
    has(e) {
      return this.enemies.includes(e);
    },
    hit(e, amount) {
      e.damage += amount;
    },
    freeze(e, ms) {
      e.frozen = ms;
    },
    effects: { skillBurst() {}, empower() {}, fieldEmber() {} },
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

test('only a lever ignites its rectangular grate, hitting nine times within its bounds', () => {
  const { device, player, enemy, step, sites, images } = fixture(FireVents);
  const g = sites[0];
  const center = enemy(g.center, g.y);
  const edge = enemy(g.center + 175, g.y);
  const corner = enemy(g.center - 169, g.y + 108);
  const outside = enemy(g.center - 173, g.y + 109);
  const handle = enemy(g.x, g.y);
  const buried = enemy(g.center, g.y);
  buried.burrowed = true;
  player.moveTo(g.center, g.y);
  step(800);
  assert.equal(g.level, 1);
  assert.ok(g.smoke.every((f) => f.visible));
  const start = g.arm.rotation;
  player.moveTo(g.x, g.y);
  step(500);
  assert.equal(center.damage, 0);
  assert.ok(g.heat.visible && g.flames.every((f) => !f.visible));
  assert.equal(g.arm.rotation, -start);
  step(100);
  assert.equal(center.damage, 23);
  assert.equal(edge.damage, 23);
  assert.equal(corner.damage, 23);
  assert.ok(g.smoke.every((f) => !f.visible));
  assert.ok(g.flames.every((f) => f.visible));
  step(3550);
  assert.equal(center.damage, 9 * 23);
  assert.equal(outside.damage + handle.damage + buried.damage, 0);
  assert.equal(player.health.current, 120);
  assert.equal(g.level, 0);
  assert.ok(!g.heat.visible && g.flames.every((f) => !f.visible));
  step(20000);
  assert.equal(g.level, 1);
  assert.equal(center.damage, 9 * 23);
  device.destroy();
  assert.equal(images(), 0);
});

test('a rising tide extinguishes jets, prevents new ignition and reset restores smoke and handles', () => {
  const { device, player, events, enemy, step, sites } = fixture(FireVents);
  const [a, b] = sites;
  const mob = enemy(a.center, a.y);
  player.moveTo(a.x, a.y);
  step(700);
  assert.equal(mob.damage, 23);
  events.tide = true;
  player.moveTo(b.x, b.y);
  step(4000);
  assert.equal(mob.damage, 23);
  assert.ok(
    sites.every(
      (g) =>
        g.level === 0 && g.smoke.every((f) => !f.visible) && !g.heat.visible && g.flames.every((f) => !f.visible),
    ),
  );
  events.tide = false;
  step(100);
  assert.equal(b.level, 1);
  assert.equal(a.level, 0);
  device.reset();
  assert.ok(sites.every((g) => g.level === 1 && g.smoke.every((f) => f.visible)));
});

test('orreries arm three satellites, track moving targets and freeze in a bounded area without moving the player', () => {
  const { device, player, sites, enemy, step, images } = fixture(FrostOrreries);
  const [a, b] = sites;
  player.moveTo(a.x, a.y);
  step(600);
  assert.deepEqual(
    sites.map((g) => g.level),
    [0, 1, 1, 1],
  );
  assert.equal(player.view.x, a.x);
  assert.equal(player.health.protected, false);
  player.moveTo(b.x, b.y);
  step(250);
  assert.equal(b.level, 1);
  const mob = enemy(b.x + 210, b.y),
    elite = enemy(b.x + 405, b.y),
    boss = enemy(b.x + 390, b.y, 'boss');
  elite.elite = true;
  const hidden = enemy(b.x + 270, b.y);
  hidden.burrowed = true;
  const spawning = enemy(b.x + 280, b.y);
  spawning.spawning = 300;
  const far = enemy(b.x + 445, b.y);
  step(150);
  assert.equal(mob.damage, 0);
  mob.view.x += 90;
  step(300);
  assert.equal(mob.damage, 38);
  assert.equal(mob.frozen, 1100);
  assert.equal(elite.frozen, 600);
  assert.equal(boss.frozen, 250);
  step(3200);
  assert.equal(mob.damage, 114);
  assert.equal(hidden.damage + spawning.damage + far.damage, 0);
  step(15000);
  assert.equal(a.level, 1);
  assert.equal(b.level, 1);
  device.destroy();
  assert.equal(images(), 0);
});

test('unspent stars expire, detached targets are dropped and a restart clears flights', () => {
  const { device, player, sites, enemy, enemies, step } = fixture(FrostOrreries);
  const [a, b] = sites;
  player.moveTo(a.x, a.y);
  step(10100);
  const late = enemy(a.x, a.y);
  step(1000);
  assert.equal(late.damage, 0);
  player.moveTo(b.x, b.y);
  const target = enemy(b.x + 100, b.y);
  step(550);
  enemies.enemies.pop();
  target.view.x = a.x;
  const other = enemy(b.x + 120, b.y);
  step(400);
  assert.equal(late.damage, 0);
  assert.equal(other.damage, 38);
  step(550);
  player.moveTo(1200, 900);
  device.reset();
  step(2000);
  assert.equal(other.damage, 38);
  assert.ok(sites.every((g) => g.level === 1));
});

test('a star launched just before expiry finishes its own flight while unused stars disappear', () => {
  const { device, player, sites, enemy, step } = fixture(FrostOrreries);
  const [a] = sites;
  player.moveTo(a.x, a.y);
  step(9900);
  const target = enemy(a.x + 200, a.y);
  step(180);
  assert.equal(device.stars.filter((s) => s.visible).length, 1);
  step(300);
  assert.equal(target.damage, 38);
  assert.ok(device.stars.every((s) => !s.visible));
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

test('pearl lifts as the player approaches, arcs to the player, closes and reopens', () => {
  const { player, sites, step, device } = fixture(PearlBeds);
  const g = sites[0];
  const start = g.pearl.y;
  player.moveTo(g.x + 55, g.y);
  step();
  assert.ok(g.pearl.y < start - 8);
  player.moveTo(g.x, g.y);
  step();
  player.moveTo(g.x + 100, g.y);
  step(200);
  assert.ok(g.pearl.x > g.x && g.pearl.x < player.view.x);
  assert.ok(g.pose > 0 && g.pose < 8 && g.ripple.visible);
  step(300);
  assert.equal(g.pose, 0);
  assert.ok(!g.pearl.visible && !g.ripple.visible);
  step(11500);
  assert.ok(g.pearl.visible && g.pose >= 6);
  device.reset();
  assert.equal(g.pearl.y, start);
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

test('the engraved stone rises to discharge, the pulse moves between endpoints and disconnect reclaims the effects', () => {
  const { device, sites, player, step, images } = fixture(Conductors);
  const [a, b] = sites;
  device.prepareLights(0xbfadff);
  const baseline = images();
  assert.equal(baseline, 24);
  assert.equal(a.view.key, 'storm-ready');
  player.moveTo(a.x + 90, a.y);
  step(200);
  const standby = a.view.y;
  assert.ok(standby < a.y - 50);
  player.moveTo(a.x, a.y);
  step(300);
  assert.ok(a.view.y < standby - 8);
  assert.equal(a.view.key, 'storm-charged');
  player.moveTo(b.x, b.y);
  step(150);
  const [pulse] = device.pulses;
  assert.ok(pulse.visible && pulse.x > a.x && pulse.x < b.x);
  const before = pulse.x;
  step(100);
  assert.ok(pulse.x > before);
  step(5200);
  assert.ok(!pulse.visible && a.view.y === a.y - 50);
  assert.equal(a.view.key, 'storm-spent');
  device.strike([a]);
  step(200);
  assert.ok(a.view.y < a.y - 60);
  device.reset();
  assert.equal(a.view.y, a.y - 50);
  assert.equal(a.view.key, 'storm-ready');
  assert.equal(images(), baseline);
});

test('every map has a visible starting device on portrait screens and keeps spawn clear', () => {
  for (const kind of [PearlBeds, FrostOrreries, FireVents, Conductors]) {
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
  for (const kind of [PearlBeds, FrostOrreries, FireVents, Conductors]) {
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
