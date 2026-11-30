import type Phaser from 'phaser';

type Palette = { light: number; dark: number; trim: number };
const INK = '#1d202c';
const hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;

export const MAGE_LEGS = { y: 167, overlap: 8, width: 26, height: 33, left: 39, right: 64 } as const;

/** Long robes hide the knees, leaving two shaded cuffed boots below the hem. */
export function paintMageLegCanvas(c: CanvasRenderingContext2D, p: Palette, x: number, dx = 0, dy = 0): void {
  const bx = x + dx;
  const by = dy;
  c.lineJoin = 'round';
  c.lineCap = 'round';

  // Inner robe-matched legging shadow
  const legGrad = c.createLinearGradient(bx, 162 + by, bx + 19, 182 + by);
  legGrad.addColorStop(0, hex(p.light));
  legGrad.addColorStop(0.5, hex(p.dark));
  legGrad.addColorStop(1, '#1c1b29');
  c.fillStyle = legGrad;
  c.strokeStyle = INK;
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(bx, 162 + by, 19, 20, 3);
  c.fill();
  c.stroke();

  // Shaded leather boot body
  c.fillStyle = INK;
  c.beginPath();
  c.roundRect(bx - 2, 175 + by, 23, 16, 4.5);
  c.fill();

  const bootGrad = c.createLinearGradient(bx, 176 + by, bx + 18, 189 + by);
  bootGrad.addColorStop(0, '#8f7061');
  bootGrad.addColorStop(0.55, '#664d47');
  bootGrad.addColorStop(1, '#3d2c2e');
  c.fillStyle = bootGrad;
  c.beginPath();
  c.roundRect(bx, 177 + by, 18, 12, 3);
  c.fill();

  // Gilded cuff trim & sole highlight
  c.strokeStyle = hex(p.trim);
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(bx + 2, 179 + by);
  c.lineTo(bx + 15.5, 179 + by);
  c.stroke();

  c.strokeStyle = '#b08f78';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(bx + 1, 188 + by);
  c.lineTo(bx + 16.5, 188 + by);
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
