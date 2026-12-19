import type Phaser from 'phaser';
import { hasSpriteKey } from './SpriteAtlas.ts';

type Context = CanvasRenderingContext2D;

export const FOUNDRY_ART = {
  normal: 'enemy-foundry-detail',
  enraged: 'enemy-foundry-enraged-detail',
  hull: 'foundry-hull',
  foot: 'foundry-foot',
  bellows: 'foundry-bellows',
  brokenBellows: 'foundry-bellows-broken',
  grateGlow: 'foundry-grate-glow',
} as const;

function path(ctx: Context, shape: Path2D, fill: string | CanvasGradient, edge = '#211a1b', width = 2): void {
  ctx.fillStyle = fill;
  ctx.fill(shape);
  ctx.strokeStyle = edge;
  ctx.lineWidth = width;
  ctx.stroke(shape);
}

function metal(ctx: Context, x: number, y: number, endX: number, endY: number, copper = false): CanvasGradient {
  const gradient = ctx.createLinearGradient(x, y, endX, endY);
  const colors = copper
    ? ['#ffcc82', '#c47945', '#663a31', '#b06a43']
    : ['#9a8880', '#695d60', '#322c34', '#514047'];
  gradient.addColorStop(0, colors[0]);
  gradient.addColorStop(0.27, colors[1]);
  gradient.addColorStop(0.75, colors[2]);
  gradient.addColorStop(1, colors[3]);
  return gradient;
}

function rivet(ctx: Context, x: number, y: number, radius = 2.4): void {
  const head = new Path2D();
  head.ellipse(x, y, radius, radius * 0.83, 0, 0, Math.PI * 2);
  path(ctx, head, '#b77b54', '#382427', 1);
  ctx.fillStyle = '#f5cc8e';
  ctx.fillRect(x - radius * 0.5, y - radius * 0.45, radius * 0.85, 1);
}

function hull(ctx: Context): void {
  const shell = new Path2D('M-43 60 Q-55 49 -54 17 L-51 -43 Q-47 -66 -22 -73 Q0 -81 25 -72 Q49 -65 52 -42 L55 17 Q55 45 44 59 Q0 75 -43 60Z');
  path(ctx, shell, metal(ctx, -44, -59, 46, 27), '#1d181b', 3.5);
  ctx.save();
  ctx.clip(shell);
  for (let i = 0; i < 88; i++) {
    const x = (i * 79 % 113) - 56;
    const y = (i * 103 % 145) - 73;
    ctx.fillStyle = i % 3 === 0 ? '#f4bd921e' : '#36232732';
    ctx.fillRect(x, y, 4 + i % 12, 1 + i % 3);
  }
  for (const y of [-38, -5, 28]) {
    ctx.save();
    ctx.translate(0, y);
    const rib = new Path2D('M-55 6 Q0 -26 55 6 L56 16 Q0 -13 -56 16Z');
    path(ctx, rib, metal(ctx, -40, -14, 42, 9), '#2c2025', 1.5);
    ctx.strokeStyle = '#e78543';
    ctx.lineWidth = 1;
    ctx.stroke(new Path2D('M-48 12 Q-19 -4 17 -2'));
    for (const x of [-39, 0, 39]) rivet(ctx, x, Math.abs(x) * 0.24 - 4, 2);
    ctx.restore();
  }
  ctx.restore();

  const chimneyBase = new Path2D('M-26 -43 L-21 -55 Q0 -65 21 -55 L26 -43 Q24 -29 0 -27 Q-24 -29 -26 -43Z');
  path(ctx, chimneyBase, metal(ctx, -20, -55, 22, -31, true));
  path(ctx, new Path2D('M-19 -58 L-17 -38 Q0 -30 17 -38 L19 -58Z'), metal(ctx, -18, -57, 17, -39));
  const rim = new Path2D();
  rim.ellipse(0, -58, 20, 11, 0, 0, Math.PI * 2);
  path(ctx, rim, metal(ctx, -15, -64, 18, -53), '#312222', 2);
  const bore = new Path2D();
  bore.ellipse(0, -59, 13.5, 6.5, 0, 0, Math.PI * 2);
  path(ctx, bore, '#20191b', '#b59580', 1);
  rivet(ctx, -19, -39);
  rivet(ctx, 19, -39);

  path(ctx, new Path2D('M-45 51 Q0 41 45 51 L48 67 Q0 86 -48 67Z'), metal(ctx, -40, 48, 32, 73, true), '#23181c', 3);
  path(ctx, new Path2D('M-39 56 Q0 48 39 56 L40 66 Q0 78 -40 66Z'), '#341d23', '#432822', 1.5);
  rivet(ctx, -43, 62);
  rivet(ctx, 43, 62);
}

