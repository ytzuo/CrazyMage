import type Phaser from 'phaser';
import type { Player } from '../entities/Player';
import type { EnemySystem } from '../enemies/EnemySystem';
import type { MapEvents } from './MapEvents';
import { audioFor } from '../audio/GameAudio.ts';
import { bakeCanvasTexture } from '../art/SpriteAtlas.ts';
import { Devices, entered } from './Devices.ts';
import { cut, line, ring } from './Landscape.ts';
import { deviceImage, printDevice, paintShell } from './DeviceArt.ts';

const growth = 12000;
const restores = [0, 5, 10, 16];

function prepare(scene: Phaser.Scene) {
  for (let stage = 0; stage <= 3; stage++) {
    printDevice(scene, 'shell-' + stage, (c) => paintShell(c, stage));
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
      view: deviceImage(this.image(x, y, 'shell-1')),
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
