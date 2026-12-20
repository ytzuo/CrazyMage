import type Phaser from 'phaser';
import type { Player } from '../entities/Player';
import type { EnemySystem } from '../enemies/EnemySystem';
import type { MapEvents } from './MapEvents';
import { audioFor } from '../audio/GameAudio.ts';
import { bakeCanvasTexture } from '../art/SpriteAtlas.ts';
import { drawFlameTongue, prepareGroundFireTextures, SPELL_VARIANTS } from '../art/SpellTextures.ts';
import { Devices, entered } from './Devices.ts';
import { line, ring } from './Landscape.ts';
import { deviceImage, printDevice, shade, oval, shape, glow, gold, cream, ink } from './DeviceArt.ts';

const radius = 190,
  preheat = 500,
  duration = 3600,
  cooldown = 18000;
const zero = { x: 0, y: 0 };
// Stagger the jets across the entire hearth, keeping the model and player's feet readable.
const jets = [
  [-85, -117, 1],
  [30, -141, 0.9],
  [119, -80, 1.27],
  [-143, -48, 1.14],
  [-66, -31, 0.78],
  [68, -36, 0.8],
  [150, 27, 0.96],
  [-125, 61, 1.2],
  [-42, 92, 1.04],
  [71, 76, 1.18],
  [15, 152, 0.98],
  [108, 118, 0.72],
];
const frames = Array.from({ length: SPELL_VARIANTS.fireTongue }, (_, i) => 'fire-tongue-' + i);

const plumes = frames.map((_, i) => 'vent-plume-' + i);

function prepare(scene: Phaser.Scene) {
  prepareGroundFireTextures(scene);
  // Bake side licks into the same sprite, retaining a single image per jet.
  plumes.forEach((key, i) =>
    bakeCanvasTexture(scene, key, 100, 96, (c) => {
      for (const side of [-1, 1]) {
        c.save();
        c.translate(50 + side * 17, 82);
        c.rotate(side * 0.27);
        c.scale(0.56, 0.44 + 0.16 * Math.sin(i + side));
        c.translate(-32, -84);
        drawFlameTongue(c, i + side + 2);
        c.restore();
      }
      c.translate(18, 0);
      drawFlameTongue(c, i);
    }),
  );
  printDevice(scene, 'vent-forge', (c) => {
    const iron = shade(c, -47, 0, 90, 0, '#38263a', '#835056', '#432937', '#291e30');
    const brass = shade(c, -49, 0, 98, 0, '#a15029', '#ffe098', '#de7733', '#863326', '#f39141');
    shape(c, iron, 'M-52 -8L-39 -27H39L52 -8V12L30 25H-29L-52 12Z', 4);
    line(c, '#db7032', 4, 'M-48 6L-27 17H27L48 6');
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      shape(c, brass, 'M26 -18L37 -49L32 -61L56 -72L61 -56L54 -24L39 -6Z');
      line(c, cream, 3, 'M37 -56L54 -64M48 -49L45 -31');
      oval(c, 44, -66, 16, 7, ink);
      oval(c, 44, -66, 11, 4, '#fd7629');
      shape(c, brass, 'M29 3L43 -11L55 -1L51 14L35 23Z');
      oval(c, 44, 6, 4, 4, ink);
      oval(c, 43, 5, 2, 2, cream);
      c.restore();
    }
    shape(c, iron, 'M-38 -51Q0 -70 38 -51L41 -10Q35 16 0 15Q-37 15 -41 -10Z', 4);
    shape(c, brass, 'M-42 -61H42V-46Q0 -25 -42 -46Z');
    oval(c, 0, -61, 44, 17, ink);
    oval(c, 0, -61, 41, 14, brass);
    oval(c, 0, -61, 33, 10, '#631e24');
    oval(c, 0, -59, 28, 7, '#ff8d24');
    line(c, cream, 3, 'M-38 -62Q-31 -73 -4 -73');
    shape(c, brass, 'M-31 4V-11C-31 -46 31 -46 31 -11V4Q0 14 -31 4Z');
    shape(
      c,
      shade(c, 0, -28, 0, 32, '#a62d24', '#ff661c', '#ffe978'),
      'M-24 0V-11C-24 -37 24 -37 24 -11V0Q0 7 -24 0Z',
    );
    for (const x of [-13, 0, 13]) line(c, ink, 5, `M${x} ${x ? -23 : -27}V3`);
    glow(c, 0, -56, 45, '#ff6515');
  });
  bakeCanvasTexture(scene, 'vent-cracks', 400, 400, (c) => {
    c.translate(200, 200);
    const g = c.createRadialGradient(0, 0, 15, 0, 0, radius);
    g.addColorStop(0, '#ffb53440');
    g.addColorStop(0.78, '#ed4b204e');
    g.addColorStop(1, '#ffae3738');
    oval(c, 0, 0, radius, radius, g);
    ring(c, '#ff963480', 9, radius - 4);
    ring(c, '#ffdc74', 2, radius);
    for (const [x, y] of jets) {
      const p = `M${x * 0.28} ${y * 0.28}L${x * 0.55 + 12} ${y * 0.59 - 7}L${x * 0.62 - 8} ${y * 0.68}L${x} ${y}l13 -6`;
      line(c, '#872521', 9, p);
      line(c, '#ff6524', 5, p);
      line(c, '#ffd163', 1.6, p);
      oval(c, x, y, 22, 9, '#92231a');
      oval(c, x, y, 16, 6, '#ffb424');
    }
  });
}

