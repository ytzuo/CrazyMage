import type Phaser from 'phaser';
import { bakeCanvasTexture } from '../art/SpriteAtlas.ts';
import { cut, line, ring } from './Landscape.ts';

type Canvas = CanvasRenderingContext2D;
const ink = '#1a1627',
  honey = '#e8973f',
  cream = '#fff4bd',
  gold = '#ffd575';
function shape(c: Canvas, fill: string, path: string, width = 3, edge = ink) {
  cut(c, fill, path);
  line(c, edge, width, path);
}
function oval(c: Canvas, x: number, y: number, rx: number, ry: number, fill: string) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}
function flare(c: Canvas, x: number, y: number, size: number, color = cream) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  cut(c, color, 'M0 -1L.2 -.2L.85 0L.2 .2L0 1L-.2 .2L-.85 0L-.2 -.2Z');
  c.restore();
}
function glow(c: Canvas, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color + 'cf');
  g.addColorStop(0.5, color + '46');
  g.addColorStop(1, color + '00');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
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

export function paintHandle(c: Canvas) {
  // Thick octagonal cast foot, inset ratchet, brass bearing, articulated handle.
  shape(c, '#422631', 'M-50 -12L-28 -31H26L50 -13V12L30 26H-29L-50 12Z', 4);
  cut(c, '#945336', 'M-49 -9H-29V24L-49 11Z');
  shape(c, '#b66b37', 'M-50 -12L-28 -32H26L50 -13L29 6H-29Z');
  cut(c, gold, 'M-50 -12L-28 -32H26L22 -28H-25L-43 -10L-28 6Z');
  shape(c, '#3d2933', 'M-33 -14L-21 -24H25L35 -14L23 -5H-21Z', 2);
  line(c, '#ffa032', 3, 'M-24 -12H25');
  for (const x of [-24, -13, 12, 23]) line(c, gold, 3, `M${x} 12l-4 7`);
  for (const x of [-40, 40]) oval(c, x, -11, 3, 3, cream);
  shape(c, '#713a28', 'M-15 -6V-18Q0 -40 15 -18V-6L0 3Z');
  line(c, ink, 17, 'M0 -18L20 -76');
  line(c, '#986ccd', 11, 'M0 -18L20 -76');
  line(c, cream, 4, 'M-3 -20L16 -75');
  oval(c, 0, -14, 11, 11, ink);
  oval(c, 0, -14, 8, 8, honey);
  oval(c, -2, -16, 4, 4, cream);
  c.save();
  c.translate(17, -75);
  c.rotate(-0.14);
  shape(c, '#a72821', 'M-32 -12H29L35 -6V6L30 13H-31L-36 5V-7Z', 4);
  cut(c, '#f85328', 'M-31 -10H29V3H-31Z');
  line(c, '#ffefab', 4, 'M-24 -6H23');
  for (const x of [-30, 28]) {
    shape(c, honey, `M${x - 4} -12h9v25h-9Z`, 2);
    line(c, cream, 4, `M${x} -10v9`);
  }
  flare(c, -26, -9, 9);
  c.restore();
  line(c, '#ffd366', 4, 'M-38 -39L-26 -50L-14 -39M-37 -51L-26 -61L-15 -51');
}

