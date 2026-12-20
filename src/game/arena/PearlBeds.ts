import type Phaser from 'phaser';
import type { Player } from '../entities/Player';
import type { EnemySystem } from '../enemies/EnemySystem';
import type { MapEvents } from './MapEvents';
import { audioFor } from '../audio/GameAudio.ts';
import { bakeCanvasTexture } from '../art/SpriteAtlas.ts';
import { Devices, entered } from './Devices.ts';
import { cut, line, relief, ring } from './Landscape.ts';

const growth = 12000;
const restores = [0, 5, 10, 16];

function prepare(scene: Phaser.Scene) {
  for (let stage = 0; stage <= 3; stage++) {
    bakeCanvasTexture(scene, 'shell-' + stage, 136, 136, (c) => {
      c.translate(64, 84);
      const fan = 'M-45 -9Q-70 -33 -43 -45Q-44 -68 -18 -62Q0 -83 19 -62Q43 -67 42 -45Q69 -39 45 -10L24 7H-23Z';
      cut(c, '#152738', 'M-54 0L-40 -17H38L55 -1L31 26H-25Z');
      c.save();
      if (!stage) c.scale(1, 0.32);
      cut(c, '#e89078', fan);
      line(c, '#fff0b8', 4, fan);
      cut(c, '#8b4c65', 'M-45 -16Q0 -38 45 -16L34 10H-30Z');
      line(c, '#b55868', 4, 'M0 -3L-39 -43M0 -4L-17 -59M0 -4L14 -59M0 -4L39 -43');
      c.restore();
      cut(c, '#fed9aa', 'M-49 -5Q-3 13 49 -5L24 20H-25Z');
      cut(c, '#c9746b', 'M-42 1L-25 5L-17 19L-28 15ZM-13 6H-3L-4 20H-10ZM9 6H19L12 20H7ZM29 4L44 0L23 18H19Z');
      if (stage) {
        c.translate(0, -16);
        const r = 7 + stage * 5;
        ring(c, '#33293c', r + 3, r / 2);
        ring(c, ['', '#c8e4eb', '#41bbfe', '#ffbb42'][stage], r, r / 2);
        ring(c, '#fff5c7', 2, r);
        cut(c, '#ffffff', 'M-5 -12L-3 -7L3 -5L-3 -3L-5 3L-7 -3L-12 -5L-7 -7Z');
        if (stage === 3) cut(c, '#ffeb84', 'M28 -37L31 -27L39 -24L31 -21L28 -12L25 -21L17 -24L25 -27Z');
      }
      relief(c, 7, '#402636', '#f9dfae');
    });
  }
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
  constructor(scene: Phaser.Scene) {
    super(scene);
    prepare(scene);
    this.screen = this.image(0, 0, 'pearl-screen', 7).setVisible(false);
    this.markers = [
      [1310, 1100],
      [1460, 768],
      [578, 659],
      [1828, 1142],
      [796, 1410],
      [1550, 402],
    ].map(([x, y]) => ({
      x,
      y,
      level: 1,
      glyph: 'pearl' as const,
      inside: false,
      age: growth,
      view: this.image(x, y, 'shell-1')
        .setOrigin(64 / 136, 84 / 136)
        .setScale(0.79),
    }));
  }
  reset() {
    this.whale = false;
    this.protection = 0;
    this.screen.setVisible(false);
    for (const g of this.markers) {
      g.inside = false;
      g.level = 1;
      g.age = growth;
      g.view.setTexture('shell-1');
    }
  }
  update(dt: number, player: Player, enemies: EnemySystem, events: MapEvents, healing: number) {
    const advance = this.whale && !events.active;
    this.whale = events.active;
    this.protection = Math.max(0, this.protection - dt);
    for (const g of this.markers) {
      g.age = Math.min(3 * growth, g.age + dt + (advance && g.age >= growth ? growth : 0));
      const stage = Math.floor(g.age / growth);
      if (entered(player.view, g) && stage) {
        player.health.heal(restores[stage] * healing);
        if (stage >= 2) enemies.shots.clearWithin(g.x, g.y, 220);
        if (stage === 3) this.protection = 3000;
        enemies.effects.empower(g.x, g.y, 'water');
        audioFor(this.scene)?.play('water_impact_01', { volume: 0.65 });
        g.age = 0;
      }
      const level = Math.floor(g.age / growth);
      if (g.level !== level) {
        g.level = level;
        g.view.setTexture('shell-' + level);
      }
    }
    this.screen.setVisible(this.protection > 0);
    if (this.protection > 0) {
      const { x, y } = player.view;
      this.screen.setPosition(x, y).setAlpha(Math.min(1, this.protection / 350));
      enemies.shots.clearWithin(x, y, 78);
    }
  }
}
