import type Phaser from 'phaser';
import { bakeCanvasTexture } from '../art/SpriteAtlas.ts';
import { cut, line } from './Landscape.ts';
import { flare, glow, oval, part, shade, shape, type Canvas } from './DeviceArt.ts';

// One continuous silhouette, with a light-catching edge and a recessed bolt.
function stone(c: Canvas, level: number) {
  c.translate(0, 50);
  shape(
    c,
    shade(c, -20, -92, 26, 99, '#9685c3', '#645699', '#39345c'),
    'M-29 -4L-23 -82L-7 -103L20 -88L28 -9L15 3L-17 5Z',
    3.5,
  );
  cut(c, '#342d53', 'M12 -74L19 -86L26 -10L14 1Z');
  cut(c, '#c9bcea', 'M-22 -82L-7 -101L19 -87L12 -75Z');
  cut(c, '#a99bd9', 'M-22 -81L-17 -79L-24 -4L-27 -5Z');
  line(c, '#fff1ce', 2, 'M-20 -83L-7 -99L8 -91');
  line(c, '#deb375', 3, 'M-26 -12L-16 -7L14 -9L25 -17');
  const bolt = 'M-1 -70L-20 -39H-7L-14 -16L10 -50H-3L8 -70Z';
  shape(c, '#292044', bolt, 4, '#282042');
  if (!level) return;
  glow(c, -5, -44, level === 2 ? 39 : 28, level === 2 ? '#439eff' : '#e5a65c');
  cut(c, level === 2 ? '#d6ffff' : '#ffe296', bolt);
  cut(c, '#fffce0', 'M-1 -70L-20 -39L-14 -43L3 -70Z');
}

function arc(c: Canvas, path: string) {
  line(c, '#7551f86b', 16, path);
  line(c, '#6fbaff', 7, path);
  line(c, '#efffff', 3, path);
}
export const arcs = ['storm-wire-0', 'storm-wire-1', 'storm-wire-2'];
export const stones = ['storm-spent', 'storm-ready', 'storm-charged'];

export function prepareConductors(scene: Phaser.Scene) {
  part(scene, 'storm-socket', 116, (c) => {
    oval(c, 6, 11, 50, 15, '#110c24a3');
    shape(c, '#302945', 'M-40 -4L-21 -17H22L40 -6V10L19 20H-20L-40 11Z');
    cut(c, '#61537c', 'M-38 0L-18 8V18L-38 10Z');
    shape(c, '#9484b4', 'M-40 -4L-21 -17H22L40 -6L20 10H-19Z', 2.5);
    line(c, '#e1cbdb', 2, 'M-36 -4L-18 7H-7');
    oval(c, 0, -4, 29, 9, '#241d39');
    c.translate(0, -4);
    c.scale(1, 0.27);
    glow(c, 0, 0, 31, '#66bbff');
    oval(c, 0, 0, 15, 9, '#bbfaff');
  });
  stones.forEach((key, i) => part(scene, key, 124, (c) => stone(c, i)));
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
  });
}