export class FireVents extends Devices {
  readonly markers;
  private time = 0;
  constructor(scene: Phaser.Scene) {
    super(scene);
    prepare(scene);
    this.markers = [
      [932, 758],
      [1312, 1127],
      [1930, 500],
      [455, 1280],
    ].map(([x, y], i) => ({
      x,
      y,
      inside: false,
      glyph: 'flame' as const,
      level: 1,
      left: 0,
      nextHit: 0,
      forge: deviceImage(this.image(x, y, 'vent-forge')),
      pilot: this.image(x, y - 57, frames[0], 6.2).setOrigin(0.5, 0.88),
      floor: this.image(x, y, 'vent-cracks', 3.4).setVisible(false),
      bed: this.image(x, y, 'fire-field-' + (i % SPELL_VARIANTS.fireField), 3.5)
        .setDisplaySize(450, 520)
        .setVisible(false),
      flames: jets.map(([dx, dy], j) =>
        this.image(x + dx, y + dy, plumes[j % plumes.length], dy > 0 ? 6.3 : 5)
          .setOrigin(0.5, 0.88)
          .setFlipX(j % 2 === 0)
          .setVisible(false),
      ),
    }));
    this.reset();
  }
  reset() {
    this.time = 0;
    for (const g of this.markers) {
      g.left = g.nextHit = 0;
      g.level = 1;
      g.inside = false;
      g.forge.clearTint().setScale(0.5);
      g.pilot
        .setVisible(true)
        .setScale(0.91, 0.76)
        .setY(g.y - 57);
      this.douse(g);
    }
  }
  private douse(g: FireVents['markers'][number]) {
    g.floor.setVisible(false);
    g.bed.setVisible(false);
    for (const f of g.flames) f.setVisible(false);
  }
  update(dt: number, player: Player, enemies: EnemySystem, events: MapEvents) {
    const frame = this.still ? 0 : Math.floor(this.time / 96);
    this.time += dt;
    const next = this.still ? 0 : Math.floor(this.time / 96);
    for (const g of this.markers) {
      const trigger = entered(player.view, g, 48);
      if (events.tide) g.left = Math.min(cooldown, g.left);
      g.left = Math.max(0, g.left - dt);
      if (!g.left && trigger && !events.tide) {
        g.left = cooldown + duration + preheat;
        g.nextHit = 0;
        audioFor(this.scene)?.play('fire_embers', { volume: 0.6, gap: 0.2 });
      }
      const remaining = g.left - cooldown;
      const level = remaining > 0 ? 2 : g.left || events.tide ? 0 : 1;
      if (level !== g.level) {
        if (g.level === 2) this.douse(g);
        g.level = level;
        g.forge.setTint(level ? 0xffffff : 0x816472).setScale(0.5);
        g.pilot.setVisible(level > 0).setY(g.y - 57);
      }
      if (!level) continue;
      const age = duration - remaining;
      const phase = this.still ? 0 : this.time * 0.012 + g.x;
      const heat = level === 1 ? Math.max(0, 1 - Math.hypot(g.x - player.view.x, g.y - player.view.y) / 160) : 1;
      if (next !== frame) g.pilot.setTexture(frames[next % frames.length]);
      g.pilot.setScale(0.9 + heat * 0.4, 0.73 + 0.09 * Math.sin(phase) + heat * 0.45);
      if (level !== 2) continue;
      const cool = Math.min(1, remaining / 380);
      g.floor.setVisible(true).setAlpha(age < 0 ? 0.35 + 0.6 * (1 + age / preheat) : 0.87 * cool);
      const lift = this.still ? 0 : Math.min(1, (age + preheat) / preheat) * cool;
      g.forge.setScale(0.5, 0.5 + 0.08 * lift);
      g.pilot.setY(g.y - 57 - 9 * lift);
      if (age < 0) continue;
      g.bed.setVisible(true).setAlpha(0.9 * cool);
      for (let i = 0; i < g.flames.length; i++) {
        const f = g.flames[i],
          size = jets[i][2];
        if (next !== frame) f.setTexture(plumes[(next + i) % plumes.length]);
        const rise = this.still ? 1 : Math.min(1, age / 150);
        const wave = this.still ? 0 : age * 0.011 + i * 2.4;
        f.setVisible(true)
          .setScale(size * (1.12 + 0.13 * Math.cos(wave)), size * rise * cool * (1.14 + 0.25 * Math.sin(wave)))
          .setRotation(0.12 * Math.sin(wave * 0.71))
          .setAlpha(0.93 * cool);
      }
      if (age < g.nextHit) continue;
      g.nextHit += 400;
      if (!this.still) enemies.effects.fieldEmber(g.x, g.y, radius, next);
      const damage = Math.round(23 * (1 + 0.14 * Math.max(0, events.wave - 1)));
      for (let i = enemies.enemies.length - 1; i >= 0; i--) {
        const e = enemies.enemies[i];
        if (!e || e.spawning > 0 || e.burrowed || e.health.dead) continue;
        if ((e.view.x - g.x) ** 2 + (e.view.y - g.y) ** 2 > (radius + e.spec.radius) ** 2) continue;
        enemies.hit(e, damage, zero, 'spell', null, true, null, false, false, 'derived', true);
        if (enemies.combatStopped) return;
      }
    }
  }
}
