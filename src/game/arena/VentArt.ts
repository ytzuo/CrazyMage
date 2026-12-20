import type Phaser from 'phaser';
import { bakeCanvasTexture } from '../art/SpriteAtlas.ts';
import { drawFlameTongue, SPELL_VARIANTS } from '../art/SpellTextures.ts';
import { cut, line } from './Landscape.ts';
import { printDevice, shade, oval, shape, glow, gold, cream, ink, part, type Canvas } from './DeviceArt.ts';

export const plumes = Array.from({ length: SPELL_VARIANTS.fireTongue }, (_, i) => 'vent-plume-' + i);
export const halfWidth = 160,
  halfHeight = 96;

// A recessed pit and its hot overlay use exactly the same apertures.
function grate(c: Canvas, lit: boolean) {
  c.translate(180, 118);
  c.lineJoin = 'round';
  const rim = 'M-160 -82L-146 -96H146L160 -82V82L146 96H-146L-160 82Z';
  if (!lit) {
    line(c, '#140f1b99', 13, rim);
    shape(c, shade(c, 0, -96, 0, 192, '#795243', '#543634', '#9a6046'), rim, 4);
    line(c, '#cb8957', 2, 'M-157 -81L-145 -93H145M-144 92H144L156 81');
    shape(c, '#150f1b', 'M-145 -80H145V80H-145Z', 4);
    for (const y of [-88, 88]) {
      for (const x of [-139, -66, 0, 66, 139]) {
        oval(c, x, y, 5, 5, ink);
        oval(c, x, y - 1, 3, 3, '#c38a62');
      }
    }
    for (const x of [-152, 152]) {
      for (const y of [-60, -45, 45, 60]) line(c, '#e3a557', 4, `M${x - 5} ${y - 4}l10 8`);
    }
    // The dark undersides of the bars are visible through the hot slots.
    for (let x = -144; x <= 144; x += 36) {
      cut(c, '#372430', `M${x - 6} -80h13v159h-13Z`);
      line(c, '#865541', 2, `M${x - 5} -79v158`);
      line(c, '#191422', 3, `M${x + 6} -79v158`);
    }
    for (const y of [-27, 27]) {
      line(c, '#17121c', 15, `M-145 ${y + 4}h290`);
      line(c, '#543c3e', 9, `M-145 ${y}h290`);
      line(c, '#ae7555', 2, `M-145 ${y - 4}h290`);
    }
  } else {
    line(c, '#ffbd55', 3, rim);
    for (const x of [-145, 145]) glow(c, x, 0, 35, '#ff711a');
  }
  for (let row = 0; row < 3; row++) {
    const y = (row - 1) * 54;
    for (let col = 0; col < 8; col++) {
      const x = col * 36 - 126;
      const hot = shade(c, 0, y - 19, 0, 42, '#59172a', '#ff6616', '#fff292');
      const coal = shade(c, 0, y - 15, 0, 36, '#140c18', '#47171c', '#b03719');
      cut(c, lit ? hot : coal, `M${x - 10} ${y - 18}h20v39h-20Z`);
      if (!lit) {
        const h = (row * 5 + col * 7) % 11;
        oval(c,x-5+h,y+16,5+h*.25,2+h*.13,'#e55a24');
        if(h>4)oval(c,x+2-h*.7,y+9-h*1.8,1.4,1.4,'#ffb652');
      } else glow(c, x, y + 10, 31, '#ff8421');
    }
  }
}

export function prepareVents(scene: Phaser.Scene) {
  bakeCanvasTexture(scene, 'vent-grate', 360, 236, (c) => grate(c, false));
  bakeCanvasTexture(scene, 'vent-heat', 360, 236, (c) => grate(c, true));
  bakeCanvasTexture(scene, 'vent-smoke', 86, 126, (c) => {
    c.translate(43, 122);
    const vapor = shade(c, 0, 0, 0, -119, '#fdb179', '#edd5bb', '#c7c4ca90', '#b5b3c000');
    cut(c, vapor, 'M-7 0C14 -24 -34 -29 -15 -60C-1 -80 17 -65 4 -115C42 -92 23 -61 3 -51C-13 -39 24 -20 5 0Z');
    cut(c, vapor, 'M-1 -14Q22 -21 15 -42C39 -32 24 -15 -1 -14M-18 -49Q-33 -67 -17 -83Q-22 -70 -8 -65Z');
  });
  printDevice(scene, 'vent-switch', (c) => {
    const metal = shade(c, -50, 0, 100, 0, '#63343a', '#b86c43', '#573345', '#39222e');
    shape(c, metal, 'M-50 -12L-29 -29H29L50 -12V11L28 26H-28L-50 11Z', 4);
    shape(c, shade(c, 0, -32, 0, 40, '#ffdd83', '#c87d39', '#8f4027'), 'M-50 -12L-29 -31H29L50 -12L28 7H-28Z');
    line(c, cream, 3, 'M-46 -12L-27 -28H27');
    shape(c, '#362033', 'M-35 -13L-23 -23H23L35 -13L20 -4H-20Z', 2);
    line(c, '#ff932c', 3, 'M-26 -13H26');
    for (const x of [-18, -6, 6, 18]) line(c, gold, 5, `M${x + 3} 12l-6 9`);
    for (const x of [-40, 40]) oval(c, x, -10, 3, 3, cream);
    shape(c, '#9d543b', 'M-15 0V-17Q0 -36 15 -17V0L0 6Z');
  });
  part(scene, 'vent-arm', 170, (c) => {
    shape(c, shade(c, -7, 0, 14, 0, '#6d5973', '#fff4cf', '#914f3e'), 'M-9 -10L-7 -63H7L9 -10Z');
    shape(
      c,
      shade(c, 0, -79, 0, 27, '#ffae50', '#f04a25', '#a31c20', '#621d32'),
      'M-29 -79H29L36 -73V-59L29 -53H-29L-36 -59V-73Z',
      4,
    );
    line(c, cream, 4, 'M-20 -73H18');
    for (const x of [-28, 28]) {
      shape(c, shade(c, 0, -79, 0, 26, cream, gold, '#b25424'), `M${x - 4} -79h8v26h-8Z`, 2);
    }
    oval(c, 0, 0, 13, 13, ink);
    oval(c, 0, 0, 10, 10, '#f59c44');
    oval(c, -2, -3, 6, 6, cream);
    line(c, '#944530', 3, 'M-5 -2L5 1');
  });
  // Bake side licks into each jet using the same four frames as spell fire.
  plumes.forEach((key, i) =>
    bakeCanvasTexture(scene, key, 100, 96, (c) => {
      for (const side of [-1, 1]) {
        c.save();
        c.translate(50 + side * 17, 82);
        c.rotate(side * 0.27);
        c.scale(0.56, 0.44 + 0.16 * Math.sin(i + side));
        c.translate(-32, -84);
        drawFlameTongue(c, i + side + 2);
        c.restore();
      }
      c.translate(18, 0);
      drawFlameTongue(c, i);
    }),
  );
}
