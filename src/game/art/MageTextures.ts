import type Phaser from 'phaser';
import { SCHOOLS, type School } from '../upgrades/definitions';
import { paintMageLegCanvas, prepareMageLegTextures } from './MageLegTextures';
import { hasSpriteKey } from './SpriteAtlas';

type Ctx = CanvasRenderingContext2D;
const INK = '#1d202c';
const hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;

export const MAGE_ART = {
  res: 2,
  width: 128,
  height: 192,
  staffWidth: 64,
  staffHeight: 112,
  scale: 0.25,
  /** Logical pivots in 128x192 space; Player converts to world offsets via (p - center) * 0.5. */
  pivots: {
    torso: { x: 64, y: 128 },
    cape: { x: 63, y: 114 },
    head: { x: 63, y: 111 },
    leftArm: { x: 43, y: 116 },
  },
} as const;

export const MAGE_PALETTES = {
  fire: { robe: 0xa54b3c, light: 0xe18a59, dark: 0x602e38, trim: 0xffd19a, crystal: 0xffae55 },
  ice: { robe: 0x4c8ba7, light: 0xa3d6dd, dark: 0x2d526d, trim: 0xe0faff, crystal: 0x9deaff },
  water: { robe:0x147e87, light:0x6ee4d7, dark:0x10345b, trim:0xffdfab, crystal:0x74fff6 },
  lightning: { robe: 0x735aab, light: 0xb59ace, dark: 0x3f315f, trim: 0xf6dfa0, crystal: 0xffe77a },
} as const;

export type CharacterGender = 'male' | 'female';
export const mageBodyTexture = (school: School, gender: CharacterGender = 'male'): string =>
  gender === 'female' ? `mage-body-${school}-female-detail` : school === 'fire' ? 'mage-body-detail' : `mage-body-${school}-detail`;
export const mageStaffTexture = (school: School): string =>
  school === 'fire' ? 'mage-staff-detail' : `mage-staff-${school}-detail`;
export type SchoolArtwork = Record<School, { body: string; staff: string }>;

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

/** Subtle dark inner robe back-hem & understated cloak lining behind legs so original silhouette stays intact while animating cleanly. */
export function paintMageCapeCanvas(c: Ctx, school: School, gender: CharacterGender): void {
  const palette = MAGE_PALETTES[school];
  const darkHex = hex(palette.dark);
  const trimHex = hex(palette.trim);
  c.lineJoin = 'round';
  c.lineCap = 'round';

  // Understated back cloak edge hugging the original robe contour
  const backGrad = c.createLinearGradient(28, 116, 98, 176);
  backGrad.addColorStop(0, darkHex);
  backGrad.addColorStop(0.55, '#251d2e');
  backGrad.addColorStop(1, '#181322');
  const pad = gender === 'female' ? 1.5 : 0;
  c.fillStyle = backGrad;
  c.strokeStyle = INK;
  c.lineWidth = 1.65;
  c.beginPath();
  c.moveTo(43, 113);
  c.quadraticCurveTo(32 - pad, 140, 27 - pad, 167);
  c.quadraticCurveTo(44, 177, 63, 173);
  c.quadraticCurveTo(82, 177, 98 + pad, 167);
  c.quadraticCurveTo(93 + pad, 140, 84, 113);
  c.closePath();
  c.fill();
  c.stroke();

  c.strokeStyle = `${trimHex}66`;
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(29 - pad, 166.5);
  c.quadraticCurveTo(45, 174, 63, 171);
  c.quadraticCurveTo(81, 174, 96 + pad, 166.5);
  c.stroke();
}

