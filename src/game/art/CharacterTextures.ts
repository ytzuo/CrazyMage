import { prepareAstrolabeTextures } from './AstrolabeTextures';
import { prepareWeaverTextures } from './WeaverTextures';
import { prepareGuardianTextures } from './GuardianTextures';
import { paintCoreEnemyCanvas, paintTripleArtilleryCanvas, paintVariantDetails } from './EnemyModelDetails';
import { prepareSpecialEnemyTextures } from './SpecialEnemyTextures';
import { prepareEnemyLegTextures } from './EnemyLegTextures';
import { prepareMageLegTextures, paintMageLegCanvas } from './MageLegTextures';
import type Phaser from 'phaser';
import type { EnemyKind } from '../enemies/roster';
import { SCHOOLS, type School } from '../upgrades/definitions';
import type { EnemyVariant } from '../enemies/variants';

type Ctx = CanvasRenderingContext2D;
const INK = '#1d202c';
const hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;

function poly(c: Ctx, pts: number[], fill: string | CanvasGradient, stroke = INK, lw = 2): void {
  c.fillStyle = fill;
  c.strokeStyle = stroke;
  c.lineWidth = lw;
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fill();
  if (lw > 0) c.stroke();
}

export const MAGE_PALETTES = {
  fire: { robe: 0xa54b3c, light: 0xe18a59, dark: 0x602e38, trim: 0xffd19a, crystal: 0xffae55 },
  ice: { robe: 0x4c8ba7, light: 0xa3d6dd, dark: 0x2d526d, trim: 0xe0faff, crystal: 0x9deaff },
  lightning: { robe: 0x735aab, light: 0xb59ace, dark: 0x3f315f, trim: 0xf6dfa0, crystal: 0xffe77a },
} as const;
export type CharacterGender = 'male' | 'female';
export const mageBodyTexture = (school: School, gender: CharacterGender = 'male'): string =>
  gender === 'female' ? `mage-body-${school}-female-detail` : school === 'fire' ? 'mage-body-detail' : `mage-body-${school}-detail`;
export const mageStaffTexture = (school: School): string =>
  school === 'fire' ? 'mage-staff-detail' : `mage-staff-${school}-detail`;
export type SchoolArtwork = Record<School, { body: string; staff: string }>;

