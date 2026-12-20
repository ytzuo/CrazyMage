import type Phaser from 'phaser';
import type { Player } from '../entities/Player';
import type { EnemySystem } from '../enemies/EnemySystem';
import type { MapEvents } from './MapEvents';
import type { Point2D } from './maps';
import { STRIKE } from './eventArt.ts';
import { isBoss } from '../enemies/roster.ts';
import { audioFor, DEVICE_CUE } from '../audio/GameAudio.ts';
import { segmentCircleHit } from '../combat/collision.ts';
import { prepareConductors, arcs, sparks } from './ConductorArt.ts';
import { Devices, entered, type DeviceMarker } from './Devices.ts';
import { deviceImage } from './DeviceArt.ts';

const zero = { x: 0, y: 0 };
const socketPoints = [
  [908, 774],
  [1492, 774],
  [1308, 1094],
  [680, 1395],
  [1720, 1395],
  [1200, 264],
];
interface Rod extends DeviceMarker {
  inside: boolean;
  cooldown: number;
  view: Phaser.GameObjects.Image;
  charge: Phaser.GameObjects.Image;
  left: Phaser.GameObjects.Image;
  right: Phaser.GameObjects.Image;
  spark: Phaser.GameObjects.Image;
  open: number;
  activated: number;
}
export class Conductors extends Devices {
  readonly markers: Rod[];
  private readonly nodes: Rod[] = [];
  private readonly wires: Phaser.GameObjects.Image[];
  private readonly pulses: Phaser.GameObjects.Image[];
  private remaining = 0;
  private time = 0;
  constructor(scene: Phaser.Scene) {
    super(scene);
    prepareConductors(scene);
    this.markers = socketPoints.map(([x, y]) => ({
      x,
      y,
      level: 1,
      inside: false,
      cooldown: 0,
      glyph: 'bolt',
      view: deviceImage(this.image(x, y, 'storm-rod')),
      charge: this.image(x, y - 81, 'storm-ball', 7).setScale(0.52),
      left: this.image(x - 17, y - 40, 'storm-claw', 6.1)
        .setScale(0.5)
        .setFlipX(true),
      right: this.image(x + 17, y - 40, 'storm-claw', 6.1).setScale(0.5),
      spark: this.image(x, y, sparks[0], 6.3)
        .setOrigin(0.5, 122 / 148)
        .setVisible(false),
      open: 0,
      activated: 0,
    }));
    this.wires = Array.from({ length: 3 }, () => this.image(0, 0, arcs[0], 5).setOrigin(0, 0.5).setVisible(false));
    this.pulses = Array.from({ length: 3 }, () =>
      this.image(0, 0, 'storm-pulse', 5.1).setScale(0.65).setVisible(false),
    );
  }
  private disconnect() {
    this.nodes.length = 0;
    for (const w of this.wires) w.setVisible(false);
    for (const pulse of this.pulses) pulse.setVisible(false);
  }
  reset() {
    this.time = this.remaining = 0;
    this.disconnect();
    for (const r of this.markers) {
      r.inside = false;
      r.cooldown = 0;
      r.level = 1;
      r.view.clearTint();
      r.open = r.activated = 0;
      r.left.clearTint().setRotation(0);
      r.right.clearTint().setRotation(0);
      r.charge
        .setVisible(true)
        .setScale(0.52)
        .setY(r.y - 81);
      r.spark.setVisible(false);
    }
  }
  private connect(r: Rod) {
    if (r.level !== 1 || this.nodes.length === 3) return;
    this.nodes.push(r);
    r.level = 2;
    r.activated = this.time;
    audioFor(this.scene)?.play(DEVICE_CUE.sanctum, { volume: 0.52, gap: 0.12 });
    this.remaining = this.nodes.length === 1 ? 8000 : 5000;
    if (this.nodes.length === 1) return;
    for (let i = 0; i < this.nodes.length; i++) {
      const a = this.nodes[i],
        b = this.nodes[(i + 1) % this.nodes.length];
      const dx = b.x - a.x,
        dy = b.y - a.y;
      this.pulses[i].setRotation(Math.atan2(dy, dx));
      this.wires[i]
        .setPosition(a.x, a.y)
        .setRotation(Math.atan2(dy, dx))
        .setDisplaySize(Math.hypot(dx, dy), 40)
        .setVisible(true);
      if (this.nodes.length === 2) break;
    }
  }
  private setCooldown(r: Rod, ms: number) {
    r.cooldown = ms;
    r.level = ms ? 0 : 1;
    const tint = ms ? 0x686587 : 0xffffff;
    r.left.setTint(tint);
    r.right.setTint(tint);
    r.view.setTint(tint);
    r.charge.setVisible(!ms);
  }
  strike(points: readonly Point2D[]) {
    for (const r of this.markers) {
      if (!points.some((p) => Math.hypot(p.x - r.x, p.y - r.y) <= STRIKE + 28)) continue;
      if (r.cooldown > 0) this.setCooldown(r, 0);
      this.connect(r);
    }
  }
  private animate(r: Rod, player: Player, dt: number, frame: number) {
    const charged = r.level === 2;
    const near = Math.max(0, 1 - Math.hypot(r.x - player.view.x, r.y - player.view.y) / 185);
    const goal = charged ? 1 : r.level === 0 ? -1 : near * 0.6;
    r.open = this.still ? goal : r.open + (goal - r.open) * Math.min(1, dt / 85);
    r.left.setRotation(-r.open * 0.34);
    r.right.setRotation(r.open * 0.34);
    r.spark.setVisible(charged);
    if (!r.level) return;
    const t = this.still ? 0 : Math.sin(this.time * (charged ? 0.009 : 0.0036) + r.x);
    const burst = charged && !this.still ? Math.max(0, 1 - (this.time - r.activated) / 330) : 0;
    const lift = Math.max(0, r.open);
    r.charge
      .setY(r.y - 81 - 20 * lift - 3 * t - 7 * burst)
      .setScale(0.52 + 0.16 * lift + 0.12 * burst + 0.018 * t);
    if (charged) {
      if (frame >= 0) r.spark.setTexture(sparks[frame]);
      r.spark.setAlpha(Math.min(1, this.remaining / 600) * (0.86 + 0.14 * t));
    }
  }
  update(dt: number, player: Player, enemies: EnemySystem, events: MapEvents) {
    const before = Math.floor(this.time / 92);
    this.time += dt;
    const after = Math.floor(this.time / 92);
    const frame = this.still || before === after ? -1 : after % arcs.length;
    this.remaining = Math.max(0, this.remaining - dt);
    if (!this.remaining && this.nodes.length) {
      for (const r of this.nodes) {
        this.setCooldown(r, this.nodes.length === 1 ? 3000 : 13000);
      }
      this.disconnect();
    }
    for (const r of this.markers) {
      if (r.cooldown > 0) {
        r.cooldown = Math.max(0, r.cooldown - dt);
        if (!r.cooldown) this.setCooldown(r, 0);
      }
      if (entered(player.view, r, 48)) this.connect(r);
      this.animate(r, player, dt, frame);
    }
    const count = this.nodes.length === 3 ? 3 : this.nodes.length === 2 ? 1 : 0;
    if (!count) return;
    const alpha = Math.min(1, this.remaining / 450);
    for (let i = 0; i < count; i++) {
      const a = this.nodes[i],
        b = this.nodes[(i + 1) % this.nodes.length];
      const w = this.wires[i];
      if (frame >= 0) w.setTexture(arcs[(frame + i) % arcs.length]);
      w.setAlpha(alpha);
      if (!this.still) {
        const t = ((5000 - this.remaining) / 720 + i / 3) % 1;
        this.pulses[i]
          .setVisible(true)
          .setPosition(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)
          .setAlpha(alpha);
      }
    }
    // Use a shared hit interval at triangle corners. Damage can remove an enemy or append children.
    for (let j = enemies.enemies.length - 1; j >= 0; j--) {
      const e = enemies.enemies[j];
      if (!e || e.spawning > 0 || e.burrowed || e.health.dead || (e.nextGridHit ?? 0) > this.time) continue;
      for (let i = 0; i < count; i++) {
        const a = this.nodes[i],
          b = this.nodes[(i + 1) % this.nodes.length];
        if (segmentCircleHit(a.x, a.y, b.x, b.y, e.view.x, e.view.y, e.spec.radius + 12) === null) continue;
        e.nextGridHit = this.time + 500;
        if (!isBoss(e.spec.kind)) e.shockMs = e.elite ? 100 : 200;
        enemies.hit(
          e,
          Math.round(24 * (1 + 0.14 * Math.max(0, events.wave - 1))),
          zero,
          'spell',
          null,
          true,
          null,
          false,
          false,
          'derived',
          true,
        );
        if (enemies.combatStopped) return;
        break;
      }
    }
  }
}