/** Original player mage torso & flowing robe with refined velvet folds, belt/buckle/satchel & shoulder mantle. */
export function paintMageTorsoCanvas(c: Ctx, school: School, gender: CharacterGender): void {
  const palette = MAGE_PALETTES[school];
  const robeHex = hex(palette.robe);
  const lightHex = hex(palette.light);
  const darkHex = hex(palette.dark);
  const trimHex = hex(palette.trim);
  const crystalHex = hex(palette.crystal);
  c.lineJoin = 'round';
  c.lineCap = 'round';

  // Subtle dark inner robe lining visible under the front hem arch
  poly(c, [34, 163, 90, 163, 78, 176, 63, 172, 46, 176], '#1d1724', INK, 1.5);

  // Flowing school robe preserving the original silhouette with soft draped velvet shading
  const robePts = gender === 'female'
    ? [46, 112, 81, 112, 92, 164, 78, 177, 63, 172, 45, 178, 29, 165]
    : [43, 112, 85, 112, 97, 166, 78, 174, 63, 169, 47, 175, 30, 166];
  const robeGrad = c.createLinearGradient(30, 114, 96, 174);
  robeGrad.addColorStop(0, lightHex);
  robeGrad.addColorStop(0.36, robeHex);
  robeGrad.addColorStop(0.76, darkHex);
  robeGrad.addColorStop(1, '#201829');
  poly(c, robePts, robeGrad, INK, 2.0);

  // Clipped inner cloth folds, belt ambient occlusion, gilded hem & woven rim highlight
  c.save();
  c.beginPath();
  c.moveTo(robePts[0], robePts[1]);
  for (let i = 2; i < robePts.length; i += 2) c.lineTo(robePts[i], robePts[i + 1]);
  c.closePath();
  c.clip();

  const pleatLight = c.createLinearGradient(34, 122, 59, 168);
  pleatLight.addColorStop(0, `${lightHex}dd`);
  pleatLight.addColorStop(0.65, `${lightHex}52`);
  pleatLight.addColorStop(1, `${robeHex}00`);
  c.fillStyle = pleatLight;
  c.beginPath();
  c.moveTo(42, 116);
  c.quadraticCurveTo(56, 134, 52, 176);
  c.lineTo(31, 170);
  c.quadraticCurveTo(37, 140, 42, 116);
  c.closePath();
  c.fill();

  const centerFold = c.createLinearGradient(56, 134, 72, 172);
  centerFold.addColorStop(0, `${lightHex}66`);
  centerFold.addColorStop(1, `${darkHex}00`);
  c.fillStyle = centerFold;
  c.beginPath();
  c.moveTo(60, 135);
  c.quadraticCurveTo(68, 152, 66, 173);
  c.lineTo(54, 173);
  c.closePath();
  c.fill();

  const deepCrease = c.createLinearGradient(68, 122, 95, 168);
  deepCrease.addColorStop(0, 'rgba(18, 14, 28, 0.14)');
  deepCrease.addColorStop(0.55, 'rgba(18, 14, 28, 0.44)');
  deepCrease.addColorStop(1, 'rgba(12, 10, 20, 0.62)');
  c.fillStyle = deepCrease;
  c.beginPath();
  c.moveTo(71, 120);
  c.quadraticCurveTo(84, 138, 96, 168);
  c.lineTo(75, 176);
  c.quadraticCurveTo(73, 148, 71, 120);
  c.closePath();
  c.fill();

  const beltAO = c.createLinearGradient(40, 135, 40, 147);
  beltAO.addColorStop(0, 'rgba(14, 10, 20, 0.56)');
  beltAO.addColorStop(1, 'rgba(14, 10, 20, 0)');
  c.fillStyle = beltAO;
  c.fillRect(28, 135, 72, 12);

  // Woven vertical trim & double gilded hem filigree
  c.strokeStyle = `${trimHex}bb`;
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(44, 135);
  c.quadraticCurveTo(41, 150, 39, 164);
  c.moveTo(56, 136);
  c.quadraticCurveTo(54, 151, 53, 167);
  c.stroke();

  c.strokeStyle = `${trimHex}4d`;
  c.lineWidth = 4.8;
  c.beginPath();
  c.moveTo(31, 164);
  c.lineTo(47, 171);
  c.lineTo(63, 167);
  c.lineTo(78, 171);
  c.lineTo(92, 164);
  c.stroke();

  c.strokeStyle = trimHex;
  c.lineWidth = 1.7;
  c.beginPath();
  c.moveTo(31, 164);
  c.lineTo(47, 171);
  c.lineTo(63, 167);
  c.lineTo(78, 171);
  c.lineTo(92, 164);
  c.stroke();

  c.fillStyle = trimHex;
  c.beginPath();
  c.moveTo(63, 162.5);
  c.lineTo(66, 166.5);
  c.lineTo(63, 170.5);
  c.lineTo(60, 166.5);
  c.closePath();
  c.fill();

  c.strokeStyle = 'rgba(255, 246, 226, 0.36)';
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(44, 114);
  c.lineTo(31, 164);
  c.stroke();
  c.restore();

  // Re-stroke clean robe silhouette border over clipped highlights
  c.strokeStyle = INK;
  c.lineWidth = 2.0;
  c.beginPath();
  c.moveTo(robePts[0], robePts[1]);
  for (let i = 2; i < robePts.length; i += 2) c.lineTo(robePts[i], robePts[i + 1]);
  c.closePath();
  c.stroke();

  // Tactile saddle-leather belt, beveled brass buckle & flapped spell satchel
  const beltGrad = c.createLinearGradient(41, 127, 41, 137);
  beltGrad.addColorStop(0, '#755541');
  beltGrad.addColorStop(0.45, '#4f3629');
  beltGrad.addColorStop(1, '#2b1d19');
  c.fillStyle = beltGrad;
  c.strokeStyle = INK;
  c.lineWidth = 1.75;
  c.beginPath();
  c.roundRect(41, 127, 44, 9.5, 2.5);
  c.fill();
  c.stroke();
  c.strokeStyle = 'rgba(235, 198, 152, 0.38)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(43, 128.6);
  c.lineTo(83, 128.6);
  c.stroke();

  // Forged beveled gold buckle with recessed dark strap center
  const buckle = c.createLinearGradient(58, 126, 70, 137);
  buckle.addColorStop(0, '#fff6cf');
  buckle.addColorStop(0.42, '#dfb569');
  buckle.addColorStop(1, '#7d592b');
  c.fillStyle = buckle;
  c.strokeStyle = INK;
  c.lineWidth = 1.55;
  c.beginPath();
  c.roundRect(58, 126, 12, 11, 2);
  c.fill();
  c.stroke();
  c.fillStyle = '#38251e';
  c.fillRect(61.5, 129, 5, 5);
  c.fillStyle = '#fff9df';
  c.fillRect(59.5, 127.5, 4, 1.4);

  // Stitched leather satchel with shaded flap & brass stud
  const pouch = c.createLinearGradient(75, 132, 88, 148);
  pouch.addColorStop(0, '#b7865f');
  pouch.addColorStop(0.5, '#82573d');
  pouch.addColorStop(1, '#4c3026');
  c.fillStyle = pouch;
  c.strokeStyle = INK;
  c.lineWidth = 1.55;
  c.beginPath();
  c.roundRect(75, 132, 13.5, 16, 3);
  c.fill();
  c.stroke();
  c.fillStyle = 'rgba(20, 12, 14, 0.38)';
  c.fillRect(76, 138.5, 11.5, 2.5);
  const flap = c.createLinearGradient(75, 132, 88, 139);
  flap.addColorStop(0, '#ca9a6f');
  flap.addColorStop(1, '#784e36');
  c.fillStyle = flap;
  c.beginPath();
  c.roundRect(75, 132, 13.5, 7, [3, 3, 2, 2]);
  c.fill();
  c.stroke();
  c.fillStyle = '#ffe7a6';
  c.beginPath();
  c.arc(81.8, 137.4, 1.55, 0, Math.PI * 2);
  c.fill();

  // Layered silk-trimmed shoulder mantle with soft drop shadow & faceted school brooch
  c.fillStyle = 'rgba(14, 12, 24, 0.36)';
  c.beginPath();
  c.moveTo(41, 114);
  c.lineTo(63, 127);
  c.lineTo(85, 114);
  c.closePath();
  c.fill();

  const collar = c.createLinearGradient(42, 102, 84, 124);
  collar.addColorStop(0, '#f0f7f9');
  collar.addColorStop(0.45, '#c2d1db');
  collar.addColorStop(0.82, '#899db0');
  collar.addColorStop(1, '#5d6e82');
  poly(c, [40, 112, 63, 125, 86, 112, 79, 103, 47, 103], collar, INK, 1.9);
  c.strokeStyle = `${trimHex}cc`;
  c.lineWidth = 1.25;
  c.beginPath();
  c.moveTo(43.5, 112);
  c.lineTo(63, 122.5);
  c.lineTo(82.5, 112);
  c.stroke();
  poly(c, [48, 112, 63, 120, 56, 130], lightHex, INK, 1.35);

  // Faceted school gem clasp with gold bezel & catchlight
  const gemAura = c.createRadialGradient(63, 118, 1, 63, 118, 9);
  gemAura.addColorStop(0, `${crystalHex}8c`);
  gemAura.addColorStop(1, `${crystalHex}00`);
  c.fillStyle = gemAura;
  c.beginPath();
  c.arc(63, 118, 9, 0, Math.PI * 2);
  c.fill();
  poly(c, [63, 112, 68.2, 118, 63, 124, 57.8, 118], '#ddb56c', INK, 1.15);
  poly(c, [63, 113.5, 66.8, 118, 63, 122.5, 59.2, 118], crystalHex, INK, 0.95);
  c.fillStyle = 'rgba(255, 255, 255, 0.88)';
  c.beginPath();
  c.moveTo(63, 114.5);
  c.lineTo(65, 117.5);
  c.lineTo(63, 118.2);
  c.lineTo(61, 117.5);
  c.closePath();
  c.fill();
}

