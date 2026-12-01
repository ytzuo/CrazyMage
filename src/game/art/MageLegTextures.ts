import type Phaser from 'phaser';

type Palette = { light: number; dark: number; trim: number };
const INK = '#1d202c';
const hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;

export const MAGE_LEGS = { y: 167, overlap: 8, width: 26, height: 33, left: 39, right: 64 } as const;

/** Long robes hide the knees, leaving two sculpted leather cuffed boots below the hem. */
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
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(bx, 162 + by, 19, 19, 3);
  c.fill();
  c.stroke();

  // Top ambient occlusion under the robe hem
  c.fillStyle = 'rgba(14, 12, 22, 0.45)';
  c.fillRect(bx + 1, 163 + by, 17, 5);

  // Sculpted leather boot silhouette with slight forward toe taper
  const bootGrad = c.createLinearGradient(bx - 1, 174 + by, bx + 19, 191 + by);
  bootGrad.addColorStop(0, '#a8836b');
  bootGrad.addColorStop(0.35, '#7c5d50');
  bootGrad.addColorStop(0.75, '#4f3836');
  bootGrad.addColorStop(1, '#2b1e24');
  c.fillStyle = bootGrad;
  c.strokeStyle = INK;
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(bx - 1.5, 175 + by, 21.5, 15, [3.5, 4.5, 4, 3.5]);
  c.fill();
  c.stroke();

  // Rolled leather boot cuff + gilded trim band
  const cuffGrad = c.createLinearGradient(bx - 1, 174 + by, bx + 18, 181 + by);
  cuffGrad.addColorStop(0, '#b89477');
  cuffGrad.addColorStop(0.6, '#7a5a4d');
  cuffGrad.addColorStop(1, '#4a3432');
  c.fillStyle = cuffGrad;
  c.beginPath();
  c.roundRect(bx - 1, 174.5 + by, 20.5, 5.5, 2.5);
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 1.4;
  c.stroke();

  c.strokeStyle = hex(p.trim);
  c.lineWidth = 1.7;
  c.beginPath();
  c.moveTo(bx + 1.5, 177.2 + by);
  c.lineTo(bx + 16.5, 177.2 + by);
  c.stroke();

  // Leather toe specular sheen & sturdy dark sole edge
  c.fillStyle = 'rgba(255, 236, 208, 0.34)';
  c.beginPath();
  c.ellipse(bx + 6.5, 183.5 + by, 4.5, 2.1, -0.15, 0, Math.PI * 2);
  c.fill();

  c.strokeStyle = '#251a20';
  c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(bx + 0.5, 189 + by);
  c.lineTo(bx + 18.5, 189 + by);
  c.stroke();
  c.strokeStyle = 'rgba(205, 172, 142, 0.55)';
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(bx + 1.5, 187.4 + by);
  c.lineTo(bx + 17, 187.4 + by);
  c.stroke();
}

/** Shared initialization textures; the game's texture manager owns their lifetime. */
export function prepareMageLegTextures(scene: Phaser.Scene, bodyKey: string, p: Palette): void {
  for (const [side, x, sourceX] of [['left', MAGE_LEGS.left, 42], ['right', MAGE_LEGS.right, 67]] as const) {
    const key = `${bodyKey}-${side}`;
    if (scene.textures.exists(key)) continue;
    const t = scene.textures.createCanvas(key, MAGE_LEGS.width, MAGE_LEGS.height)!;
    paintMageLegCanvas(t.context, p, sourceX, -x, MAGE_LEGS.overlap - MAGE_LEGS.y);
    t.refresh();
  }
}
