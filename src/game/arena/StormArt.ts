import type Phaser from 'phaser';
import { ARENA } from '../config.ts';
import { bakeCanvasTexture } from '../art/SpriteAtlas.ts';
import { cut, line, ring } from './Landscape.ts';
import { glow, part, shape, type Canvas } from './DeviceArt.ts';
import type { MapEvents } from './MapEvents';

export const STRIKE = 85;
export const stormStart = 3000,
  stormInterval = 1500,
  stormWarning = 1000;
export const stormEnd = stormStart + 8 * stormInterval;
const afterglow = stormInterval - stormWarning;
const mark = 'tempest-mark',
  scar = 'tempest-scar';
const bolts = ['tempest-east', 'tempest-west', 'tempest-fork'];
// The halo extends below the anchor so the contact flash can fade in every direction.
const boltHeight = 800,
  textureHeight = boltHeight + 80;
const tau = Math.PI * 2;
type Ink = Phaser.GameObjects.Graphics;

function warning(c: Canvas) {
  const heat = c.createRadialGradient(0, 0, 8, 0, 0, STRIKE);
  heat.addColorStop(0, '#ff933f55');
  heat.addColorStop(0.65, '#d6434142');
  heat.addColorStop(1, '#ff513599');
  c.fillStyle = heat;
  c.beginPath();
  c.arc(0, 0, STRIKE, 0, tau);
  c.fill();
  ring(c, '#471834', 6, STRIKE);
  ring(c, '#ffb055', 3, STRIKE);
  for (let i = 0; i < 4; i++) {
    shape(c, '#ffe49a', 'M-9 -91L0 -77L9 -91Z', 1.7, '#802c34');
    c.rotate(Math.PI / 2);
  }
  shape(c, '#ffefb6', 'M1 -25L-16 4H-3L-9 26L16 -6H4L13 -25Z', 2.5, '#933537');
}

function fracture(c: Canvas) {
  const shadow = c.createRadialGradient(0, 0, 0, 0, 0, STRIKE);
  shadow.addColorStop(0, '#100a27');
  shadow.addColorStop(0.72, '#180c30dc');
  shadow.addColorStop(1, '#170a2600');
  c.fillStyle = shadow;
  c.fillRect(-STRIKE, -STRIKE, STRIKE * 2, STRIKE * 2);
  glow(c, 0, 0, 78, '#885bff');
  for (let i = 0; i < 7; i++) {
    c.rotate(0.73 + (i % 3) * 0.18);
    const r = 59 + ((i * 17) % 29);
    const branch = `M0 0L-4 -24L6 -34L3 -47L${i % 2 ? 18 : -10} -${r}`;
    line(c, '#472678', 6, branch);
    line(c, '#af8cff', 3.4, branch);
    line(c, '#fff3da', 1.6, branch);
    if (i % 2) line(c, '#cabeff', 1.4, 'M6 -34L16 -35L27 -51');
  }
  glow(c, 0, 0, 36, '#fff3b5');
}

// Draw each channel once, from the contact point up. The broad white facets
// stay registered with their fine branches throughout the return stroke.
function channel(c: Canvas, variant: number) {
  c.translate(128, boltHeight);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const offsets = [
    [0, -22, -10, -42, 8, -8, 37, -18, 19, 48, 13, 56, 25],
    [0, 27, 9, 40, 12, 48, -14, 5, -44, -9, -39, -57, -24],
    [0, -8, 16, -20, 11, -24, -7, -42, -19, 17, -23, 32, 7],
  ][variant];
  const heights = [
    [0, 57, 71, 150, 211, 209, 292, 399, 469, 541, 653, 727, 820],
    [0, 68, 63, 121, 187, 242, 314, 302, 420, 553, 631, 719, 814],
    [0, 38, 84, 138, 203, 194, 258, 372, 368, 509, 667, 733, 817],
  ][variant];
  let trunk = 'M0 0';
  for (let i = 1; i < offsets.length; i++) {
    const x = offsets[i],
      y = -heights[i];
    trunk += `L${x} ${y}`;
    if (i !== 3 && i !== 6 && i !== 9 && i !== 11) continue;
    const side = x < 0 ? -1 : 1;
    c.save();
    c.translate(x, y);
    c.scale(side * (i === 11 ? 0.66 : 0.88), 0.72 + ((i + variant) % 3) * 0.22);
    const fork = 'M0 0L24 25L17 28L43 58L40 73L62 103';
    line(c, '#9671ff50', 7, fork);
    line(c, '#dcbfff', 2.6, fork);
    line(c, '#ffffea', 1.2, fork);
    line(c, '#cbb5ff', 1.5, 'M43 58L61 65L65 78L79 85');
    c.restore();
  }
  c.shadowColor = '#9d70ff';
  c.shadowBlur = 20;
  line(c, '#9461fc47', 28, trunk);
  line(c, '#b58affaa', 15, trunk);
  c.shadowBlur = 0;
  line(c, '#e4ccff', 8, trunk);
  line(c, '#fff4b8', 6, trunk);
  line(c, '#fffef3', 3.5, trunk);
  for (const i of [1, 3, 6, 7, 9, 11]) {
    const x = offsets[i],
      y = -heights[i];
    const dx = x > 0 ? -9 : 9;
    cut(c, '#fffef3', `M${x} ${y}l${dx} 0L${offsets[i - 1]} ${-heights[i - 1]}Z`);
  }
  glow(c, 0, -8, 82, '#ffbe66');
  glow(c, 0, -5, 46, '#fffdeb');
}

