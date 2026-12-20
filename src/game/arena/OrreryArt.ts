import type Phaser from 'phaser';
import { bakeCanvasTexture } from '../art/SpriteAtlas.ts';
import { cut, line, ring } from './Landscape.ts';
import { cream, flare, glow, gold, ink, oval, part, printDevice, shade, shape } from './DeviceArt.ts';

export function prepareOrrery(scene: Phaser.Scene) {
  printDevice(scene, 'orrery-stand', (c) => {
    const brass = shade(c, -49, 0, 96, 0, '#a05639', '#ffe599', '#b67840', '#653745', '#f0a255');
    shape(
      c,
      shade(c, -54, 0, 108, 0, '#28325e', '#5476a2', '#304675', '#152042'),
      'M-54 -8H54V7C52 34 -52 34 -54 7Z',
      4,
    );
    line(c, '#df994f', 3, 'M-53 2C-47 25 47 25 53 2');
    oval(c, 0, -8, 56, 21, ink);
    oval(c, 0, -8, 53, 18, brass);
    oval(c, 0, -9, 43, 14, '#171f49');
    oval(c, 0, -7, 37, 10, '#6882ad');
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      shape(c, brass, 'M13 -10Q53 -26 51 -69L61 -58Q62 -23 32 -2Z');
      line(c, cream, 2, 'M20 -11Q49 -27 52 -51');
      shape(c, gold, 'M48 -61L55 -73L63 -61L55 -49Z', 2);
      c.restore();
    }
    shape(c, brass, 'M-13 -38L-11 -24L-26 -10Q0 4 26 -10L11 -24L13 -38Z');
    line(c, cream, 3, 'M-18 -10L-6 -22');
    shape(c, '#8effff', 'M-9 13L0 6L9 13L0 21Z', 2);
    glow(c, 0, -63, 58, '#58cfff');
    oval(c, 0, -63, 36, 36, ink);
    const sky = c.createRadialGradient(-14, -82, 1, 1, -62, 36);
    sky.addColorStop(0, '#93f6ff');
    sky.addColorStop(0.41, '#327ec6');
    sky.addColorStop(0.86, '#25256b');
    sky.addColorStop(1, '#679dda');
    oval(c, 0, -63, 34, 34, sky);
    line(c, '#e6faff', 3, 'M-27 -73Q-24 -85 -13 -89');
    line(c, '#78c9f9', 1.5, 'M-28 -49L-15 -55L-9 -42L6 -48L23 -41');
    flare(c, -15, -55, 4);
    flare(c, 23, -75, 5);
    flare(c, 7, -48, 3);
  });
  part(scene, 'orrery-dial', 120, (c) => {
    ring(c, ink, 11, 46);
    ring(c, '#b0653d', 7, 46);
    ring(c, gold, 4, 47);
    for (let i = 0; i < 24; i++) {
      if (i % 8 === 0) {
        shape(c, gold, 'M0 -59L9 -46L0 -34L-9 -46Z', 2);
        cut(c, '#fffbdd', 'M0 -57V-38L-6 -46Z');
      } else line(c, cream, 2, 'M0 -49V-44');
      c.rotate(Math.PI / 12);
    }
  });
  part(scene, 'orrery-equator', 128, (c) => {
    c.rotate(-0.48);
    const path = 'M-54 -3C-74 23 74 23 54 -3';
    line(c, ink, 9, path);
    line(c, '#d67c45', 5, path);
    line(c, cream, 2, 'M-54 -4C-74 21 74 21 54 -4');
    oval(c, 38, 13, 6, 6, ink);
    oval(c, 38, 12, 5, 5, '#95ffff');
  });
  part(scene, 'orrery-star', 78, (c) => {
    glow(c, 0, 0, 38, '#75efff');
    shape(c, '#61e6ff', 'M0 -26L7 -7L21 0L7 7L0 26L-7 7L-21 0L-7 -7Z', 2, '#123975');
    cut(c, '#fffad8', 'M0 -26L1 0L-7 -7ZM21 0H0L7 -7ZM0 26V0L7 7ZM-21 0H0L-7 7Z');
    flare(c, 0, 0, 15, '#fff');
  });
  bakeCanvasTexture(scene, 'orrery-tail', 180, 48, (c) => {
    cut(
      c,
      shade(c, 0, 0, 178, 0, '#5496ff00', '#66f3ffbf', '#ffffff'),
      'M0 24Q80 24 168 9L180 24L168 39Q80 25 0 24',
    );
    line(c, '#d3ffff', 2, 'M120 10L150 4M81 33L142 42');
  });
  bakeCanvasTexture(scene, 'orrery-frost', 256, 256, (c) => {
    c.translate(128, 128);
    ring(c, '#58bdf866', 28, 99);
    ring(c, '#c0fdff', 3, 109);
    for (let i = 0; i < 12; i++) {
      cut(c, '#a7f7ff', 'M0 -127L7 -96L0 -67L-7 -96Z');
      cut(c, '#ffffff', 'M0 -127L0 -80L-7 -96Z');
      line(c, '#90ddff', 3, 'M-8 -63L0 -71L8 -63');
      c.rotate(Math.PI / 6);
    }
  });
}
