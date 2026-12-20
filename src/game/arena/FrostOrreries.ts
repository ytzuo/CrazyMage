import type Phaser from 'phaser';
import type { Player } from '../entities/Player';
import type { Enemy, EnemySystem } from '../enemies/EnemySystem';
import { isBoss } from '../enemies/roster.ts';
import { audioFor, DEVICE_CUE } from '../audio/GameAudio.ts';
import { deviceImage } from './DeviceArt.ts';
import { Devices, entered } from './Devices.ts';
import type { MapEvents } from './MapEvents';
import { prepareOrrery } from './OrreryArt.ts';

const cooldown = 18000,
  lifetime = 10000,
  flight = 300,
  radius = 115;
const zero = { x: 0, y: 0 };

function available(e: Enemy) {
  return !e.health.dead && !e.burrowed && !(e.spawning > 0);
}

// Three carried stars share a single flight and impact. The launch interval exceeds both animations.
export class FrostOrreries extends Devices {
  readonly markers;
  private readonly stars: Phaser.GameObjects.Image[];
  private readonly tail: Phaser.GameObjects.Image;
  private readonly frost: Phaser.GameObjects.Image;
  private time = 0;
  private count = 0;
  private age = 0;
  private next = 0;
  private sourceX = 0;
  private sourceY = 0;
  private startX = 0;
  private startY = 0;
  private targetX = 0;
  private targetY = 0;
  private target: Enemy | null = null;
  private launched = 0;
  private flyingIndex = 0;
  private flash = 0;

  constructor(scene: Phaser.Scene) {
    super(scene);
    prepareOrrery(scene);
    this.markers = [
      [982, 763],
      [1882, 542],
      [1328, 1088],
      [494, 1310],
    ].map(([x, y]) => ({
      x,
      y,
      glyph: 'star' as const,
      inside: false,
      level: 1,
      left: 0,
      stand: deviceImage(this.image(x, y, 'orrery-stand')),
      dial: this.image(x, y - 63, 'orrery-dial', 6.1).setScale(0.5),
      band: this.image(x, y - 63, 'orrery-equator', 6.2).setScale(0.5),
      core: this.image(x, y - 63, 'orrery-star', 6.3).setScale(0.5),
    }));
    this.stars = Array.from({ length: 3 }, () =>
      this.image(0, 0, 'orrery-star', 10.5).setScale(0.32).setVisible(false),
    );
    this.tail = this.image(0, 0, 'orrery-tail', 8).setOrigin(1, 0.5).setVisible(false);
    this.frost = this.image(0, 0, 'orrery-frost', 5).setVisible(false);
  }

  reset() {
    this.count = this.age = this.time = this.flash = 0;
    this.target = null;
    this.tail.setVisible(false);
    this.frost.setVisible(false);
    for (const star of this.stars) star.setVisible(false);
    for (const g of this.markers) {
      g.inside = false;
      g.left = 0;
      g.level = 1;
      g.stand.clearTint();
      g.dial.clearTint().setRotation(0);
      g.band.clearTint().setRotation(0);
      g.core
        .setVisible(true)
        .setScale(0.5)
        .setY(g.y - 63);
    }
  }