function impact(sky: Ink, x: number, y: number, ms: number, index: number) {
  const t = ms / afterglow;
  const flash = Math.max(0, 1 - ms / 165);
  if (flash) {
    sky.fillStyle(0xffe49e, 0.37 * flash).fillCircle(x, y, 55 * flash);
    sky.fillStyle(0xfffee5, flash).fillCircle(x, y, 23 * flash);
    const w = 74 * flash;
    sky.fillTriangle(x - w, y, x + w, y, x, y - 6).fillTriangle(x - w, y, x + w, y, x, y + 6);
  }
  const travel = 1 - (1 - t) ** 3;
  sky.lineStyle(3, 0xffe4ad, (1 - t) ** 2).strokeCircle(x, y, STRIKE * (0.28 + 0.72 * travel));
  for (let i = 0; i < 9; i++) {
    const angle = index + (i * tau) / 9,
      dx = Math.cos(angle),
      dy = Math.sin(angle);
    const r = (54 + ((i * 13) % 39)) * travel;
    const px = x + dx * r,
      py = y + dy * r * 0.65 - 42 * Math.sin(t * Math.PI);
    const length = (1 - t) * (i % 2 ? 13 : 8);
    sky
      .lineStyle(i % 2 ? 3 : 2, i % 2 ? 0xffdb7a : 0xe4d7ff, 1 - t)
      .lineBetween(px, py, px - dx * length, py + (1 - dy) * length);
  }
}

/** Five pairs cover the strongest volley. Warnings and scorches share one ground image per site. */
export class StormArt {
  private readonly slots;
  private readonly still =
    typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  private round = -1;
  private landed = false;
  constructor(scene: Phaser.Scene) {
    part(scene, mark, 196, warning);
    part(scene, scar, 196, fracture);
    bolts.forEach((key, i) => bakeCanvasTexture(scene, key, 256, textureHeight, (c) => channel(c, i)));
    this.slots = Array.from({ length: 5 }, () => ({
      disk: scene.add.image(0, 0, mark).setScale(0.5).setDepth(7.5).setVisible(false),
      bolt: scene.add
        .image(0, 0, bolts[0])
        .setOrigin(0.5, boltHeight / textureHeight)
        .setDepth(8)
        .setVisible(false),
    }));
  }
  hide() {
    if (this.round < 0) return;
    for (const { disk, bolt } of this.slots) {
      disk.setVisible(false);
      bolt.setVisible(false);
    }
    this.round = -1;
  }
  destroy() {
    for (const { disk, bolt } of this.slots) {
      disk.destroy();
      bolt.destroy();
    }
  }
  paint(e: MapEvents, g: Ink, sky: Ink) {
    const { width, height, inset } = ARENA;
    const strength = Math.min(1, e.time / stormStart, (stormEnd + 2000 - e.time) / 2000);
    g.fillStyle(0x10082e, 0.36 * strength).fillRect(0, 0, width, height);
    g.lineStyle(4, 0xbf91ff, strength * 0.7).strokeRect(inset, inset, width - 2 * inset, height - 2 * inset);
    if (e.time < stormStart || e.time >= stormEnd) {
      this.hide();
      return;
    }
    const round = Math.floor((e.time - stormStart) / stormInterval);
    const ms = e.strikeAge - stormWarning;
    const landed = ms >= 0;
    const progress = e.strikeAge / stormWarning;
    for (let i = 0; i < e.points.length; i++) {
      const { x, y } = e.points[i],
        { disk, bolt } = this.slots[i];
      if (round !== this.round || landed !== this.landed) {
        disk
          .setVisible(true)
          .setTexture(landed ? scar : mark)
          .setPosition(x, y)
          .setRotation(landed ? i + round : 0);
        bolt.setVisible(landed);
        if (landed) {
          bolt
            .setTexture(bolts[(i + round) % bolts.length])
            .setFlipX((i + round) % 2 === 1)
            .setPosition(x, y);
        }
      }
      if (!landed) {
        disk.setAlpha(0.8 + 0.2 * progress);
        const r = this.still ? STRIKE - 8 : STRIKE * (1 - progress);
        if (r > 4) sky.lineStyle(2.5, 0xffefae, 0.94).strokeCircle(x, y, r);
        continue;
      }
      const fade = 1 - ms / afterglow;
      disk.setAlpha(fade);
      if (ms < 300) {
        const power = 1 - ms / 300;
        // Always extend past the top of the visible arena, including portrait screens.
        const heightScale = Math.max(1, Math.min(y, bolt.scene.cameras.main.displayHeight) / boltHeight);
        bolt
          .setScale(this.still ? 1 : 0.86 + 0.14 * power, heightScale)
          .setAlpha(this.still ? 0.48 * power : Math.min(1, power * 1.45));
      } else bolt.setVisible(false);
      if (!this.still) impact(sky, x, y, ms, i);
    }
    this.round = round;
    this.landed = landed;
  }
}
