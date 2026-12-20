import type Phaser from 'phaser';
import type { Player } from '../entities/Player';
import type { EnemySystem } from '../enemies/EnemySystem';
import { isBoss } from '../enemies/roster.ts';
import { PLAYER } from '../config.ts';
import { audioFor } from '../audio/GameAudio.ts';
import { bakeCanvasTexture } from '../art/SpriteAtlas.ts';
import { Devices, entered } from './Devices.ts';
import { cut, line, relief } from './Landscape.ts';

function prepare(scene: Phaser.Scene) {
  for (const glyph of ['moon', 'star']) {
    bakeCanvasTexture(scene, 'gate-' + glyph, 136, 156, (c) => {
      c.translate(66, 107);
      cut(c, '#16213b', 'M-56 7L-42 -18V-57A42 42 0 0 1 42 -57V-18L56 7L29 25H-29Z');
      cut(c, '#245383', 'M-32 -5V-55A32 32 0 0 1 32 -55V-5Q0 14 -32 -5Z');
      cut(c, '#4087ab', 'M-29 0Q-45 -73 22 -78Q-19 -67 -7 7Z');
      line(c, '#fad38a', 6, 'M-42 0V-57A42 42 0 0 1 42 -57V0M-51 7L-26 20H27L51 7');
      line(c, '#ecfaff', 3, 'M-34 -10V-55A34 34 0 0 1 34 -55V-10');
      cut(c, '#8cd7f6', 'M-46 4L-25 -5H25L46 4L25 16H-25Z');
      cut(c, '#e6fcff', 'M-50 -39L-42 -63L-33 -39L-42 -12ZM50 -39L42 -63L33 -39L42 -12Z');
      if (glyph === 'moon') cut(c, '#fff4bd', 'M6 -71A22 22 0 1 0 20 -39A21 21 0 0 1 6 -71Z');
      else cut(c, '#fff4bd', 'M0 -76L7 -56L25 -49L7 -42L0 -21L-7 -42L-25 -49L-7 -56Z');
      relief(c, 9, '#18243b', '#99e9ff');
    });
  }
}

export class StarGates extends Devices {
  readonly markers;
  constructor(scene: Phaser.Scene) {
    super(scene);
    prepare(scene);
    this.markers = [-1, 1].flatMap((side) => {
      const glyph = side < 0 ? ('moon' as const) : ('star' as const);
      return [
        [1200 + side * (side < 0 ? 218 : 128), 900 + side * (side < 0 ? 137 : 188)],
        [1200 - side * 462, 900 - side * 121],
      ].map(([x, y]) => ({
        x,
        y,
        glyph,
        level: 1,
        inside: false,
        left: 0,
        view: this.image(x, y, 'gate-' + glyph)
          .setOrigin(66 / 136, 107 / 156)
          .setScale(0.84),
      }));
    });
  }
  reset() {
    for (const g of this.markers) {
      g.inside = false;
      g.level = 1;
      g.left = 0;
      g.view.clearTint().setAlpha(1);
    }
  }
  update(dt: number, player: Player, enemies: EnemySystem) {
    for (const g of this.markers) g.left = Math.max(0, g.left - dt);
    for (let i = 0; i < this.markers.length; i++) {
      const gate = this.markers[i],
        exit = this.markers[i ^ 1];
      if (!entered(player.view, gate, 34) || gate.left || !player.moving || player.invulnerable) continue;
      // Teleport across anvils, never into one. A blocked exit does not spend the pair.
      if (player.movementBlockers.some((b) => Math.hypot(exit.x - b.x, exit.y - b.y) < PLAYER.radius + b.radius))
        continue;
      gate.left = exit.left = 16000;
      exit.inside = true;
      player.view.setPosition(exit.x, exit.y);
      player.health.protect(1000);
      this.scene.cameras.main.centerOn(exit.x, exit.y);
      for (const e of enemies.enemies) {
        if (e.spawning > 0 || e.burrowed || e.health.dead) continue;
        if (Math.hypot(e.view.x - gate.x, e.view.y - gate.y) <= 205 + e.spec.radius)
          enemies.freeze(e, isBoss(e.spec.kind) ? 550 : e.elite ? 1000 : 1800, false);
      }
      enemies.effects.skillBurst(gate.x, gate.y, 'ice', 205);
      enemies.effects.empower(exit.x, exit.y, 'ice');
      audioFor(this.scene)?.play('ice_impact_01', { volume: 0.6 });
      break;
    }
    for (let i = 0; i < this.markers.length; i++) {
      const g = this.markers[i],
        source = this.markers[i ^ 1];
      const level = g.left ? 0 : Math.hypot(player.view.x - source.x, player.view.y - source.y) < 164 ? 2 : 1;
      if (g.level === level) continue;
      g.level = level;
      g.view.setTint(level === 0 ? 0x606486 : 0xffffff).setAlpha(level === 0 ? 0.7 : 1);
      if (level === 2) enemies.effects.empower(g.x, g.y, 'ice');
    }
  }
}