  update(dt: number, player: Player, enemies: EnemySystem, events: MapEvents) {
    this.time += dt;
    const { x, y } = player.view;
    this.flash = Math.max(0, this.flash - dt);
    this.frost.setVisible(this.flash > 0);
    if (this.flash) {
      const t = this.flash / 380;
      this.frost.setAlpha(t).setScale(this.still ? 1 : 1.16 - 0.78 * t * t);
    }
    this.age += dt;
    for (const g of this.markers) {
      g.left = Math.max(0, g.left - dt);
      if (entered(player.view, g, 48) && !g.left && !this.count && !this.target) {
        g.left = cooldown;
        this.sourceX = g.x;
        this.sourceY = g.y - 63;
        this.age = 0;
        this.next = 450;
        this.count = this.stars.length;
        enemies.effects.empower(g.x, g.y - 45, 'ice');
        audioFor(this.scene)?.play('skill_ready', { volume: 0.5 });
      }
      const level = g.left ? 0 : 1;
      if (g.level !== level) {
        g.level = level;
        const tint = level ? 0xffffff : 0x787da1;
        g.stand.setTint(tint);
        g.dial.setTint(tint);
        g.band.setTint(tint);
        g.core.setVisible(!!level);
      }
      if (!this.still) {
        const phase = this.time * 0.001 + g.x;
        const near = Math.max(0, 1 - Math.hypot(g.x - x, g.y - y) / 170);
        if (level) {
          g.dial.setRotation(phase * 0.38 + near * 1.3);
          g.band.setRotation(0.28 * Math.sin(phase));
          g.core.setY(g.y - 63 + 3 * Math.sin(phase * 2)).setScale(0.5 + 0.18 * near);
        } else if (g.left > cooldown - 600) {
          const t = (cooldown - g.left) / 600;
          g.dial.setRotation(phase * 0.38 + 1 + 3.14 * t * (2 - t));
        }
      }
    }
    if (this.target) {
      this.fly(enemies, events.wave);
      if (enemies.combatStopped) return;
    }
    if (!this.count) return;
    if (this.age >= lifetime) {
      for (let i = 0; i < this.count; i++) this.stars[i].setVisible(false);
      this.count = 0;
      return;
    }
    const lift = this.still ? 1 : Math.min(1, this.age / 360);
    for (let i = 0; i < this.count; i++) {
      const a = (i * Math.PI * 2) / 3 + (this.still ? 0 : this.age * 0.0028);
      const dx = x + 55 * Math.cos(a) - this.sourceX,
        dy = y - 18 + 34 * Math.sin(a) - this.sourceY;
      this.stars[i]
        .setVisible(true)
        .setPosition(this.sourceX + dx * lift, this.sourceY + dy * lift - 40 * Math.sin(lift * Math.PI))
        .setAlpha(Math.min(1, (lifetime - this.age) / 600))
        .setScale(0.31 + 0.04 * Math.sin(a));
    }
    if (this.target || this.age < this.next) return;
    this.next = this.age + 100;
    let best = 420 * 420;
    for (const e of enemies.enemies) {
      if (!available(e)) continue;
      const d = (e.view.x - x) ** 2 + (e.view.y - y) ** 2;
      if (d <= best) {
        best = d;
        this.target = e;
      }
    }
    if (!this.target) return;
    this.flyingIndex = --this.count;
    const star = this.stars[this.flyingIndex];
    this.startX = star.x;
    this.startY = star.y;
    this.targetX = this.target.view.x;
    this.targetY = this.target.view.y;
    this.launched = this.age;
    this.next = this.age + 900;
    star.setAlpha(1).setScale(0.45);
  }

  private fly(enemies: EnemySystem, wave: number) {
    const e = this.target!;
    // If the target dies, resolve at the last observed point, including any remaining neighbours.
    if (enemies.has(e) && available(e)) {
      this.targetX = e.view.x;
      this.targetY = e.view.y;
    }
    const t = Math.min(1, (this.age - this.launched) / flight);
    const star = this.stars[this.flyingIndex];
    const dx = this.targetX - this.startX,
      dy = this.targetY - this.startY;
    const arc = this.still ? 0 : 64;
    const x = this.startX + t * dx,
      y = this.startY + t * dy - arc * 4 * t * (1 - t);
    star.setPosition(x, y);
    this.tail
      .setVisible(!this.still && t < 1)
      .setPosition(x, y)
      .setRotation(Math.atan2(dy - arc * 4 * (1 - 2 * t), dx))
      .setDisplaySize(Math.min(112, Math.hypot(x - this.startX, y - this.startY)), 29);
    if (t < 1) return;
    star.setVisible(false);
    this.target = null;
    this.flash = 380;
    this.frost
      .setPosition(x, y)
      .setVisible(true)
      .setScale(this.still ? 1 : 0.38)
      .setAlpha(1);
    enemies.effects.skillBurst(x, y, 'ice', radius);
    audioFor(this.scene)?.play(DEVICE_CUE.observatory, { volume: 0.45 });
    const damage = Math.round(38 * (1 + 0.14 * Math.max(0, wave - 1)));
    for (let i = enemies.enemies.length - 1; i >= 0; i--) {
      const victim = enemies.enemies[i];
      if (
        !victim ||
        !available(victim) ||
        Math.hypot(victim.view.x - x, victim.view.y - y) > radius + victim.spec.radius
      )
        continue;
      enemies.freeze(victim, isBoss(victim.spec.kind) ? 250 : victim.elite ? 600 : 1100, false);
      enemies.hit(victim, damage, zero, 'spell', null, true, null, false, false, 'derived', true);
      if (enemies.combatStopped) return;
    }
  }
}
