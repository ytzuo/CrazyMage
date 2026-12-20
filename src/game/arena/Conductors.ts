import type Phaser from 'phaser';
import type { Player } from '../entities/Player';
import type { EnemySystem } from '../enemies/EnemySystem';
import type { MapEvents } from './MapEvents';
import type { Point2D } from './maps';
import { STRIKE } from './eventArt.ts';
import { isBoss } from '../enemies/roster.ts';
import { audioFor, DEVICE_CUE } from '../audio/GameAudio.ts';
import { segmentCircleHit } from '../combat/collision.ts';
import { prepareConductors, arcs, stones } from './ConductorArt.ts';
import { Devices, entered, type DeviceMarker } from './Devices.ts';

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
  lift: number;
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
    this.markers = socketPoints.map(([x, y]) => {
      this.image(x, y, 'storm-socket').setScale(0.5);
      return {
        x,
        y,
        level: 1,
        inside: false,
        cooldown: 0,
        glyph: 'bolt',
        view: this.image(x, y - 50, stones[1], 6.1).setScale(0.5),
        lift: 0,
        activated: 0,
      };
    });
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
      r.lift = r.activated = 0;
      r.view
        .setTexture(stones[1])
        .clearTint()
        .setY(r.y - 50);
    }
  }
  private connect(r: Rod) {
    if (r.level !== 1 || this.nodes.length === 3) return;
    this.nodes.push(r);
    r.level = 2;
    r.view.setTexture(stones[2]);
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
    r.view.setTexture(stones[r.level]).setTint(ms ? 0x8986a5 : 0xffffff);
  }
  strike(points: readonly Point2D[]) {
    for (const r of this.markers) {
      if (!points.some((p) => Math.hypot(p.x - r.x, p.y - r.y) <= STRIKE + 28)) continue;
      if (r.cooldown > 0) this.setCooldown(r, 0);
      this.connect(r);
    }
  }
  private animate(r: Rod, player: Player, dt: number) {
    const charged = r.level === 2;
    const near = r.level === 1 ? Math.max(0, 1 - Math.hypot(r.x - player.view.x, r.y - player.view.y) / 165) : 0;
    const goal = charged ? 14 : near * 5;
    r.lift = this.still ? goal : r.lift + (goal - r.lift) * Math.min(1, dt / 85);
    if (Math.abs(r.lift - goal) < 0.05) r.lift = goal;
    const age = this.time - r.activated;
    const rise =
      charged && !this.still
        ? 1.5 * Math.sin(age * 0.005) + (age < 330 ? 4 * Math.sin((Math.PI * age) / 330) : 0)
        : 0;
    r.view.setY(r.y - 50 - r.lift - rise);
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
      this.animate(r, player, dt);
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
