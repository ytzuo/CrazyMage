import type Phaser from 'phaser';
import { bakeCanvasTexture } from '../art/SpriteAtlas.ts';
import { cut, line } from './Landscape.ts';
import { cream, flare, glow, gold, ink, oval, part, printDevice, shade, shape, type Canvas } from './DeviceArt.ts';

function base(c: Canvas) {
  const stone = shade(c, -48, 0, 96, 0, '#37294f', '#8975ab', '#463567', '#201b3d');
  const copper = shade(c, -25, 0, 50, 0, '#8b4532', '#ffdd81', '#d67338', '#743646', '#ec9e47');
  shape(c, stone, 'M-50 -3L-25 -21H25L50 -3V12L22 29H-22L-50 12Z', 4);
  cut(c, '#251e40', 'M-21 10H22V27H-21Z');
  line(c, '#df9251', 3, 'M-48 6L-22 21H22L48 6');
  shape(c, shade(c, 0, -25, 0, 42, '#563f78', '#ac8bd2', '#735389'), 'M-50 -3L-25 -23H25L50 -3L22 14H-22Z');
  line(c, '#ebdcff', 3, 'M-46 -3L-23 -20H21M-44 -2L-20 11H15');
  for (const x of [-38, 38]) {
    oval(c, x, -2, 5, 4, ink);
    oval(c, x, -3, 3, 2, gold);
  }
  oval(c, 0, -4, 31, 12, ink);
  oval(c, 0, -6, 28, 10, copper);
  shape(c, stone, 'M-17 -9V-50H17V-9Q0 -1 -17 -9Z');
  for (let i = 0; i < 3; i++) {
    c.save();
    c.translate(0, -i * 11);
    shape(c, copper, 'M-22 -21Q0 -11 22 -21V-13Q0 -2 -22 -13Z', 2);
    line(c, '#ffe797', 2, 'M-19 -19Q-11 -15 -4 -16');
    c.restore();
  }
  shape(c, '#372a60', 'M-27 -48L0 -57L27 -48V-40L0 -32L-27 -40Z');
  line(c, gold, 3, 'M-25 -46L0 -39L25 -46');
  oval(c, 0, -48, 24, 7, ink);
  oval(c, 0, -49, 18, 4, '#83efff');
  shape(c, '#513783', 'M-12 14L0 6L12 14L0 26Z', 2);
  cut(c, '#9effff', 'M0 8V23L-9 14Z');
}

// Local origin at the bearing; mirror this arm for the opposite claw.
function claw(c: Canvas) {
  shape(
    c,
    shade(c, 1, -56, 31, 36, '#fff5a8', '#efa748', '#bf6239', '#492846'),
    'M-5 -6L10 -19L6 -32L18 -58L30 -32L24 -9L4 7Z',
    3.5,
  );
  cut(c, '#fff8bc', 'M8 -32L18 -55L17 -27L12 -18Z');
  cut(c, '#9f4430', 'M18 -26L28 -32L22 -10L3 4Z');
  shape(c, '#423067', 'M13 -25L26 -31L21 -16L10 -9Z', 1.6);
  line(c, '#90faff', 2.5, 'M16 -22L21 -25L18 -18');
  oval(c, 0, 0, 10, 10, ink);
  oval(c, 0, 0, 7.5, 7.5, gold);
  oval(c, 1, 1, 5, 5, '#8e452f');
  oval(c, -2, -2, 2, 2, cream);
}

function charge(c: Canvas) {
  glow(c, 0, 0, 44, '#61eaff');
  oval(c, 0, 0, 22, 22, '#27194f');
  oval(c, 0, 0, 20, 20, '#c1ffff');
  const g = c.createRadialGradient(-8, -11, 1, 0, 0, 19);
  g.addColorStop(0, '#a7ffff');
  g.addColorStop(0.4, '#299dff');
  g.addColorStop(0.82, '#5233bc');
  g.addColorStop(1, '#20dcff');
  oval(c, 0, 0, 18, 18, g);
  shape(c, '#fff9bd', 'M3 -16L-10 2H-2L-5 15L11 -4H3L8 -16Z', 1.5, '#282563');
  line(c, '#afffff', 2, 'M7 14Q14 11 15 5');
  flare(c, -13, -12, 7, '#fff');
}
function arc(c: Canvas, path: string) {
  line(c, '#7551f86b', 16, path);
  line(c, '#6fbaff', 7, path);
  line(c, '#efffff', 3, path);
}
export const arcs = ['storm-wire-0', 'storm-wire-1', 'storm-wire-2'];
export const sparks = ['storm-spark-0', 'storm-spark-1', 'storm-spark-2'];

export function prepareConductors(scene: Phaser.Scene) {
  printDevice(scene, 'storm-rod', base);
  part(scene, 'storm-claw', 124, claw);
  part(scene, 'storm-ball', 90, charge);
  part(scene, 'storm-pulse', 70, (c) => {
    glow(c, 0, 0, 34, '#8fedff');
    flare(c, 0, 0, 13, '#fff');
    cut(c, '#efffff', 'M-33 0L0 -4L33 0L0 4Z');
  });
  arcs.forEach((key, i) => {
    bakeCanvasTexture(scene, key, 512, 48, (c) => {
      c.lineJoin = 'round';
      const paths = [
        'M0 24L45 18L86 29L122 15L111 27L177 19L220 31L292 18L307 26L375 14L363 27L426 20L455 29L512 24',
        'M0 24L32 29L69 15L108 25L178 30L166 17L242 25L283 33L304 20L344 30L421 18L411 28L465 19L512 24',
        'M0 24L60 26L98 17L89 28L135 20L195 24L216 15L209 27L277 20L323 29L376 19L424 30L476 23L512 24',
      ];
      arc(c, paths[i]);
      line(
        c,
        '#9bddff',
        2,
        [
          'M177 19L158 11L140 14L123 3M426 20L442 38L470 42',
          'M69 15L56 7H35M344 30L382 39L409 34L423 45',
          'M135 20L169 32L162 35L199 43M376 19L368 9L334 5',
        ][i],
      );
    });
    bakeCanvasTexture(scene, sparks[i], 150, 148, (c) => {
      c.translate(75, 122);
      c.lineJoin = 'round';
      glow(c, 0, -91, 55, '#679cff');
      const offset = (i - 1) * 8;
      for (const side of [-1, 1]) {
        c.save();
        c.scale(side, 1);
        arc(c, `M13 -95L${32 + offset} -105L30 -91L54 -83`);
        line(c, '#ccefff', 2, `M43 -76L${36 - offset} -58L47 -57L32 -38`);
        flare(c, 54, -83, 6, '#ffffff');
        c.restore();
      }
      arc(c, `M0 -84L${-12 + offset} -61L6 -64L-5 -35L${13 - offset} -39L0 1`);
      glow(c, 0, 0, 25, '#60ebff');
    });
  });
}
