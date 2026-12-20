import type Phaser from 'phaser';
import type { Player } from '../entities/Player';
import type { EnemySystem } from '../enemies/EnemySystem';
import { isBoss } from '../enemies/roster.ts';
import { PLAYER } from '../config.ts';
import { audioFor } from '../audio/GameAudio.ts';
import { deviceImage, printDevice, paintGate } from './DeviceArt.ts';
import { Devices, entered } from './Devices.ts';

export class StarGates extends Devices {
  readonly markers;
  constructor(scene: Phaser.Scene) {
    super(scene);
    printDevice(scene, 'gate-moon', (c) => paintGate(c, true));
    printDevice(scene, 'gate-star', (c) => paintGate(c, false));
    this.markers = [
      { glyph: 'moon' as const, x: 982, y: 763 },
      { glyph: 'moon' as const, x: 1662, y: 1021 },
      { glyph: 'star' as const, x: 1328, y: 1088 },
      { glyph: 'star' as const, x: 738, y: 779 },
    ].map(({ x, y, glyph }) => ({
      x,
      y,
      glyph,
      level: 1,
      inside: false,
      left: 0,
      view: deviceImage(this.image(x, y, 'gate-' + glyph)),
    }));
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