/** Articulated original left sleeve & hand anchored cleanly at shoulder (43, 116). */
export function paintMageLeftArmCanvas(c: Ctx, school: School): void {
  const palette = MAGE_PALETTES[school];
  const robeHex = hex(palette.robe);
  const lightHex = hex(palette.light);
  const darkHex = hex(palette.dark);
  const trimHex = hex(palette.trim);
  c.lineJoin = 'round';
  c.lineCap = 'round';

  const sleeveGrad = c.createLinearGradient(29, 116, 48, 148);
  sleeveGrad.addColorStop(0, lightHex);
  sleeveGrad.addColorStop(0.5, robeHex);
  sleeveGrad.addColorStop(1, darkHex);
  poly(c, [43, 113, 30, 125, 28, 145, 41, 148, 49, 123], sleeveGrad, INK, 1.9);
  c.strokeStyle = 'rgba(255, 246, 226, 0.34)';
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(41, 116);
  c.lineTo(31, 127);
  c.lineTo(29.8, 141.5);
  c.stroke();

  c.strokeStyle = trimHex;
  c.lineWidth = 1.9;
  c.beginPath();
  c.moveTo(29.5, 142.5);
  c.lineTo(40, 145.2);
  c.stroke();

  const handGrad = c.createRadialGradient(34, 144, 1, 35.5, 146, 7);
  handGrad.addColorStop(0, '#ffe2c4');
  handGrad.addColorStop(0.65, '#e8be96');
  handGrad.addColorStop(1, '#b88363');
  c.fillStyle = handGrad;
  c.strokeStyle = INK;
  c.lineWidth = 1.55;
  c.beginPath();
  c.roundRect(30, 142, 11, 9.5, 4);
  c.fill();
  c.stroke();
}

