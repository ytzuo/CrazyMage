import type Phaser from 'phaser';
import type { Player } from '../entities/Player';
import type { EnemySystem } from '../enemies/EnemySystem';
import type { MapEvents } from './MapEvents';
import { audioFor, DEVICE_CUE } from '../audio/GameAudio.ts';
import { bakeCanvasTexture } from '../art/SpriteAtlas.ts';
import { Devices, entered } from './Devices.ts';
import { cut, line, ring } from './Landscape.ts';
import { deviceImage, printDevice, paintShell, part, paintPearl, oval } from './DeviceArt.ts';

const growth = 12000;
const poses = Array.from({ length: 9 }, (_, i) => 'shell-lid-' + i);
const pearls = ['', 'pearl-white', 'pearl-blue', 'pearl-gold'];
const restores = [0, 5, 10, 16];

function prepare(scene: Phaser.Scene) {
  poses.forEach((key, i) => printDevice(scene, key, (c) => paintShell(c, i / 8)));
  for (let i = 1; i <= 3; i++) part(scene, pearls[i], 90, (c) => paintPearl(c, i));
  part(scene, 'pearl-ripple', 162, (c) => {
    ring(c, '#82ffff', 3, 76);
    ring(c, '#abf9ff99', 2, 63);
    for (let i = 0; i < 7; i++) {
      oval(c, 0, 68, 4, 4, '#fffcde');
      c.rotate((2 * Math.PI) / 7);
    }
  });
  bakeCanvasTexture(scene, 'pearl-screen', 184, 184, (c) => {
    c.translate(92, 92);
    ring(c, '#37cbea26', 72, 42);
    ring(c, '#61eeed', 4, 78);
    line(c, '#fff2bc', 4, 'M-62 -29A68 68 0 0 1 -24 -64M23 64A68 68 0 0 0 64 24');
    cut(c, '#eefbf5', 'M-52 49Q-22 75 11 57T61 44Q43 42 16 69T-52 49Z');
  });
}

export class PearlBeds extends Devices {
  readonly markers;
  private screen: Phaser.GameObjects.Image;
  private protection = 0;
  private whale = false;
  private time = 0;
  constructor(scene: Phaser.Scene) {
    super(scene);
    prepare(scene);
    this.screen = this.image(0, 0, 'pearl-screen', 7).setVisible(false);
    this.markers = [
      [1310, 1100],
      [1460, 768],
      [442, 659],
      [1950, 1142],
      [796, 1410],
      [1550, 402],
    ].map(([x, y]) => ({
      x,
      y,
      level: 1,
      glyph: 'pearl' as const,
      inside: false,
      age: growth,
      pose: 6,
      pop: 0,
      flight: 0,
      fromY: y - 33,
      size: 0.42,
      view: deviceImage(this.image(x, y, poses[6])),
      pearl: this.image(x, y - 33, pearls[1], 7).setScale(0.42),
      ripple: this.image(x, y, 'pearl-ripple', 5).setVisible(false),
    }));
  }
  reset() {
    this.whale = false;
    this.time = 0;
    this.protection = 0;
    this.screen.setVisible(false);
    for (const g of this.markers) {
      g.inside = false;
      g.level = 1;
      g.age = growth;
      g.pose = 6;
      g.pop = g.flight = 0;
      g.size = 0.42;
      g.view.setTexture(poses[6]).clearTint();
      g.pearl
        .setTexture(pearls[1])
        .setPosition(g.x, g.y - 33)
        .setVisible(true)
        .setScale(g.size)
        .setDepth(7);
      g.ripple.setVisible(false);
    }
  }
  update(dt: number, player: Player, enemies: EnemySystem, events: MapEvents, healing: number) {
    this.time += dt;
    const advance = this.whale && !events.active;
    this.whale = events.active;
    this.protection = Math.max(0, this.protection - dt);
    for (const g of this.markers) {
      g.flight = Math.max(0, g.flight - dt);
      g.pop = Math.max(0, g.pop - dt);
      g.age = Math.min(3 * growth, g.age + dt + (advance && g.age >= growth ? growth : 0));
      const stage = Math.floor(g.age / growth);
      if (entered(player.view, g) && stage) {
        player.health.heal(restores[stage] * healing);
        if (stage >= 2) enemies.shots.clearWithin(g.x, g.y, 220);
        if (stage === 3) this.protection = 3000;
        enemies.effects.empower(g.x, g.y, 'water');
        audioFor(this.scene)?.play(DEVICE_CUE.temple, { volume: 0.65 });
        g.flight = this.still ? 0 : 420;
        g.fromY = g.pearl.y;
        g.pearl.setTexture(pearls[stage]).setDepth(10.5);
        g.age = 0;
      }
      const level = Math.floor(g.age / growth);
      if (g.level !== level) {
        g.level = level;
        g.pop = level && !this.still ? 420 : 0;
        if (level) g.pearl.setTexture(pearls[level]).setDepth(7);
      }
      const near = Math.max(0, Math.min(1, (190 - Math.hypot(g.x - player.view.x, g.y - player.view.y)) / 140));
      const opened = 6 + Math.round(2 * near);
      const pose = level
        ? opened
        : this.still
          ? 0
          : Math.round(Math.max(8 * g.flight / 420, opened * (1 - (growth - g.age) / 550)));
      if (g.pose !== pose) {
        g.pose = pose;
        g.view.setTexture(poses[pose]).setTint(pose ? 0xffffff : 0x938294);
      }
      g.pearl.setVisible(!!level || g.flight > 0);
      g.ripple.setVisible(g.flight > 0);
      if (level) {
        const bob = this.still ? 0 : Math.sin(this.time * 0.0037 + g.x) * 3;
        const pop = Math.sin((Math.PI * g.pop) / 420);
        g.size = 0.35 + 0.07 * level + 0.08 * near + 0.12 * pop;
        g.pearl.setPosition(g.x, g.y - 31 - 3 * level - 15 * near - bob - 12 * pop).setScale(g.size);
      } else if (g.flight) {
        const t = 1 - g.flight / 420;
        g.ripple.setScale(0.24 + t * 0.63, 0.12 + t * 0.32).setAlpha(1 - t);
        g.pearl
          .setScale(g.size * (1 - t * t))
          .setPosition(
            g.x + (player.view.x - g.x) * t,
            g.fromY + (player.view.y - 20 - g.fromY) * t - 50 * Math.sin(t * Math.PI),
          );
      }
    }
    this.screen.setVisible(this.protection > 0);
    if (this.protection > 0) {
      const { x, y } = player.view;
      this.screen
        .setPosition(x, y)
        .setRotation(this.still ? 0 : this.time * 0.0019)
        .setAlpha(Math.min(1, this.protection / 350));
      enemies.shots.clearWithin(x, y, 78);
    }
  }
}
