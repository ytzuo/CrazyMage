import type Phaser from 'phaser';
import { bakeCanvasTexture } from '../art/SpriteAtlas.ts';
import { cut, line, ring } from './Landscape.ts';

export type Canvas = CanvasRenderingContext2D;
export const ink = '#1a1627',
  honey = '#e8973f',
  cream = '#fff4bd',
  gold = '#ffd575';
export function shape(c: Canvas, fill: string | CanvasGradient, path: string, width = 3, edge = ink) {
  cut(c, fill, path);
  line(c, edge, width, path);
}
export function oval(c: Canvas, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}
export function flare(c: Canvas, x: number, y: number, size: number, color = cream) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  cut(c, color, 'M0 -1L.2 -.2L.85 0L.2 .2L0 1L-.2 .2L-.85 0L-.2 -.2Z');
  c.restore();
}
export function glow(c: Canvas, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color + 'cf');
  g.addColorStop(0.5, color + '46');
  g.addColorStop(1, color + '00');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
// Gradients are baked once. Keep the bright bevel on the upper left.
export function shade(c: Canvas, x: number, y: number, dx: number, dy: number, ...colors: string[]) {
  const g = c.createLinearGradient(x, y, x + dx, y + dy);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}
export function part(scene: Phaser.Scene, key: string, size: number, paint: (c: Canvas) => void) {
  bakeCanvasTexture(scene, key, size * 2, size * 2, (c) => {
    c.translate(size, size);
    c.scale(2, 2);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    paint(c);
  });
}

// Shared 2x print scale. Feet are at (0,0), positive y faces the player.
export function printDevice(scene: Phaser.Scene, key: string, paint: (c: Canvas) => void) {
  bakeCanvasTexture(scene, key, 352, 352, (c) => {
    c.scale(2, 2);
    c.translate(88, 122);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    oval(c, 11, 16, 62, 19, '#0c0c2080');
    oval(c, 2, 13, 51, 16, '#09071ac0');
    paint(c);
  });
}
export function deviceImage(view: Phaser.GameObjects.Image) {
  return view.setScale(0.5).setOrigin(0.5, 122 / 176);
}

export function prepareReadyLights(scene: Phaser.Scene) {
  bakeCanvasTexture(scene, 'device-light', 224, 176, (c) => {
    c.translate(112, 94);
    c.scale(1, 0.52);
    glow(c, 0, 0, 110, '#ffffff');
    c.strokeStyle = '#fffefa';
    c.lineWidth = 3.6;
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.arc(0, 0, 67, 0.19, 1.33);
      c.stroke();
      c.rotate(Math.PI / 2);
    }
    flare(c, 68, 0, 10, '#ffffff');
    flare(c, -68, 0, 10, '#ffffff');
  });
  bakeCanvasTexture(scene, 'device-sparks', 140, 110, (c) => {
    flare(c, 12, 51, 8, '#ffffff');
    flare(c, 110, 16, 9, '#ffffff');
    flare(c, 123, 26, 4, '#ffffff');
    flare(c, 26, 98, 4, '#ffffff');
    flare(c, 93, 86, 6, '#ffffff');
  });
}

