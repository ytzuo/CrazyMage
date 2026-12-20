import type Phaser from 'phaser';
import type { Player } from '../entities/Player';
import type { EnemySystem } from '../enemies/EnemySystem';
import type { MapEvents } from './MapEvents';
import { audioFor, DEVICE_CUE } from '../audio/GameAudio.ts';
import { Devices, entered } from './Devices.ts';
import { deviceImage } from './DeviceArt.ts';
import { halfHeight, halfWidth, plumes, prepareVents } from './VentArt.ts';

const preheat = 500,
  duration = 3600,
  cooldown = 18000;
const zero = { x: 0, y: 0 };
const vents = [
  [977, 728, -1],
  [1312, 1096, 1],
  [1940, 414, -1],
  [480, 1440, 1],
];
const chimneys = [0, 5, 3, 10];
const slots = [
  [-126, -54],
  [-54, -54],
  [18, -54],
  [90, -54],
  [-90, 0],
  [-18, 0],
  [54, 0],
  [126, 0],
  [-126, 54],
  [-54, 54],
  [18, 54],
  [90, 54],
];

export class FireVents extends Devices {
  readonly markers;
  private time = 0;
  constructor(scene: Phaser.Scene) {
    super(scene);
    prepareVents(scene);
    this.markers = vents.map(([x, y, side]) => {
      const center = x + side * (halfWidth + 66);
      return {
        x,
        y,
        center,
        side,
        inside: false,
        glyph: 'flame' as const,
        level: 1,
        left: 0,
        nextHit: 0,
        base: deviceImage(this.image(x, y, 'vent-switch')),
        arm: this.image(x, y - 13, 'vent-arm', 6.2).setScale(0.5),
        floor: this.image(center, y, 'vent-grate', 2.7),
        heat: this.image(center, y, 'vent-heat', 2.8).setVisible(false),
        smoke: chimneys.map((i) =>
          this.image(center + slots[i][0], y + slots[i][1], 'vent-smoke', 4.6).setOrigin(0.5, 0.97),
        ),
        flames: slots.map(([dx, dy], i) =>
          this.image(center + dx, y + dy, plumes[i % plumes.length], 5)
            .setOrigin(0.5, 0.88)
            .setFlipX(i % 2 === 0)
            .setVisible(false),
        ),
      };
    });
    this.reset();
  }
  reset() {
    this.time = 0;
    for (const g of this.markers) {
      g.left = g.nextHit = 0;
      g.level = 1;
      g.inside = false;
      g.base.clearTint();
      g.floor.clearTint();
      g.arm.clearTint().setRotation(-g.side * 0.53);
      g.heat.setVisible(false);
      for (const f of g.flames) f.setVisible(false);
      this.smoke(g, 1);
    }
  }
  private smoke(g: FireVents['markers'][number], strength: number) {
    for (let i = 0; i < g.smoke.length; i++) {
      const f = g.smoke[i];
      f.setVisible(strength > 0);
      if (!strength) continue;
      const t = this.still ? 0.45 : (this.time / (1850 + i * 143) + i * 0.38 + g.x * 0.003) % 1;
      const [x, y] = slots[chimneys[i]];
      f.setPosition(g.center + x + 14 * t * Math.sin(6 * t + i), g.y + y - 60 * t)
        .setScale(0.65 + 0.47 * t, 0.55 + 0.56 * t)
        .setFlipX(i % 2 === 0)
        .setAlpha(strength * 0.61 * Math.sin(Math.PI * t));
    }
  }
  update(dt: number, player: Player, enemies: EnemySystem, events: MapEvents) {
    const frame = this.still ? 0 : Math.floor(this.time / 96);
    this.time += dt;
    const next = this.still ? 0 : Math.floor(this.time / 96);
    for (const g of this.markers) {
      const trigger = entered(player.view, g, 48);
      if (events.tide) g.left = Math.min(cooldown, g.left);
      g.left = Math.max(0, g.left - dt);
      if (!g.left && trigger && !events.tide) {
        g.left = cooldown + duration + preheat;
        g.nextHit = 0;
        audioFor(this.scene)?.play('ui_select', { volume: 0.45 });
      }
      const remaining = g.left - cooldown;
      const level = remaining > 0 ? 2 : g.left || events.tide ? 0 : 1;
      if (level !== g.level) {
        if (g.level === 2) for (const f of g.flames) f.setVisible(false);
        g.level = level;
        const tint = level ? 0xffffff : 0x776379;
        g.base.setTint(tint);
        g.arm.setTint(tint);
        g.floor.setTint(level ? 0xffffff : 0x615566);
      }
      const age = duration - remaining;
      const near = Math.max(0, 1 - Math.hypot(g.x - player.view.x, g.y - player.view.y) / 170);
      // Swing toward the grille, remain latched during cooldown, then spring back.
      const pull = this.still
        ? Number(level !== 1)
        : level === 2
          ? Math.min(1, (age + preheat) / 300)
          : events.tide
            ? 1
            : Math.min(1, g.left / 450);
      g.arm.setRotation(g.side * (0.53 - 1.06 * (1 - pull) ** 3));
      const cool = Math.min(1, remaining / 380);
      g.heat
        .setVisible(level > 0)
        .setAlpha(
          level === 1 ? 0.08 + 0.33 * near : level === 2 ? (age < 0 ? 0.4 + 0.6 * (1 + age / preheat) : cool) : 0,
        );
      this.smoke(g, level === 1 ? 1 : level === 2 && age < 0 ? -age / preheat : 0);
      if (level !== 2 || age < 0) continue;
      const rise = this.still ? 1 : Math.min(1, age / 135);
      for (let i = 0; i < g.flames.length; i++) {
        const f = g.flames[i];
        if (next !== frame) f.setTexture(plumes[(next + i) % plumes.length]);
        const wave = this.still ? 0 : age * 0.011 + i * 2.4;
        f.setVisible(true)
          .setScale(1.13 + 0.12 * Math.cos(wave), rise * cool * (1.25 + 0.28 * Math.sin(wave)))
          .setRotation(0.12 * Math.sin(wave * 0.71))
          .setAlpha(0.93 * cool);
      }
      if (age < g.nextHit) continue;
      if (!g.nextHit) audioFor(this.scene)?.play(DEVICE_CUE.foundry, { volume: 0.6, gap: 0.2 });
      g.nextHit += 400;
      if (!this.still) enemies.effects.fieldEmber(g.center, g.y, 110, next);
      const damage = Math.round(23 * (1 + 0.14 * Math.max(0, events.wave - 1)));
      for (let i = enemies.enemies.length - 1; i >= 0; i--) {
        const e = enemies.enemies[i];
        if (!e || e.spawning > 0 || e.burrowed || e.health.dead) continue;
        // Circle vs finite rectangle, including the corners. The lever itself is outside.
        const dx = Math.max(0, Math.abs(e.view.x - g.center) - halfWidth);
        const dy = Math.max(0, Math.abs(e.view.y - g.y) - halfHeight);
        if (dx * dx + dy * dy > e.spec.radius ** 2) continue;
        enemies.hit(e, damage, zero, 'spell', null, true, null, false, false, 'derived', true);
        if (enemies.combatStopped) return;
      }
    }
  }
}