function grateGlow(ctx: Context): void {
  const slot = new Path2D('M-37 58 Q0 51 37 58 L38 65 Q0 76 -38 65Z');
  const glow = ctx.createLinearGradient(0, 53, 0, 72);
  glow.addColorStop(0, '#772323');
  glow.addColorStop(0.6, '#ff932f');
  glow.addColorStop(0.8, '#fff5ad');
  glow.addColorStop(1, '#ffb338');
  ctx.fillStyle = glow;
  ctx.fill(slot);
  for (const x of [-27, -14, 0, 14, 27]) {
    const y = 55 + (x / 27) ** 2 * 3;
    ctx.fillStyle = '#573c38';
    ctx.fillRect(x - 1.5, y, 3, 13);
    ctx.fillStyle = '#c79c79';
    ctx.fillRect(x - 2, y, 4, 4);
  }
}

function foot(ctx: Context): void {
  path(ctx, new Path2D('M-11 -15 L6 -18 L15 -9 L15 6 L7 15 L-11 12 L-17 6 L-17 -7Z'), metal(ctx, -11, -14, 14, 7), '#211b20', 2.8);
  path(ctx, new Path2D('M-12 1 L11 1 L17 6 L17 14 L11 18 L-13 17 L-18 13 L-18 6Z'), '#a1856c', '#261e22', 2);
  path(ctx, new Path2D('M-13 1 L11 1 L15 6 L10 10 L-12 9 L-16 5Z'), '#68565a', '#302429', 1.4);
  rivet(ctx, 0, -6, 4.5);
  rivet(ctx, -9, 6, 1.6);
  rivet(ctx, 9, 6, 1.6);
}

function bellows(ctx: Context, broken: boolean): void {
  path(ctx, new Path2D('M-19 -24 L14 -27 L23 -15 L23 12 L13 25 L-16 24 L-24 16 L-24 -15Z'),
    '#432925', '#21171c', 2.5);
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(-13 + i * 8, 0);
    const torn = broken && i < 3;
    const fold = new Path2D(torn ? 'M-5 -23 L0 -24 L2 -6 L-1 -1 L-5 -8Z M-5 8 L-1 4 L2 8 L3 21 L-5 23Z' : 'M-5 -23 L1 -24 L5 -17 L5 16 L1 22 L-5 23Z');
    path(ctx, fold, metal(ctx, -5, -23, 7, 19, true), '#3b2424', 1.4);
    ctx.restore();
  }
  path(ctx, new Path2D('M12 -26 L20 -25 L26 -16 L26 16 L19 23 L12 24 L17 14 L17 -15Z'),
    metal(ctx, 13, -22, 26, 22, true), '#482527', 1.6);
  path(ctx, new Path2D('M15 0 L27 0 Q34 0 34 7 L34 13 L28 13 L28 8 Q28 6 24 6 L15 6Z'),
    metal(ctx, 18, 1, 29, 11, true), '#482527', 1.3);
  rivet(ctx, 19, -17, 2);
  rivet(ctx, 19, 16, 2);
  if (broken) {
    ctx.strokeStyle = '#ff953d';
    ctx.lineWidth = 1.4;
    ctx.stroke(new Path2D('M-17 -5 L-12 -1 L-18 5 L-11 12 L-15 24 L-16 29 M-8 -4 L-4 1 L-9 7'));
    ctx.fillStyle = '#ffd38e';
    ctx.fillRect(-17, 29, 2, 3);
  }
}

export const FOUNDRY_FEET = [
  { x: -48, y: -45, phase: 0 },
  { x: 48, y: -45, phase: Math.PI },
  { x: -49, y: 43, phase: Math.PI },
  { x: 49, y: 43, phase: 0 },
] as const;

export function prepareFoundryTextures(scene: Phaser.Scene): void {
  const create = (key: string, width: number, height: number, paint: (ctx: Context) => void): void => {
    if (hasSpriteKey(scene, key)) return;
    const texture = scene.textures.createCanvas(key, width * 2, height * 2)!;
    const ctx = texture.context;
    ctx.save();
    ctx.scale(2, 2);
    ctx.translate(width / 2, height / 2);
    paint(ctx);
    ctx.restore();
    texture.refresh();
  };
  create(FOUNDRY_ART.hull, 120, 168, hull);
  create(FOUNDRY_ART.grateGlow, 84, 26, ctx => { ctx.translate(0, -64); grateGlow(ctx); });
  create(FOUNDRY_ART.foot, 40, 42, foot);
  create(FOUNDRY_ART.bellows, 70, 68, ctx => bellows(ctx, false));
  create(FOUNDRY_ART.brokenBellows, 70, 68, ctx => bellows(ctx, true));
  for (const enraged of [false, true]) {
    create(enraged ? FOUNDRY_ART.enraged : FOUNDRY_ART.normal, 170, 172, ctx => {
      for (const { x, y } of FOUNDRY_FEET) {
        ctx.save();
        ctx.translate(x, y);
        foot(ctx);
        ctx.restore();
      }
      hull(ctx);
      ctx.save();
      ctx.translate(-55, -10);
      bellows(ctx, enraged);
      ctx.translate(110, 0);
      ctx.scale(-1, 1);
      bellows(ctx, false);
      ctx.restore();
      grateGlow(ctx);
    });
  }
}
