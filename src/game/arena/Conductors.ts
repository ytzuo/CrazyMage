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
import { cut, line, relief, ring } from './Landscape.ts';

const zero = { x: 0, y: 0 };
const socketPoints = [
  [908, 774],
  [1492, 774],
  [1308, 1094],
  [680, 1316],
  [1720, 1316],
  [1200, 264],
];
function prepare(scene: Phaser.Scene) {
  bakeCanvasTexture(scene, 'storm-rod', 108, 154, (c) => {
    c.translate(50, 110);
    cut(
      c,
      '#171628',
      'M-40 9L-29 -11L-17 -17V-58L-33 -83L-31 -99L-9 -79L0 -105L10 -79L32 -99L34 -83L17 -58V-17L31 -11L41 9L0 25Z',
    );
    cut(c, '#685393', 'M-35 5L-26 -9L0 -15L27 -8L35 5L0 18Z');
    cut(c, '#b299dc', 'M-35 5L-26 -9L0 -15V18Z');
    cut(c, '#352552', 'M-18 -4L-10 -64H12L19 -4L0 5Z');
    cut(c, '#e5af65', 'M-13 -59L-27 -84L-3 -69L0 -91L7 -69L29 -84L13 -59Z');
    line(c, '#fad994', 4, 'M-17 -55H17M-17 -12L0 -6L17 -12');
    cut(c, '#b6f2ff', 'M4 -50L-12 -28H-2L-6 -12L12 -36H2Z');
    relief(c, 7, '#1d142a', '#d5c5fd');
  });
  bakeCanvasTexture(scene, 'storm-ball', 64, 64, (c) => {
    c.translate(32, 32);
    ring(c, '#86afff66', 16, 17);
    ring(c, '#67dbff', 16, 9);
    ring(c, '#fff9d4', 10, 5);
    cut(c, '#fff6c5', 'M0 -31L6 -7L32 0L6 5L0 31L-6 6L-32 0L-6 -6Z');
  });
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
      view: this.image(x, y, 'storm-rod')
        .setOrigin(50 / 108, 110 / 154)
        .setScale(0.82),
      charge: this.image(x, y - 60, 'storm-ball', 7).setScale(0.42),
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
      r.charge.setVisible(true).setScale(0.42);
    }
  }
  private connect(r: Rod) {
    if (r.level !== 1 || this.nodes.length === 3) return;
    this.nodes.push(r);
    r.level = 2;
    r.charge.setScale(0.92);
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
        r.charge.setVisible(false).setScale(0.42);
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