export function paintGate(c: Canvas, moon: boolean) {
  const tint = moon ? '#5feaff' : '#ceb4ff';
  shape(c, '#24346a', 'M-59 -4L-38 -16H40L59 -3V10L29 26H-30L-59 10Z', 4);
  cut(c, '#4b668b', 'M-57 -2L-27 10H28L57 -2L28 19H-28Z');
  line(c, '#dba255', 3, 'M-58 1L-28 14H28L57 1');
  oval(c, 0, -5, 55, 15, tint);
  shape(c, moon ? '#155593' : '#5046a3', 'M-43 -5V-56A43 43 0 0 1 43 -56V-5Q0 13 -43 -5Z');
  glow(c, 0, -22, 46, moon ? '#45ebff' : '#b482ff');
  line(c, '#89e3ff', 3, 'M-29 -21Q-42 -73 6 -79M27 -58Q42 -7 -13 -12');
  line(c, '#ddfcff', 2, 'M-28 -42Q-26 -66 -8 -69M21 -30Q14 -18 -5 -18');
  for (const [w, color] of [
    [18, ink],
    [13, '#956248'],
    [7, '#ffcf6a'],
    [2, cream],
  ] as const)
    line(c, color, w, 'M-46 -5V-54A46 46 0 0 1 46 -54V-5');
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    shape(c, '#274171', 'M35 -36L45 -50L56 -38V1L45 7L35 2Z');
    cut(c, '#78bcd4', 'M37 -32L45 -45V3L37 0Z');
    shape(c, gold, 'M32 -7L56 -10L61 -3L58 6L44 11L31 6Z', 2);
    cut(c, '#a86841', 'M32 0L44 4L60 -2L58 5L44 10L32 6Z');
    shape(c, tint, 'M46 -73L56 -56L46 -41L37 -56Z', 2);
    cut(c, '#fff7cb', 'M46 -71V-49L39 -56Z');
    c.restore();
  }
  shape(c, gold, 'M-15 -97L0 -113L15 -97L0 -84Z');
  cut(c, cream, 'M-14 -97L0 -111V-86Z');
  if (moon) cut(c, cream, 'M6 -70A21 21 0 1 0 20 -38A21 21 0 0 1 6 -70Z');
  else flare(c, 0, -48, 23);
  flare(c, 20, -68, 5);
  flare(c, -23, -28, 4);
  line(c, cream, 3, 'M-20 1Q0 6 20 1');
}

export function paintShell(c: Canvas, stage: number) {
  // Fan ribs shaded on one side, a deep lower valve and a separate pearlescent centre.
  shape(c, '#1d5761', 'M-58 1L-45 -13L-12 -16L19 -11L46 -17L58 9L42 23L-21 29L-51 18Z');
  cut(c, '#438e82', 'M-56 2L-43 -10L-24 -11L-39 12ZM19 21L54 -1L55 8L39 20Z');
  c.save();
  if (!stage) c.scale(1, 0.28);
  const fan = 'M-45 -6Q-69 -35 -46 -45Q-48 -66 -22 -64Q0 -88 22 -64Q48 -66 46 -45Q69 -35 45 -6L0 11Z';
  shape(c, '#f6a16f', fan, 6);
  line(c, '#ffebbd', 3, fan);
  cut(
    c,
    '#bc5360',
    'M-45 -9L-51 -32L-19 -13L-41 -50L-9 -16L-21 -63L0 -20L21 -63L11 -12L45 -42L24 -10L53 -30L42 -2L0 14Z',
  );
  line(c, '#ffe6ac', 3, 'M-18 -58L-8 -28M-40 -40L-27 -26M24 -57L11 -24M42 -42L28 -25');
  cut(c, '#ffe6ba', 'M-11 -61Q0 -75 11 -61L0 -32Z');
  c.restore();
  shape(c, '#aa4658', 'M-53 -10L-30 -23H31L53 -10Q44 27 0 24Q-45 25 -53 -10Z');
  oval(c, 0, -10, 49, 16, '#ffc992');
  oval(c, 0, -10, 42, 12, '#6c344b');
  if (stage) {
    const radius = 10 + stage * 4;
    const hue = ['', '#e1f8ff', '#2ebaff', '#ffb12e'][stage];
    const y = -8 - radius;
    glow(c, 0, y, 48, hue);
    oval(c, 0, y, radius + 2, radius + 2, '#ffffda');
    const g = c.createRadialGradient(-6, y - 7, 1, 0, y, radius);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.49, hue);
    g.addColorStop(0.78, ['', '#89aada', '#4651ce', '#e36825'][stage]);
    g.addColorStop(1, hue);
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, y, radius, 0, Math.PI * 2);
    c.fill();
    flare(c, -radius * 0.48, y - radius * 0.4, 9, '#ffffff');
    if (stage === 3) flare(c, 26, y - 15, 12);
  }
  cut(c, '#f28c71', 'M-51 -8Q0 19 51 -8Q40 23 0 21Q-42 23 -51 -8Z');
  line(c, '#fff1bc', 4, 'M-49 -8Q0 16 49 -8');
  line(c, '#be5663', 3, 'M-35 2L-25 14M-16 7L-12 18M0 8V19M16 7L12 18M35 2L25 14');
  if (!stage) cut(c, '#ffbd84', 'M-47 -8Q0 -35 47 -8Q0 12 -47 -8Z');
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
