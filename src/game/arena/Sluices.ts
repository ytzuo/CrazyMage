import type Phaser from 'phaser';
import type { Player } from '../entities/Player';
import type { EnemySystem } from '../enemies/EnemySystem';
import type { MapEvents } from './MapEvents';
import { audioFor } from '../audio/GameAudio.ts';
import { bakeCanvasTexture } from '../art/SpriteAtlas.ts';
import { Devices, entered } from './Devices.ts';
import { cut, line, relief } from './Landscape.ts';

const length = 540,
  width = 104,
  warning = 700,
  duration = 3600,
  cooldown = 18000;
const zero = { x: 0, y: 0 };

function prepare(scene: Phaser.Scene) {
  bakeCanvasTexture(scene, 'sluice-bed', length, 136, (c) => {
    cut(c, '#241920', 'M0 0H540V136H0Z');
    cut(c, '#462428', 'M0 30H540V117H0Z');
    line(c, '#905746', 6, 'M0 4H540M0 122H540');
    line(c, '#512e2b', 9, 'M0 11H540M0 131H540');
    for (let x = 13; x < length; x += 52) {
      line(c, '#825344', 4, `M${x} 5v7m0 116v5`);
      line(c, '#2e1c22', 4, `M${x} 15l-9 13`);
    }
    for (let x = 45; x < length; x += 98) {
      line(c, '#975038', 6, `M${x} 46l-19 22l19 22`);
    }
  });
  bakeCanvasTexture(scene, 'sluice-flow', length, width, (c) => {
    c.fillStyle = '#cd4620';
    c.fillRect(0, 0, length, width);
    cut(c, '#ff922c', 'M0 20L140 10L91 22L244 18L318 4L462 9L540 0V92L395 85L443 95L233 78L108 98L0 86Z');
    cut(c, '#ffd563', 'M0 57L192 30L103 54L324 39L307 53L540 25V49L258 65L286 51L75 75Z');
    for (let x = 50; x < length; x += 98) line(c, '#fff0a2', 5, `M${x} 27l-30 25l30 25`);
  });
  bakeCanvasTexture(scene, 'sluice-handle', 100, 112, (c) => {
    cut(c, '#201522', 'M6 63L22 43H72L86 62V88H7Z');
    cut(c, '#995236', 'M10 62L25 47H68L82 62L66 76H24Z');
    cut(c, '#33232c', 'M19 61L31 53H62L70 61L57 68H30Z');
    line(c, '#201522', 15, 'M45 61L58 20');
    line(c, '#ffc675', 7, 'M45 61L58 20');
    cut(c, '#fff6c7', 'M32 7H81V30H32Z');
    cut(c, '#f96622', 'M35 12H78V27H35Z');
    line(c, '#ffd67a', 4, 'M43 12V27M69 12V27');
    relief(c, 5, '#130f1e', '#df9b54');
  });
  bakeCanvasTexture(scene, 'sluice-grate', 92, 168, (c) => {
    cut(c, '#231a24', 'M6 12H70V142H6Z');
    cut(c, '#95533e', 'M11 17H65V136H11Z');
    cut(c, '#391e23', 'M19 23H60V128H19Z');
    line(c, '#f6893d', 6, 'M29 32V118M45 32V118');
    line(c, '#281b27', 9, 'M13 54H67M13 98H67');
    relief(c, 11, '#221822', '#d5874a');
  });
}

// Each handle sits at the downstream end. The animating front and damage use the same length.
export class Sluices extends Devices {
  readonly markers;
  constructor(scene: Phaser.Scene) {
    super(scene);
    prepare(scene);
    this.markers = [-1, 1].flatMap((side) =>
      [-1, 1].map((row) => {
        const x = 1200 + side * 112,
          y = 900 + row * 227;
        const center = x + side * (length / 2 + 44);
        this.image(center, y, 'sluice-bed', 1.6).setFlipX(side < 0);
        const flow = this.image(x + side * (length + 44), y, 'sluice-flow', 3.5)
          .setOrigin(side < 0 ? 0 : 1, 0.5)
          .setFlipX(side < 0);
        this.image(x + side * (length + 68), y, 'sluice-grate', 5);
        const handle = this.image(x, y - 8, 'sluice-handle');
        return { x, y, side, flow, handle, glyph: 'lever' as const, level: 1, inside: false, left: 0, tick: 0 };
      }),
    );
    this.reset();
  }
  reset() {
    for (const g of this.markers) {
      g.level = 1;
      g.left = g.tick = 0;
      g.inside = false;
      g.handle.clearTint().setFlipX(false);
      g.flow.setVisible(false);
    }
  }
  update(dt: number, player: Player, enemies: EnemySystem, events: MapEvents) {
    for (const g of this.markers) {
      const trigger = entered(player.view, g);
      if (events.tide) {
        // Close active channels during the global flood. Cooldowns still progress.
        g.left = Math.max(0, Math.min(g.left, cooldown) - dt);
        g.level = 0;
        g.flow.setVisible(false);
        g.handle.setTint(0x756377);
        continue;
      }
      g.left = Math.max(0, g.left - dt);
      if (!g.left && trigger) {
        g.left = warning + duration + cooldown;
        g.tick = 0;
        audioFor(this.scene)?.play('fire_embers', { volume: 0.6, gap: 0.2 });
      }
      const remaining = g.left - cooldown;
      const firing = remaining > 0 && remaining <= duration;
      g.level = remaining > 0 ? 2 : g.left ? 0 : 1;
      g.handle.setFlipX(g.left > 0).setTint(g.level === 0 ? 0x756377 : 0xffffff);
      g.flow.setVisible(remaining > 0);
      if (remaining <= 0) continue;
      const age = duration - remaining;
      const reach = firing ? length * Math.min(1, age / 450) : length;
      g.flow
        .setDisplaySize(reach, width)
        .setAlpha(firing ? 0.81 + 0.08 * Math.sin(age * 0.015) : 0.25 + 0.16 * Math.cos(age * 0.024));
      if (!firing) continue;
      g.tick -= dt;
      if (g.tick > 0) continue;
      g.tick += 400;
      const damage = Math.round(23 * (1 + 0.14 * Math.max(0, events.wave - 1)));
      for (const enemy of [...enemies.enemies]) {
        if (enemy.spawning > 0 || enemy.burrowed || enemy.health.dead) continue;
        const dx = (g.flow.x - enemy.view.x) * g.side;
        const r = enemy.spec.radius;
        if (dx < -r || dx > reach + r || Math.abs(enemy.view.y - g.y) > width / 2 + r) continue;
        enemies.hit(enemy, damage, zero, 'spell', null, true, null, false, false, 'derived', true);
        if (enemies.combatStopped) return;
      }
    }
  }
}