/** Paint upgraded Canvas 2D player mage body (128x192); shared across battle, launcher, and build card. */
export function paintMageBodyCanvas(c: Ctx, school: School, gender: CharacterGender, limbs: boolean): void {
  const palette = MAGE_PALETTES[school];
  const robeHex = hex(palette.robe);
  const lightHex = hex(palette.light);
  const darkHex = hex(palette.dark);
  const trimHex = hex(palette.trim);
  const crystalHex = hex(palette.crystal);
  c.lineJoin = 'round';
  c.lineCap = 'round';

  if (limbs) {
    for (const x of [42, 67]) paintMageLegCanvas(c, palette, x);
  }

  // Flowing school robe with directional gradient folds
  const robePts = gender === 'female'
    ? [46, 112, 81, 112, 92, 164, 78, 177, 63, 172, 45, 178, 29, 165]
    : [43, 112, 85, 112, 97, 166, 78, 174, 63, 169, 47, 175, 30, 166];
  const robeGrad = c.createLinearGradient(32, 112, 94, 174);
  robeGrad.addColorStop(0, lightHex);
  robeGrad.addColorStop(0.42, robeHex);
  robeGrad.addColorStop(1, darkHex);
  poly(c, robePts, robeGrad, INK, 2.2);

  // Highlight front fold & shadow pleat
  poly(c, [43, 118, 57, 126, 49, 167, 33, 164], lightHex, robeHex, 1.2);
  poly(c, [71, 119, 83, 116, 93, 165, 77, 170], darkHex, darkHex, 1);

  // Gilded robe vertical embroidery & bottom hem trim
  c.strokeStyle = trimHex;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(44, 128);
  c.lineTo(39, 160);
  c.moveTo(56, 135);
  c.lineTo(53, 165);
  c.stroke();
  c.strokeStyle = `${trimHex}cc`;
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(35, 165);
  c.lineTo(48, 171);
  c.lineTo(63, 167);
  c.lineTo(78, 171);
  c.lineTo(89, 164);
  c.stroke();

  // Left sleeve & hand
  poly(c, [43, 113, 31, 125, 29, 146, 41, 149, 49, 123], robeGrad, INK, 2);
  c.fillStyle = '#e8c39d';
  c.strokeStyle = INK;
  c.lineWidth = 1.6;
  c.beginPath();
  c.roundRect(30, 141, 11, 10, 4);
  c.fill();
  c.stroke();

  // Leather belt, forged gold buckle & stitched spell satchel
  c.fillStyle = '#4e3c32';
  c.strokeStyle = INK;
  c.lineWidth = 1.8;
  c.beginPath();
  c.roundRect(41, 127, 44, 9.5, 2.5);
  c.fill();
  c.stroke();
  const buckle = c.createLinearGradient(59, 126, 69, 136);
  buckle.addColorStop(0, '#fff2c4');
  buckle.addColorStop(0.5, '#d6b06d');
  buckle.addColorStop(1, '#8c6838');
  c.fillStyle = buckle;
  c.strokeStyle = INK;
  c.lineWidth = 1.5;
  c.fillRect(58.5, 126.5, 11, 10);
  c.strokeRect(58.5, 126.5, 11, 10);

  const pouch = c.createLinearGradient(75, 132, 88, 148);
  pouch.addColorStop(0, '#a87854');
  pouch.addColorStop(1, '#634131');
  c.fillStyle = pouch;
  c.strokeStyle = INK;
  c.lineWidth = 1.6;
  c.beginPath();
  c.roundRect(75, 132, 13.5, 15.5, 3);
  c.fill();
  c.stroke();
  c.strokeStyle = '#e0b379';
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(77, 137.5);
  c.lineTo(86.5, 137.5);
  c.stroke();

  // Sculpted shoulder capelet collar with school gem clasp
  const collar = c.createLinearGradient(42, 104, 84, 124);
  collar.addColorStop(0, '#d8e7ee');
  collar.addColorStop(0.6, '#aebfce');
  collar.addColorStop(1, '#798da1');
  poly(c, [41, 112, 63, 124, 85, 112, 79, 103, 47, 103], collar, INK, 2);
  poly(c, [48, 112, 63, 120, 56, 129], lightHex, INK, 1.4);
  poly(c, [63, 113, 67, 118, 63, 123, 59, 118], crystalHex, INK, 1.3);

  // Female cascading golden curls with warm honey shadows & champagne specular sheen
  if (gender === 'female') {
    const hairGrad = c.createLinearGradient(32, 88, 96, 154);
    hairGrad.addColorStop(0, '#f5cc6c');
    hairGrad.addColorStop(0.55, '#d69d3c');
    hairGrad.addColorStop(1, '#9c6827');
    poly(c, [42, 91, 55, 88, 51, 116, 47, 134, 43, 151, 31, 148, 34, 129, 31, 112, 36, 99], hairGrad, INK, 1.8);
    poly(c, [75, 89, 87, 94, 95, 109, 91, 125, 97, 140, 88, 154, 78, 148, 81, 130, 77, 112], hairGrad, INK, 1.8);
    for (let i = 0; i < 4; i++) {
      const y = 103 + i * 14;
      for (const x of [i % 2 ? 38 : 42, i % 2 ? 89 : 85]) {
        c.fillStyle = '#996428';
        c.beginPath();
        c.arc(x, y, 8, 0, Math.PI * 2);
        c.fill();
        const cg = c.createRadialGradient(x - 2, y - 2, 1, x, y, 7);
        cg.addColorStop(0, '#ffeba3');
        cg.addColorStop(0.55, '#e6b450');
        cg.addColorStop(1, '#a8702c');
        c.fillStyle = cg;
        c.beginPath();
        c.arc(x, y - 1, 6.6, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = 'rgba(255, 246, 204, 0.85)';
        c.lineWidth = 1.4;
        c.beginPath();
        c.arc(x - 1, y - 1.5, 4.2, -Math.PI * 0.85, -Math.PI * 0.2);
        c.stroke();
      }
    }
  }

  // Warm shaded face
  c.fillStyle = '#a8745a';
  c.strokeStyle = INK;
  c.lineWidth = 1.8;
  c.beginPath();
  c.roundRect(45, 90, 38, 27, 9);
  c.fill();
  c.stroke();
  const skin = c.createRadialGradient(58, 97, 3, 63, 102, 22);
  skin.addColorStop(0, '#ffe2be');
  skin.addColorStop(0.65, '#ebc298');
  skin.addColorStop(1, '#c99672');
  c.fillStyle = skin;
  c.beginPath();
  c.roundRect(47, 89, 34, 25, 8);
  c.fill();

  // Hair bangs
  const bangCol = gender === 'female' ? '#ebb956' : '#5e4539';
  poly(c, [45, 88, 60, 88, 45, 104], bangCol, INK, 1.4);
  poly(c, [81, 88, 68, 89, 81, 104], bangCol, INK, 1.4);

  // Expressive eyes with dual catchlights
  for (const ex of [53, 69]) {
    c.fillStyle = INK;
    c.beginPath();
    c.roundRect(ex, 97.5, 5.5, 8.5, 2.2);
    c.fill();
    c.fillStyle = '#ffffff';
    c.fillRect(ex + 1, 98.5, 2.2, 2.2);
    c.fillStyle = 'rgba(255,255,255,0.65)';
    c.fillRect(ex + 3, 103, 1.3, 1.3);
  }
  c.strokeStyle = '#9e6858';
  c.lineWidth = 1.3;
  c.beginPath();
  c.moveTo(61, 110);
  c.quadraticCurveTo(63.5, 111.5, 66.5, 110);
  c.stroke();
  if (gender === 'female') {
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(50.5, 98.5);
    c.lineTo(56.5, 96.5);
    c.moveTo(71, 96.5);
    c.lineTo(76.5, 98.5);
    c.stroke();
    c.fillStyle = 'rgba(232, 132, 128, 0.42)';
    c.beginPath();
    c.ellipse(51, 107, 4.5, 2.5, 0, 0, Math.PI * 2);
    c.ellipse(76, 107, 4.5, 2.5, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = trimHex;
    c.beginPath();
    c.arc(81, 108, 2.6, 0, Math.PI * 2);
    c.fill();
  } else {
    c.strokeStyle = '#574036';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(51.5, 95.5);
    c.lineTo(58.5, 94.5);
    c.moveTo(68, 94.5);
    c.lineTo(75, 95.5);
    c.stroke();
  }

  // Sculpted pointed wizard hat with shaded cone, gilded hatband & glowing school crest
  const hatGrad = c.createLinearGradient(34, 38, 86, 90);
  hatGrad.addColorStop(0, lightHex);
  hatGrad.addColorStop(0.45, robeHex);
  hatGrad.addColorStop(1, darkHex);
  poly(c, [33, 88, 52, 40, 63, 34, 68, 50, 86, 88], hatGrad, INK, 2.2);
  poly(c, [37, 86, 53, 43, 60, 40, 53, 85], lightHex, lightHex, 0.8);
  poly(c, [66, 51, 83, 86, 65, 84], darkHex, darkHex, 0.8);

  // Gilded hatband & brass buckle
  c.fillStyle = '#9c7848';
  c.strokeStyle = INK;
  c.lineWidth = 1.6;
  c.beginPath();
  c.roundRect(35, 81.5, 49, 7.5, 2);
  c.fill();
  c.stroke();
  c.fillStyle = '#f5dea4';
  c.fillRect(58.5, 81.5, 9, 7.5);
  c.strokeRect(58.5, 81.5, 9, 7.5);

  // Curved hat brim with luminous trim edge
  const brim = c.createLinearGradient(24, 86, 98, 99);
  brim.addColorStop(0, robeHex);
  brim.addColorStop(0.5, darkHex);
  brim.addColorStop(1, '#1d1c2b');
  poly(c, [27, 88, 42, 85, 82, 85, 99, 91, 93, 99, 36, 98, 24, 93], brim, INK, 2.2);
  c.strokeStyle = trimHex;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(29, 89.5);
  c.quadraticCurveTo(60, 93, 92, 91);
  c.stroke();

  // Glowing school crest on hat cone
  const crestGlow = c.createRadialGradient(63, 66, 2, 63, 66, 16);
  crestGlow.addColorStop(0, `${crystalHex}aa`);
  crestGlow.addColorStop(1, `${crystalHex}00`);
  c.fillStyle = crestGlow;
  c.beginPath();
  c.arc(63, 66, 16, 0, Math.PI * 2);
  c.fill();

  if (school === 'fire') {
    poly(c, [60, 57, 56, 69, 63, 67, 67, 73, 70, 63, 64, 52], crystalHex, trimHex, 1.5);
  } else if (school === 'ice') {
    c.strokeStyle = crystalHex;
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(56, 60);
    c.lineTo(70, 72);
    c.moveTo(56, 72);
    c.lineTo(70, 60);
    c.moveTo(63, 55);
    c.lineTo(63, 77);
    c.stroke();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(63, 66, 2.4, 0, Math.PI * 2);
    c.fill();
  } else {
    poly(c, [66, 52, 56, 67, 64, 67, 59, 80, 72, 62, 65, 62], crystalHex, trimHex, 1.5);
  }
}

/** Paint upgraded Canvas 2D school staff (64x112) with wood grain, gold wrap & luminous crystal head. */
export function paintMageStaffCanvas(c: Ctx, school: School): void {
  const palette = MAGE_PALETTES[school];
  const trimHex = hex(palette.trim);
  const crystalHex = hex(palette.crystal);
  c.lineJoin = 'round';
  c.lineCap = 'round';

  // Soft crystal aura behind staff head
  const aura = c.createRadialGradient(44, 15, 2, 44, 15, 22);
  aura.addColorStop(0, `${crystalHex}bb`);
  aura.addColorStop(0.55, `${crystalHex}44`);
  aura.addColorStop(1, `${crystalHex}00`);
  c.fillStyle = aura;
  c.beginPath();
  c.arc(44, 15, 22, 0, Math.PI * 2);
  c.fill();

  // Shaded hardwood shaft
  const shaft = c.createLinearGradient(40, 20, 48, 98);
  shaft.addColorStop(0, '#9c6c4a');
  shaft.addColorStop(0.5, '#6b4532');
  shaft.addColorStop(1, '#3d2621');
  poly(c, [40, 19, 47.5, 19, 46.5, 99, 40.5, 99], shaft, INK, 2);
  c.strokeStyle = '#c99866';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(42.5, 27);
  c.lineTo(42.2, 92);
  c.stroke();

  // Gold grip wraps
  c.strokeStyle = '#ebd094';
  c.lineWidth = 2;
  for (let y = 47; y < 70; y += 5) {
    c.beginPath();
    c.moveTo(39.5, y);
    c.lineTo(47.5, y + 2);
    c.stroke();
  }

  // Forged bronze crown cradle
  const crown = c.createLinearGradient(34, 5, 54, 28);
  crown.addColorStop(0, '#f5dc9f');
  crown.addColorStop(0.55, '#c4964f');
  crown.addColorStop(1, '#7a552a');
  poly(c, [34, 15, 44, 4, 54, 15, 50, 28, 38, 28], crown, INK, 2);
  poly(c, [38, 15, 44, 8, 50, 15, 46, 24, 42, 24], crystalHex, trimHex, 1.5);

  if (school === 'fire') {
    poly(c, [38, 23, 35, 15, 41, 10, 44, 1, 49, 10, 52, 16, 48, 25], crystalHex, trimHex, 1.5);
  } else if (school === 'ice') {
    c.strokeStyle = trimHex;
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(32, 15);
    c.lineTo(56, 15);
    c.moveTo(44, 3);
    c.lineTo(44, 27);
    c.stroke();
  } else {
    poly(c, [47, 2, 36, 17, 44, 16, 40, 29, 53, 12, 46, 13], crystalHex, trimHex, 1.5);
  }
  c.fillStyle = 'rgba(255,255,255,0.88)';
  c.beginPath();
  c.moveTo(40, 15);
  c.lineTo(44, 10);
  c.lineTo(44.5, 20);
  c.closePath();
  c.fill();

  // Gripping hand
  const hand = c.createLinearGradient(37, 56, 48, 67);
  hand.addColorStop(0, '#f5d2ab');
  hand.addColorStop(1, '#c79570');
  c.fillStyle = hand;
  c.strokeStyle = INK;
  c.lineWidth = 1.6;
  c.beginPath();
  c.roundRect(37, 57, 11.5, 10.5, 4);
  c.fill();
  c.stroke();
  c.strokeStyle = '#9e6b4f';
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(39, 61);
  c.lineTo(46, 61);
  c.moveTo(39, 64.5);
  c.lineTo(46, 64.5);
  c.stroke();
}

export function prepareMageTextures(scene: Phaser.Scene): void {
  const make = (key: string, w: number, h: number, paint: (c: Ctx) => void): void => {
    if (scene.textures.exists(key)) return;
    const t = scene.textures.createCanvas(key, w, h)!;
    paint(t.context);
    t.refresh();
  };
  for (const school of SCHOOLS) {
    const palette = MAGE_PALETTES[school];
    for (const gender of ['male', 'female'] as const) {
      const bodyKey = mageBodyTexture(school, gender);
      make(bodyKey, 128, 192, c => paintMageBodyCanvas(c, school, gender, true));
      make(`${bodyKey}-torso`, 128, 192, c => paintMageBodyCanvas(c, school, gender, false));
      prepareMageLegTextures(scene, bodyKey, palette);
    }
    make(mageStaffTexture(school), 64, 112, c => paintMageStaffCanvas(c, school));
  }
}

export const enemyTexture = (kind: EnemyKind, variant: EnemyVariant = 'normal'): string =>
  `enemy-${kind}-detail${variant === 'normal' ? '' : `-${variant}`}`;
/** Double-resolution source art keeps the original logical size and hit radius. */
export const enemyArtScale = (kind: EnemyKind, radius: number): number => radius / (kind === 'brute' ? 58 : 40);

export function prepareEnemyTextures(scene: Phaser.Scene): void {
  prepareSpecialEnemyTextures(scene);
  prepareWeaverTextures(scene);
  prepareAstrolabeTextures(scene);
  const canvasTex = (key: string, paint: (ctx: Ctx) => void): void => {
    if (scene.textures.exists(key)) return;
    const art = scene.textures.createCanvas(key, 128, 128)!;
    paint(art.context);
    art.refresh();
  };
  for (const kind of ['chaser', 'swift', 'ranged', 'brute', 'artillery'] as const) {
    canvasTex(enemyTexture(kind), ctx => paintCoreEnemyCanvas(ctx, kind));
  }
  prepareGuardianTextures(scene);
  canvasTex(enemyTexture('artillery', 'triple'), ctx => paintTripleArtilleryCanvas(ctx));
  // Distinct silhouettes and insignia remain visible through hit/ice tinting.
  const variants: [EnemyKind, EnemyVariant][] = [['chaser', 'splitter'], ['swift', 'dasher'], ['ranged', 'volley'], ['brute', 'guardian']];
  for (const [kind, variant] of variants) {
    canvasTex(enemyTexture(kind, variant), ctx => {
      ctx.drawImage(scene.textures.get(enemyTexture(kind)).getSourceImage() as HTMLCanvasElement, 0, 0);
      paintVariantDetails(ctx, variant);
    });
  }
  prepareEnemyLegTextures(scene);
}