export function paintShell(c: Canvas, open: number) {
  // The hinge stays behind the bowl. The upper valve foreshortens as it closes.
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    shape(c, '#177776', 'M27 19Q61 9 64 -29Q76 -12 57 7Q72 -1 77 6Q60 29 27 19Z', 2);
    line(c, '#77d7aa', 2, 'M46 16Q62 9 66 -10M56 16L70 8');
    c.restore();
  }
  const fan = 'M-49 -4Q-74 -31 -53 -45Q-52 -65 -27 -64Q0 -90 27 -64Q52 -65 53 -45Q74 -31 49 -4Q0 18 -49 -4Z';
  c.save();
  c.translate(0, -9);
  c.scale(1, 0.24 + 0.76 * open);
  shape(c, shade(c, 0, -74, 0, 76, '#fff3b0', '#ffad72', '#c14059', '#621e48'), fan, 7);
  line(c, '#ffedbd', 3, fan);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    cut(
      c,
      shade(c, 0, -60, 0, 57, '#fff0bd', '#ee806e', '#ad3e61'),
      'M6 -5Q28 -41 27 -59Q50 -62 49 -44Q32 -17 6 -5M20 -6L53 -40Q68 -31 47 -8Z',
    );
    line(c, '#9c3556', 3, 'M25 -61Q25 -40 6 -9M52 -44Q37 -23 19 -12');
    line(c, cream, 2, 'M32 -56Q42 -56 45 -48M56 -36L57 -32');
    c.restore();
  }
  cut(c, shade(c, 0, -72, 0, 60, '#fffbd7', '#f7a785', '#ad3963'), 'M-21 -60Q0 -81 21 -60L0 -8Z');
  c.restore();
  shape(
    c,
    shade(c, -51, 0, 103, 0, '#95365a', '#ffb289', '#eb7464', '#a43452'),
    'M-56 -10Q0 -38 56 -10Q50 27 0 27Q-50 27 -56 -10Z',
    4,
  );
  oval(c, 0, -10, 55, 17, '#ffebaf');
  oval(c, 0, -10, 49, 13, shade(c, 0, -22, 0, 23, '#6d2045', '#b34469', '#551c48'));
  oval(c, 0, -7, 22, 6, '#371232aa');
  for (const x of [-40, -22, 0, 22, 40]) {
    const y = 8 - x * x * 0.004;
    line(c, '#a43e5b', 3, `M${x} ${y}Q${x} ${y + 7} ${x * 0.75} ${y + 14}`);
    line(c, '#ffcea0', 2, `M${x + 4} ${y}l${-x * 0.09} 6`);
  }
  if (open < 0.45) {
    c.save();
    c.translate(0, -10 - 31 * open);
    c.scale(1, 1 - open * 2);
    shape(
      c,
      shade(c, 0, -36, 0, 46, '#993954', '#e96865', '#ffbc89'),
      'M-55 0Q-43 -37 0 -34Q43 -37 55 0Q0 28 -55 0Z',
      2,
    );
    for (const x of [-40, -20, 0, 20, 40])
      line(c, '#ffdf9a', 3, `M${x * 0.2} -31Q${x * 0.9} -20 ${x} ${11 - x * x * 0.006}`);
    c.restore();
  }
  line(c, cream, 4, 'M-53 -9Q0 19 53 -9');
}

export function paintPearl(c: Canvas, stage: number) {
  const hue = ['', '#e4fbff', '#2ebaff', '#ffb12e'][stage];
  glow(c, 0, 0, 44, hue);
  oval(c, 0, 0, 22, 22, '#fffad4');
  const g = c.createRadialGradient(-8, -10, 1, 0, 0, 20);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.4, hue);
  g.addColorStop(0.8, ['', '#849ad0', '#353fbb', '#c5532b'][stage]);
  g.addColorStop(1, hue);
  oval(c, 0, 0, 20, 20, g);
  line(c, '#fffcce', 2, 'M3 16Q13 15 16 5');
  flare(c, -10, -11, 10, '#fff');
  if (stage === 3) flare(c, 22, -14, 10);
}

export function paintRod(c: Canvas) {
  // Faceted plinth, twisted copper bands, split gold lightning collector.
  shape(c, '#29223e', 'M-42 0L-21 -18H22L42 0V15L0 31L-42 15Z', 4);
  cut(c, '#524877', 'M-40 4L0 18V28L-40 13Z');
  shape(c, '#9f85cc', 'M-43 -3L-21 -21H21L43 -3L0 16Z');
  cut(c, '#e9d6ff', 'M-40 -4L-21 -19H9L-10 -9L0 13Z');
  line(c, honey, 3, 'M-37 8L0 22L37 8');
  shape(c, '#353163', 'M-23 -4L-15 -57H15L23 -4L0 7Z', 4);
  cut(c, '#725ab1', 'M-21 -6L-14 -55H-2V4Z');
  line(c, '#d99b52', 5, 'M-22 -11L0 -3L21 -11M-17 -43L0 -36L18 -43');
  line(c, cream, 2, 'M-21 -13L-2 -6M-16 -45L0 -38');
  cut(c, '#97ffff', 'M4 -34L-9 -19H-1L-3 -8L10 -25H3Z');
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    shape(c, '#be6e38', 'M0 -45L22 -51L37 -88L14 -75L18 -68L0 -58Z');
    cut(c, '#ffe78b', 'M1 -47L17 -56L34 -84L16 -74L21 -69L1 -56Z');
    cut(c, '#fffbce', 'M17 -74L34 -84L21 -69Z');
    c.restore();
  }
  shape(c, honey, 'M-21 -57L0 -51L21 -57V-46L0 -40L-21 -46Z', 2);
  cut(c, gold, 'M-20 -56L0 -50V-43L-20 -48Z');
}

export function paintCharge(c: Canvas) {
  c.translate(40, 40);
  glow(c, 0, 0, 40, '#52caff');
  ring(c, '#2a3470', 20, 11);
  ring(c, '#71dcff', 17, 9);
  ring(c, '#e8ffff', 3, 17);
  cut(c, '#2d58b3', 'M5 -15L-10 2H-2L-6 14L11 -4H2Z');
  flare(c, -11, -10, 9, '#ffffff');
  line(c, '#c6fbff', 2, 'M-21 14L-28 4L-21 6L-31 -12M21 -12L29 -3L24 -4L31 13');
}