/** Articulated original player mage head, hair & wizard hat with subtle refined shading and supersampled crispness. */
export function paintMageHeadCanvas(c: Ctx, school: School, gender: CharacterGender): void {
  const palette = MAGE_PALETTES[school];
  const robeHex = hex(palette.robe);
  const lightHex = hex(palette.light);
  const darkHex = hex(palette.dark);
  const trimHex = hex(palette.trim);
  const crystalHex = hex(palette.crystal);
  c.lineJoin = 'round';
  c.lineCap = 'round';

  // Female cascading golden curls with warm honey crevices & champagne silk sheen
  if (gender === 'female') {
    const hairGrad = c.createLinearGradient(32, 88, 96, 154);
    hairGrad.addColorStop(0, '#fce290');
    hairGrad.addColorStop(0.45, '#e0a540');
    hairGrad.addColorStop(1, '#8c5a20');
    poly(c, [42, 91, 55, 88, 51, 116, 47, 134, 43, 151, 31, 148, 34, 129, 31, 112, 36, 99], hairGrad, INK, 1.7);
    poly(c, [75, 89, 87, 94, 95, 109, 91, 125, 97, 140, 88, 154, 78, 148, 81, 130, 77, 112], hairGrad, INK, 1.7);
    for (let i = 0; i < 4; i++) {
      const y = 103 + i * 14;
      for (const x of [i % 2 ? 38 : 42, i % 2 ? 89 : 85]) {
        c.fillStyle = '#82501e';
        c.beginPath();
        c.arc(x, y + 0.8, 7.8, 0, Math.PI * 2);
        c.fill();
        const cg = c.createRadialGradient(x - 2.2, y - 2.5, 1, x, y, 7.2);
        cg.addColorStop(0, '#fff3be');
        cg.addColorStop(0.5, '#e6b24c');
        cg.addColorStop(1, '#9c6424');
        c.fillStyle = cg;
        c.beginPath();
        c.arc(x, y - 0.8, 6.6, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = 'rgba(255, 250, 224, 0.9)';
        c.lineWidth = 1.45;
        c.beginPath();
        c.arc(x - 1, y - 1.5, 4.1, -Math.PI * 0.85, -Math.PI * 0.18);
        c.stroke();
      }
    }
  }

  // Warm shaded original face silhouette with soft cheek warmth & hat-brim cast shadow
  c.fillStyle = '#a36e56';
  c.strokeStyle = INK;
  c.lineWidth = 1.75;
  c.beginPath();
  c.roundRect(45, 90, 38, 27, 9);
  c.fill();
  c.stroke();
  const skin = c.createRadialGradient(57, 98, 2, 63, 102, 22);
  skin.addColorStop(0, '#ffedd4');
  skin.addColorStop(0.55, '#f0c79e');
  skin.addColorStop(1, '#c58e6c');
  c.fillStyle = skin;
  c.beginPath();
  c.roundRect(47, 89, 34, 25, 8);
  c.fill();

  // Subtle hat-brim shadow across upper forehead
  const browShadow = c.createLinearGradient(47, 89, 47, 99);
  browShadow.addColorStop(0, 'rgba(38, 24, 34, 0.42)');
  browShadow.addColorStop(1, 'rgba(38, 24, 34, 0)');
  c.fillStyle = browShadow;
  c.beginPath();
  c.roundRect(47, 89, 34, 10, [8, 8, 0, 0]);
  c.fill();

  // Shaded hair bangs with soft gradient depth
  const bangGrad = c.createLinearGradient(45, 88, 81, 105);
  if (gender === 'female') {
    bangGrad.addColorStop(0, '#fce290');
    bangGrad.addColorStop(0.55, '#dfa43e');
    bangGrad.addColorStop(1, '#9c6724');
  } else {
    bangGrad.addColorStop(0, '#7e5f4e');
    bangGrad.addColorStop(0.55, '#573f35');
    bangGrad.addColorStop(1, '#342422');
  }
  poly(c, [45, 88, 60, 88, 45, 104], bangGrad, INK, 1.35);
  poly(c, [81, 88, 68, 89, 81, 104], bangGrad, INK, 1.35);

  // Expressive original eyes with subtle school-tinted lower iris glow & crisp dual catchlights
  for (const ex of [53, 69]) {
    c.fillStyle = INK;
    c.beginPath();
    c.roundRect(ex, 97.5, 5.6, 8.6, 2.3);
    c.fill();
    c.fillStyle = `${crystalHex}96`;
    c.beginPath();
    c.ellipse(ex + 2.8, 104.2, 2.1, 1.45, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.roundRect(ex + 1, 98.4, 2.3, 2.3, 0.8);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.78)';
    c.beginPath();
    c.arc(ex + 3.7, 103.5, 0.72, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = '#9c6454';
  c.lineWidth = 1.25;
  c.beginPath();
  c.moveTo(61, 110);
  c.quadraticCurveTo(63.5, 111.6, 66.5, 110);
  c.stroke();

  if (gender === 'female') {
    c.strokeStyle = INK;
    c.lineWidth = 1.9;
    c.beginPath();
    c.moveTo(50.5, 98.5);
    c.lineTo(56.5, 96.5);
    c.moveTo(71, 96.5);
    c.lineTo(76.5, 98.5);
    c.stroke();
    c.fillStyle = 'rgba(238, 130, 128, 0.36)';
    c.beginPath();
    c.ellipse(51, 107, 4.4, 2.3, 0, 0, Math.PI * 2);
    c.ellipse(76, 107, 4.4, 2.3, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = trimHex;
    c.strokeStyle = INK;
    c.lineWidth = 0.95;
    c.beginPath();
    c.arc(81, 108, 2.5, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  } else {
    c.strokeStyle = '#523b32';
    c.lineWidth = 1.9;
    c.beginPath();
    c.moveTo(51.5, 95.5);
    c.lineTo(58.5, 94.5);
    c.moveTo(68, 94.5);
    c.lineTo(75, 95.5);
    c.stroke();
  }

  // Sculpted felt pointed wizard hat with cylindrical volume, pinch crease & curved hatband
  const hatGrad = c.createLinearGradient(32, 38, 86, 90);
  hatGrad.addColorStop(0, lightHex);
  hatGrad.addColorStop(0.38, robeHex);
  hatGrad.addColorStop(0.78, darkHex);
  hatGrad.addColorStop(1, '#1d1828');
  c.fillStyle = hatGrad;
  c.strokeStyle = INK;
  c.lineWidth = 2.0;
  c.beginPath();
  c.moveTo(33, 88);
  c.quadraticCurveTo(42, 61, 52, 40);
  c.quadraticCurveTo(59, 32, 64, 34);
  c.quadraticCurveTo(68, 43, 70, 52);
  c.quadraticCurveTo(79, 68, 86, 88);
  c.closePath();
  c.fill();
  c.stroke();

  const coneHighlight = c.createLinearGradient(36, 44, 62, 84);
  coneHighlight.addColorStop(0, `${lightHex}bb`);
  coneHighlight.addColorStop(0.65, `${lightHex}28`);
  coneHighlight.addColorStop(1, `${robeHex}00`);
  c.fillStyle = coneHighlight;
  c.beginPath();
  c.moveTo(36, 84);
  c.quadraticCurveTo(45, 60, 54, 41);
  c.lineTo(60, 42);
  c.quadraticCurveTo(54, 62, 52, 84);
  c.closePath();
  c.fill();

  c.strokeStyle = 'rgba(20, 14, 28, 0.36)';
  c.lineWidth = 1.85;
  c.beginPath();
  c.moveTo(54, 49);
  c.quadraticCurveTo(61, 53, 68, 50);
  c.stroke();

  c.strokeStyle = 'rgba(255, 246, 224, 0.38)';
  c.lineWidth = 1.3;
  c.beginPath();
  c.moveTo(35.5, 83);
  c.quadraticCurveTo(44, 60, 53, 41);
  c.stroke();

  // Curved leather-and-gold hatband with beveled brass buckle
  const bandGrad = c.createLinearGradient(35, 80, 84, 88);
  bandGrad.addColorStop(0, '#c79c5e');
  bandGrad.addColorStop(0.48, '#966d3c');
  bandGrad.addColorStop(1, '#543922');
  c.fillStyle = bandGrad;
  c.strokeStyle = INK;
  c.lineWidth = 1.55;
  c.beginPath();
  c.moveTo(35, 81.5);
  c.quadraticCurveTo(60, 85, 84, 81.5);
  c.lineTo(85, 88.2);
  c.quadraticCurveTo(60, 91.8, 34, 88.2);
  c.closePath();
  c.fill();
  c.stroke();

  const hatBuckle = c.createLinearGradient(58, 81, 68, 90);
  hatBuckle.addColorStop(0, '#fff7d4');
  hatBuckle.addColorStop(0.5, '#dfb568');
  hatBuckle.addColorStop(1, '#855f2e');
  c.fillStyle = hatBuckle;
  c.beginPath();
  c.roundRect(58, 82, 10, 8.2, 1.6);
  c.fill();
  c.stroke();
  c.fillStyle = '#473022';
  c.fillRect(61, 84.3, 4, 3.6);

  // Curved hat brim with soft shading, bounce highlight & luminous trim edge
  const brim = c.createLinearGradient(24, 85, 99, 99);
  brim.addColorStop(0, lightHex);
  brim.addColorStop(0.26, robeHex);
  brim.addColorStop(0.68, darkHex);
  brim.addColorStop(1, '#191726');
  c.fillStyle = brim;
  c.strokeStyle = INK;
  c.lineWidth = 2.0;
  c.beginPath();
  c.moveTo(24, 92.5);
  c.quadraticCurveTo(32, 86, 46, 85.5);
  c.quadraticCurveTo(66, 86, 84, 85.5);
  c.quadraticCurveTo(96, 87, 99, 91.5);
  c.quadraticCurveTo(96, 98.5, 84, 98.8);
  c.quadraticCurveTo(58, 99.6, 35, 98);
  c.quadraticCurveTo(25, 96.5, 24, 92.5);
  c.closePath();
  c.fill();
  c.stroke();

  c.strokeStyle = trimHex;
  c.lineWidth = 1.8;
  c.beginPath();
  c.moveTo(28, 90.5);
  c.quadraticCurveTo(60, 94.5, 94.5, 91.8);
  c.stroke();
  c.strokeStyle = 'rgba(255, 250, 232, 0.48)';
  c.lineWidth = 0.95;
  c.beginPath();
  c.moveTo(30, 89.2);
  c.quadraticCurveTo(56, 92.6, 84, 91.4);
  c.stroke();

  // Glowing faceted school crest on hat cone
  const crestGlow = c.createRadialGradient(62.5, 66, 1.5, 62.5, 66, 15);
  crestGlow.addColorStop(0, `${crystalHex}bb`);
  crestGlow.addColorStop(0.5, `${crystalHex}40`);
  crestGlow.addColorStop(1, `${crystalHex}00`);
  c.fillStyle = crestGlow;
  c.beginPath();
  c.arc(62.5, 66, 15, 0, Math.PI * 2);
  c.fill();

  if (school === 'fire') {
    poly(c, [60, 57, 56, 69, 63, 67, 67, 73, 70, 63, 64, 52], crystalHex, trimHex, 1.35);
    poly(c, [63, 57, 60.5, 65.5, 64.5, 67, 66.5, 62.5], '#fff6cc', '#fff6cc', 0);
  } else if (school === 'water') {
    poly(c,[64,53,56,67,59,73,67,73,72,66],crystalHex,trimHex,1.4);
  } else if (school === 'ice') {
    c.strokeStyle = crystalHex;
    c.lineWidth = 2.1;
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
    c.arc(63, 66, 2.6, 0, Math.PI * 2);
    c.fill();
  } else {
    poly(c, [66, 52, 56, 67, 64, 67, 59, 80, 72, 62, 65, 62], crystalHex, trimHex, 1.35);
    poly(c, [65, 56, 60, 65.5, 65.5, 65.5, 62.5, 73.5], '#fffbe0', '#fffbe0', 0);
  }
}

/** Composite full-body portrait painter (shared by SchoolPicker, RunSummaryPanel & RunSummaryCardCanvas). */
export function paintMageBodyCanvas(c: Ctx, school: School, gender: CharacterGender, limbs: boolean): void {
  paintMageCapeCanvas(c, school, gender);
  if (limbs) {
    for (const x of [42, 67]) paintMageLegCanvas(c, MAGE_PALETTES[school], x);
  }
  paintMageTorsoCanvas(c, school, gender);
  paintMageLeftArmCanvas(c, school);
  paintMageHeadCanvas(c, school, gender);
}

/** Original school staff (logical 64x112, supersampled to 128x224) with subtle refined wood, metal & crystal polish. */
export function paintMageStaffCanvas(c: Ctx, school: School): void {
  const palette = MAGE_PALETTES[school];
  const trimHex = hex(palette.trim);
  const crystalHex = hex(palette.crystal);
  c.lineJoin = 'round';
  c.lineCap = 'round';

  // Keep baked-in glow strictly within [0, 64] × [0, 112] (center 44,15 -> top clearance 15, right clearance 20)
  // so rotated staff sprites and main-menu portraits never show rectangular canvas clipping.
  const aura = c.createRadialGradient(44, 15, 2, 44, 15, 14);
  aura.addColorStop(0, `${crystalHex}b8`);
  aura.addColorStop(0.5, `${crystalHex}42`);
  aura.addColorStop(0.82, `${crystalHex}10`);
  aura.addColorStop(1, `${crystalHex}00`);
  c.fillStyle = aura;
  c.beginPath();
  c.arc(44, 15, 14, 0, Math.PI * 2);
  c.fill();

  const shaft = c.createLinearGradient(39.5, 20, 48, 20);
  shaft.addColorStop(0, '#c69162');
  shaft.addColorStop(0.35, '#8c5d3f');
  shaft.addColorStop(0.75, '#59372a');
  shaft.addColorStop(1, '#301d1c');
  poly(c, [40, 19, 47.5, 19, 46.5, 99, 40.5, 99], shaft, INK, 1.9);
  c.strokeStyle = 'rgba(244, 206, 154, 0.58)';
  c.lineWidth = 1.35;
  c.beginPath();
  c.moveTo(42.2, 28);
  c.lineTo(41.9, 92);
  c.stroke();

  const cap = c.createLinearGradient(40, 92, 47, 100);
  cap.addColorStop(0, '#f9e4ac');
  cap.addColorStop(0.55, '#b88946');
  cap.addColorStop(1, '#614122');
  poly(c, [40.2, 92, 46.8, 92, 46.2, 100.5, 40.8, 100.5], cap, INK, 1.45);

  c.fillStyle = '#472f26';
  c.fillRect(40, 45, 7, 25);
  c.strokeStyle = '#f6dfa2';
  c.lineWidth = 1.85;
  for (let y = 47; y < 70; y += 5) {
    c.beginPath();
    c.moveTo(39.5, y);
    c.lineTo(47.5, y + 2);
    c.stroke();
  }

  const crown = c.createLinearGradient(33, 5, 55, 28);
  crown.addColorStop(0, '#fff4c8');
  crown.addColorStop(0.38, '#dbb060');
  crown.addColorStop(0.75, '#8f6331');
  crown.addColorStop(1, '#4d321b');
  poly(c, [34, 15, 44, 4, 54, 15, 50, 28, 38, 28], crown, INK, 1.9);
  poly(c, [38.5, 26, 49.5, 26, 48.2, 31.5, 39.8, 31.5], crown, INK, 1.45);

  const gemGrad = c.createLinearGradient(38, 7, 50, 24);
  gemGrad.addColorStop(0, '#ffffff');
  gemGrad.addColorStop(0.35, trimHex);
  gemGrad.addColorStop(0.75, crystalHex);
  gemGrad.addColorStop(1, hex(palette.dark));
  poly(c, [38, 15, 44, 8, 50, 15, 46, 24, 42, 24], gemGrad, trimHex, 1.35);

  if (school === 'fire') {
    poly(c, [38, 23, 35, 15, 41, 10, 44, 1, 49, 10, 52, 16, 48, 25], crystalHex, trimHex, 1.35);
    poly(c, [41, 21, 39, 15, 44, 6, 48, 15, 46, 22], '#fff5c8', '#fff5c8', 0);
  } else if (school === 'water') {
    poly(c,[28,6,37,17,41,16,44,1,47,16,51,17,60,6,56,22,44,29,32,22],crystalHex,trimHex,1.5);
  } else if (school === 'ice') {
    c.strokeStyle = trimHex;
    c.lineWidth = 2.1;
    c.beginPath();
    c.moveTo(32, 15);
    c.lineTo(56, 15);
    c.moveTo(44, 3);
    c.lineTo(44, 27);
    c.stroke();
  } else {
    poly(c, [47, 2, 36, 17, 44, 16, 40, 29, 53, 12, 46, 13], crystalHex, trimHex, 1.35);
    poly(c, [46, 6, 39.5, 15.5, 45.5, 15, 42.5, 23.5, 49.5, 13.5], '#fffbe0', '#fffbe0', 0);
  }
  c.fillStyle = 'rgba(255,255,255,0.92)';
  c.beginPath();
  c.moveTo(40, 15);
  c.lineTo(44, 9.5);
  c.lineTo(44.5, 19.5);
  c.closePath();
  c.fill();

  const hand = c.createRadialGradient(41, 60, 1, 43, 62, 8);
  hand.addColorStop(0, '#ffe6ca');
  hand.addColorStop(0.6, '#e8bd96');
  hand.addColorStop(1, '#b37d5d');
  c.fillStyle = hand;
  c.strokeStyle = INK;
  c.lineWidth = 1.55;
  c.beginPath();
  c.roundRect(37, 57, 11.5, 10.5, 4);
  c.fill();
  c.stroke();
  c.strokeStyle = '#996449';
  c.lineWidth = 1.05;
  c.beginPath();
  c.moveTo(39, 61);
  c.lineTo(46, 61);
  c.moveTo(39, 64.5);
  c.lineTo(46, 64.5);
  c.stroke();
}

/** Cache all supersampled mage part textures once per Phaser scene; zero per-frame creation. */
export function prepareMageTextures(scene: Phaser.Scene): void {
  const res = MAGE_ART.res;
  const make = (key: string, w: number, h: number, paint: (c: Ctx) => void): void => {
    if (hasSpriteKey(scene, key)) return;
    const t = scene.textures.createCanvas(key, w * res, h * res)!;
    t.context.save();
    t.context.scale(res, res);
    paint(t.context);
    t.context.restore();
    t.refresh();
  };
  for (const school of SCHOOLS) {
    const palette = MAGE_PALETTES[school];
    for (const gender of ['male', 'female'] as const) {
      const bodyKey = mageBodyTexture(school, gender);
      make(bodyKey, MAGE_ART.width, MAGE_ART.height, c => paintMageBodyCanvas(c, school, gender, true));
      make(`${bodyKey}-cape`, MAGE_ART.width, MAGE_ART.height, c => paintMageCapeCanvas(c, school, gender));
      make(`${bodyKey}-torso`, MAGE_ART.width, MAGE_ART.height, c => paintMageTorsoCanvas(c, school, gender));
      make(`${bodyKey}-arm`, MAGE_ART.width, MAGE_ART.height, c => paintMageLeftArmCanvas(c, school));
      make(`${bodyKey}-head`, MAGE_ART.width, MAGE_ART.height, c => paintMageHeadCanvas(c, school, gender));
      prepareMageLegTextures(scene, bodyKey, palette);
    }
    make(mageStaffTexture(school), MAGE_ART.staffWidth, MAGE_ART.staffHeight, c => paintMageStaffCanvas(c, school));
  }
}
