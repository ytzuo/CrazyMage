import type Phaser from 'phaser';
import { hasSpriteKey } from './SpriteAtlas';

type Palette = { light: number; dark: number; trim: number };
const INK = '#1d202c';
const hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;

/** Supersampled 2x boot canvas preserves original logical layout and world scale (0.25 in Player). */
export const MAGE_LEGS = { y: 167, overlap: 8, width: 26, height: 33, left: 39, right: 64, res: 2 } as const;

/** Original cuffed leather mage boots with subtle refined shading and supersampled crispness. */
export function paintMageLegCanvas(c: CanvasRenderingContext2D, p: Palette, x: number, dx = 0, dy = 0): void {
  const bx = x + dx;
  const by = dy;
  c.lineJoin = 'round';
  c.lineCap = 'round';

  // Inner robe-matched legging with cylindrical shadow
  const legGrad = c.createLinearGradient(bx, 162 + by, bx + 19, 178 + by);
  legGrad.addColorStop(0, hex(p.light));
  legGrad.addColorStop(0.45, hex(p.dark));
  legGrad.addColorStop(1, '#191726');
  c.fillStyle = legGrad;
  c.strokeStyle = INK;
  c.lineWidth = 1.9;
  c.beginPath();
  c.roundRect(bx, 162 + by, 19, 19, 3);
  c.fill();
  c.stroke();

  // Top ambient occlusion under the robe hem
  c.fillStyle = 'rgba(14, 12, 22, 0.46)';
  c.fillRect(bx + 1, 163 + by, 17, 5);

  // Sculpted leather boot silhouette with slight forward toe taper
  const bootGrad = c.createLinearGradient(bx - 1, 174 + by, bx + 19, 191 + by);
  bootGrad.addColorStop(0, '#aa856d');
  bootGrad.addColorStop(0.35, '#7c5d50');
  bootGrad.addColorStop(0.75, '#4f3836');
  bootGrad.addColorStop(1, '#2b1e24');
  c.fillStyle = bootGrad;
  c.strokeStyle = INK;
  c.lineWidth = 1.9;
  c.beginPath();
  c.roundRect(bx - 1.5, 175 + by, 21.5, 15, [3.5, 4.5, 4, 3.5]);
  c.fill();
  c.stroke();

  // Rolled leather boot cuff + gilded trim band
  const cuffGrad = c.createLinearGradient(bx - 1, 174 + by, bx + 18, 181 + by);
  cuffGrad.addColorStop(0, '#bc987b');
  cuffGrad.addColorStop(0.6, '#7a5a4d');
  cuffGrad.addColorStop(1, '#4a3432');
  c.fillStyle = cuffGrad;
  c.beginPath();
  c.roundRect(bx - 1, 174.5 + by, 20.5, 5.5, 2.5);
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 1.35;
  c.stroke();

  c.strokeStyle = hex(p.trim);
  c.lineWidth = 1.65;
  c.beginPath();
  c.moveTo(bx + 1.5, 177.2 + by);
  c.lineTo(bx + 16.5, 177.2 + by);
  c.stroke();

  // Leather toe specular sheen & sturdy dark sole edge
  c.fillStyle = 'rgba(255, 238, 212, 0.36)';
  c.beginPath();
  c.ellipse(bx + 6.5, 183.5 + by, 4.5, 2.0, -0.15, 0, Math.PI * 2);
  c.fill();

  c.strokeStyle = '#241920';
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(bx + 0.5, 189 + by);
  c.lineTo(bx + 18.5, 189 + by);
  c.stroke();
  c.strokeStyle = 'rgba(208, 175, 146, 0.55)';
  c.lineWidth = 1.05;
  c.beginPath();
  c.moveTo(bx + 1.5, 187.4 + by);
  c.lineTo(bx + 17, 187.4 + by);
  c.stroke();
}

/** Shared initialization textures; the game's texture manager owns their lifetime. */
export function prepareMageLegTextures(scene: Phaser.Scene, bodyKey: string, p: Palette): void {
  const res = MAGE_LEGS.res;
  for (const [side, x, sourceX] of [['left', MAGE_LEGS.left, 42], ['right', MAGE_LEGS.right, 67]] as const) {
    const key = `${bodyKey}-${side}`;
    if (hasSpriteKey(scene, key)) continue;
    const t = scene.textures.createCanvas(key, MAGE_LEGS.width * res, MAGE_LEGS.height * res)!;
    t.context.save();
    t.context.scale(res, res);
    paintMageLegCanvas(t.context, p, sourceX, -x, MAGE_LEGS.overlap - MAGE_LEGS.y);
    t.context.restore();
    t.refresh();
  }
}
