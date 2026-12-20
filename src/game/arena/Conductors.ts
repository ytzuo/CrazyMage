import type Phaser from 'phaser';
import type { Player } from '../entities/Player';
import type { EnemySystem } from '../enemies/EnemySystem';
import type { MapEvents } from './MapEvents';
import type { Point2D } from './maps';
import { STRIKE } from './eventArt.ts';
import { isBoss } from '../enemies/roster.ts';
import { audioFor } from '../audio/GameAudio.ts';
import { segmentCircleHit } from '../combat/collision.ts';
import { bakeCanvasTexture } from '../art/SpriteAtlas.ts';
import { Devices, entered, type DeviceMarker } from './Devices.ts';
import { line } from './Landscape.ts';
import { deviceImage, printDevice, paintRod, paintCharge } from './DeviceArt.ts';

const zero = { x: 0, y: 0 };
const socketPoints = [
  [908, 774],
  [1492, 774],
  [1308, 1094],
  [680, 1395],
  [1720, 1395],
  [1200, 264],
];
function prepare(scene: Phaser.Scene) {
  printDevice(scene, 'storm-rod', paintRod);
  bakeCanvasTexture(scene, 'storm-ball', 80, 80, paintCharge);
  bakeCanvasTexture(scene, 'storm-wire', 512, 48, (c) => {
    const bolt = 'M0 24L45 18L86 29L122 15L111 27L177 19L220 31L292 18L307 26L375 14L363 27L426 20L455 29L512 24';
    line(c, '#6655ec88', 16, bolt);
    line(c, '#9cafff', 7, bolt);
    line(c, '#fffbd8', 3, bolt);
  });
}
interface Rod extends DeviceMarker {
  inside: boolean;
  cooldown: number;
  view: Phaser.GameObjects.Image;
  charge: Phaser.GameObjects.Image;
}
export class Conductors extends Devices {
  readonly markers: Rod[];
  private readonly nodes: Rod[] = [];
  private readonly wires: Phaser.GameObjects.Image[];
  private remaining = 0;
  private time = 0;
  constructor(scene: Phaser.Scene) {
    super(scene);
    prepare(scene);
    this.markers = socketPoints.map(([x, y]) => ({
      x,
      y,
      level: 1,
      inside: false,
      cooldown: 0,
      glyph: 'bolt',
      view: deviceImage(this.image(x, y, 'storm-rod')),
      charge: this.image(x, y - 81, 'storm-ball', 7).setScale(0.88),
    }));
    this.wires = Array.from({ length: 3 }, () =>
      this.image(0, 0, 'storm-wire', 5).setOrigin(0, 0.5).setVisible(false),
    );
  }
  reset() {
    this.time = this.remaining = 0;
    this.nodes.length = 0;
    for (const w of this.wires) w.setVisible(false);
    for (const r of this.markers) {
      r.inside = false;
      r.cooldown = 0;
      r.level = 1;
      r.view.clearTint();
      r.charge.setVisible(true).setScale(0.88);
    }
  }
  private connect(r: Rod) {
    if (r.level !== 1 || this.nodes.length === 3) return;
    this.nodes.push(r);
    r.level = 2;
    r.charge.setScale(1.26);
    audioFor(this.scene)?.play('lightning_impact_01', { volume: 0.52, gap: 0.12 });
    this.remaining = this.nodes.length === 1 ? 8000 : 5000;
    if (this.nodes.length === 1) return;
    for (let i = 0; i < this.nodes.length; i++) {
      const a = this.nodes[i],
        b = this.nodes[(i + 1) % this.nodes.length];
      const dx = b.x - a.x,
        dy = b.y - a.y;
      this.wires[i]
        .setPosition(a.x, a.y)
        .setRotation(Math.atan2(dy, dx))
        .setDisplaySize(Math.hypot(dx, dy), 40)
        .setVisible(true);
      if (this.nodes.length === 2) break;
    }
  }
  strike(points: readonly Point2D[]) {
    for (const r of this.markers) {
      if (!points.some((p) => Math.hypot(p.x - r.x, p.y - r.y) <= STRIKE + 28)) continue;
      if (r.cooldown > 0) {
        r.cooldown = 0;
        r.level = 1;
        r.view.clearTint();
        r.charge.setVisible(true);
      }
      this.connect(r);
    }
  }
  update(dt: number, player: Player, enemies: EnemySystem, events: MapEvents) {
    this.time += dt;
    this.remaining = Math.max(0, this.remaining - dt);
    if (!this.remaining && this.nodes.length) {
      for (const r of this.nodes) {
        r.level = 0;
        r.cooldown = this.nodes.length === 1 ? 3000 : 13000;
        r.charge.setVisible(false).setScale(0.88);
        r.view.setTint(0x757287);
      }
      this.nodes.length = 0;
      for (const w of this.wires) w.setVisible(false);
    }
    for (const r of this.markers) {
      if (r.cooldown > 0) {
        r.cooldown = Math.max(0, r.cooldown - dt);
        if (!r.cooldown) {
          r.level = 1;
          r.view.clearTint();
          r.charge.setVisible(true);
        }
      }
      if (entered(player.view, r, 48)) this.connect(r);
    }
    const count = this.nodes.length === 3 ? 3 : this.nodes.length === 2 ? 1 : 0;
    if (!count) return;
    const alpha = Math.min(1, this.remaining / 450) * (0.87 + 0.12 * Math.sin(this.time * 0.023));
    for (let i = 0; i < count; i++) this.wires[i].setAlpha(alpha);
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
