import type Phaser from 'phaser';
import { fillOrganicRibbon, fillOrganicSector, hash, paintOrganicPuffs, periodicNoise } from './OrganicVfx';
type Context = CanvasRenderingContext2D;

function plate(c: Context, points: number[], fill: string, stroke = '#1b1926', lw = 2): void {
  c.fillStyle = fill;
  c.strokeStyle = stroke;
  c.lineWidth = lw;
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fill();
  if (lw > 0) c.stroke();
}

function rune(c: Context, x: number, y: number, color = '#ffc87a', glow = '#ff7d4066'): void {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = glow;
  c.lineWidth = 4.5;
  c.beginPath();
  c.moveTo(x - 4.5, y - 6);
  c.lineTo(x + 4.5, y - 1.5);
  c.lineTo(x - 3, y + 2.5);
  c.lineTo(x + 3.5, y + 6.5);
  c.stroke();
  c.strokeStyle = color;
  c.lineWidth = 1.8;
  c.stroke();
  c.restore();
}

function rivet(c: Context, x: number, y: number, r = 2): void {
  c.fillStyle = '#332528';
  c.beginPath();
  c.arc(x, y + 0.6, r + 0.5, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#ecc88d';
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#fff5da';
  c.beginPath();
  c.arc(x - r * 0.35, y - r * 0.35, r * 0.4, 0, Math.PI * 2);
  c.fill();
}

function magmaCrack(c: Context, pts: number[]): void {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.strokeStyle = '#ff543688';
  c.lineWidth = 5.5;
  c.stroke();
  c.strokeStyle = '#ff8a47';
  c.lineWidth = 2.6;
  c.stroke();
  c.strokeStyle = '#fff0ba';
  c.lineWidth = 1.1;
  c.stroke();
  c.restore();
}

/** Layered war-golem armour is rasterized once. Full artwork and live rig share the same parts. */
export function prepareGuardianTextures(scene: Phaser.Scene): void {
  const make = (key: string, w: number, h: number, draw: (c: Context) => void): void => {
    if (scene.textures.exists(key)) return;
    const t = scene.textures.createCanvas(key, w, h)!;
    draw(t.context);
    t.refresh();
  };

  for (const enraged of [false, true]) {
    const stoneDark = enraged ? '#332229' : '#2d2b3b';
    const stoneMid = enraged ? '#523842' : '#4a465c';
    const stoneLight = enraged ? '#7e5a63' : '#766f8a';
    const stoneHi = enraged ? '#a87d7d' : '#9c93ad';
    const bronzeDark = '#6b4933';
    const bronzeMid = '#b38352';
    const bronzeLight = '#e8c284';
    const runeCol = enraged ? '#ff8b59' : '#ffd58f';
    const runeGlow = enraged ? '#ff462688' : '#ff8c3a66';

    // Torso (128x128): fortress collar, sculpted war-helm, glowing reactor cavity, bronze fauld belt
    make(enraged ? 'guardian-torso-enraged' : 'guardian-torso', 128, 128, (c) => {
      // Main armored chassis silhouette
      plate(c, [24, 42, 41, 27, 87, 27, 104, 42, 95, 82, 81, 98, 47, 98, 33, 82], stoneDark, '#191724', 2.4);

      // Left & right beveled shoulder deck plates
      plate(c, [26, 42, 42, 30, 52, 44, 45, 72, 31, 66], stoneMid, '#191724', 1.8);
      plate(c, [29, 41, 42, 33, 49, 43, 35, 55], stoneLight, '#191724', 1.2);
      plate(c, [102, 42, 86, 30, 76, 44, 83, 72, 97, 66], stoneMid, '#191724', 1.8);
      plate(c, [99, 41, 86, 33, 79, 43, 93, 55], stoneLight, '#191724', 1.2);

      // Bronze collar trim framing shoulder yoke
      plate(c, [34, 34, 45, 25, 83, 25, 94, 34, 85, 42, 43, 42], bronzeDark, '#191724', 1.8);
      plate(c, [38, 33, 46, 28, 82, 28, 90, 33, 82, 38, 46, 38], bronzeMid, '#191724', 1.2);

      // Armored waist belt & tasset skirt
      plate(c, [41, 77, 87, 77, 91, 94, 74, 108, 54, 108, 37, 94], stoneMid, '#191724', 2);
      plate(c, [47, 82, 81, 82, 75, 103, 53, 103], bronzeDark, '#191724', 1.5);
      plate(c, [55, 84, 73, 84, 68, 101, 60, 101], bronzeMid, '#191724', 1.4);
      plate(c, [60, 86, 68, 86, 64, 96], bronzeLight, '#191724', 1);
      rivet(c, 45, 88, 2);
      rivet(c, 83, 88, 2);

      // Deep reactor cavity behind the core & split chest plates
      c.fillStyle = '#15131f';
      c.beginPath();
      c.ellipse(64, 67, 24, 27, 0, 0, Math.PI * 2);
      c.fill();
      const cavGlow = c.createRadialGradient(64, 67, 5, 64, 67, 25);
      cavGlow.addColorStop(0, enraged ? '#ff593066' : '#ff9f4544');
      cavGlow.addColorStop(1, '#15131f00');
      c.fillStyle = cavGlow;
      c.beginPath();
      c.ellipse(64, 67, 24, 27, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = enraged ? '#ff7c52' : '#c9975e';
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(64, 67, 24, 27, 0, 0, Math.PI * 2);
      c.stroke();

      // Sculpted war-helm & crest horns
      plate(c, [42, 20, 56, 10, 72, 10, 86, 20, 84, 38, 72, 49, 56, 49, 44, 38], stoneMid, '#191724', 2.2);
      plate(c, [45, 20, 57, 13, 71, 13, 83, 20, 77, 28, 51, 28], stoneLight, '#191724', 1.3);
      plate(c, [51, 38, 64, 47, 77, 38, 72, 48, 56, 48], stoneHi, '#191724', 1.1);

      // Forged bronze twin horns & central brow crest
      plate(c, [41, 24, 31, 6, 48, 16, 56, 13, 64, 2, 72, 13, 80, 16, 97, 6, 87, 24, 72, 19, 64, 23, 56, 19], bronzeMid, '#191724', 2);
      plate(c, [36, 10, 48, 18, 64, 6, 80, 18, 92, 10, 83, 21, 64, 15, 45, 21], bronzeLight, '#191724', 1.1);

      // Recessed dark steel visor & blazing eyes
      plate(c, [46, 25, 64, 22, 82, 25, 76, 39, 64, 42, 52, 39], '#171522', '#191724', 1.8);
      c.save();
      c.lineCap = 'round';
      c.strokeStyle = enraged ? '#ff4a2e99' : '#ffaa4a88';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(49, 29);
      c.lineTo(59, 33);
      c.moveTo(79, 29);
      c.lineTo(69, 33);
      c.stroke();
      c.strokeStyle = enraged ? '#ff7d54' : '#ffdf9e';
      c.lineWidth = 3;
      c.stroke();
      c.strokeStyle = '#fff9e0';
      c.lineWidth = 1.3;
      c.stroke();
      c.restore();

      // Glowing shoulder & crest runes
      rune(c, 64, 15, runeCol, runeGlow);
      rune(c, 37, 50, runeCol, runeGlow);
      rune(c, 91, 50, runeCol, runeGlow);
      rivet(c, 32, 39, 1.8);
      rivet(c, 96, 39, 1.8);

      // Enraged molten fractures across armor
      if (enraged) {
        magmaCrack(c, [45, 36, 51, 52, 41, 68, 46, 79]);
        magmaCrack(c, [83, 37, 77, 51, 86, 69, 80, 81]);
        magmaCrack(c, [55, 86, 64, 95, 74, 86]);
        magmaCrack(c, [57, 14, 61, 22]);
      }
    });
  }

  // Asymmetric War-Arms (64x64): left = siege gauntlet, right = bronze-plated pillar fist
  for (const side of ['left', 'right'] as const) {
    for (const enraged of [false, true]) {
      const isLeft = side === 'left';
      const stoneDark = enraged ? '#332229' : '#2d2b3b';
      const stoneMid = enraged ? '#543944' : isLeft ? '#4e4860' : '#4a455a';
      const stoneLight = enraged ? '#825c66' : '#7b738f';
      const bronzeDark = '#6b4933';
      const bronzeMid = isLeft ? '#a97b4c' : '#be8e58';
      const bronzeLight = '#ecc688';
      const runeCol = enraged ? '#ff8b59' : '#ffd58f';
      const runeGlow = enraged ? '#ff462688' : '#ff8c3a66';

      make(`guardian-arm-${side}${enraged ? '-enraged' : ''}`, 64, 64, (c) => {
        // Heavy pauldron (cracked & jagged when enraged)
        if (enraged) {
          plate(c, [14, 14, 25, 7, 32, 16, 43, 9, 53, 21, 46, 33, 16, 33, 8, 22], isLeft ? stoneMid : bronzeMid, '#191724', 2.2);
          plate(c, [17, 15, 25, 11, 31, 19, 42, 14, 48, 22, 41, 26, 15, 25], isLeft ? stoneLight : bronzeLight, '#191724', 1.2);
          magmaCrack(c, [24, 11, 30, 22, 41, 19]);
        } else {
          plate(c, [12, 6, 39, 3, 55, 17, 48, 34, 15, 34, 6, 20], isLeft ? stoneMid : bronzeMid, '#191724', 2.2);
          plate(c, [15, 9, 38, 7, 50, 17, 43, 24, 16, 23, 11, 17], isLeft ? stoneLight : bronzeLight, '#191724', 1.3);
          plate(c, [14, 27, 48, 27, 46, 33, 16, 33], bronzeDark, '#191724', 1.3);
        }

        // Massive segmented forearm gauntlet
        plate(c, [15, 28, 46, 28, 50, 49, 39, 60, 12, 55, 8, 39], stoneDark, '#191724', 2.2);
        plate(c, [17, 31, 43, 31, 45, 48, 37, 56, 15, 52, 12, 40], stoneMid, '#191724', 1.6);
        // Beveled upper bracer shield
        plate(c, [14, 34, 37, 33, 40, 48, 16, 47], stoneLight, '#191724', 1.3);
        // Bronze knuckle guard & forged fingers
        plate(c, [13, 47, 44, 49, 40, 58, 14, 54], bronzeMid, '#191724', 1.6);
        plate(c, [16, 49, 41, 50, 38, 54, 17, 52], bronzeLight, '#191724', 0);

        c.strokeStyle = '#191724';
        c.lineWidth = 2;
        for (const x of [21, 29, 37]) {
          c.beginPath();
          c.moveTo(x, 47);
          c.lineTo(x - 1, 57);
          c.stroke();
        }
        // glowing rune & rivets
        rune(c, 31, 18, runeCol, runeGlow);
        rivet(c, 15, 18, 2);
        rivet(c, 46, 18, 2);
        rivet(c, 26, 40, 1.8);
        if (enraged) magmaCrack(c, [22, 34, 28, 43, 35, 48]);
      });
    }

    // Pillar Legs (48x48): thigh plate, bronze knee-guard, armored greave & war-boot
    make(`guardian-leg-${side}`, 48, 48, (c) => {
      // Upper thigh armor
      plate(c, [10, 2, 36, 2, 38, 18, 30, 25, 11, 23, 7, 13], '#4a465c', '#191724', 2);
      plate(c, [13, 5, 33, 5, 33, 14, 12, 14], '#766f8a', '#191724', 1.2);
      // Lower greave & heavy boot
      plate(c, [12, 19, 33, 19, 35, 36, 42, 42, 38, 47, 5, 47, 5, 39, 11, 33], '#2f2c3d', '#191724', 2);
      plate(c, [13, 22, 29, 22, 29, 36, 12, 38], '#6f6882', '#191724', 1.4);
      // Bronze knee-cap & toe cap
      plate(c, [13, 15, 31, 15, 29, 24, 15, 24], '#b88854', '#191724', 1.6);
      plate(c, [16, 17, 28, 17, 26, 21, 18, 21], '#ecc688', '#191724', 0);
      plate(c, [7, 40, 39, 41, 37, 46, 7, 46], '#a87c4e', '#191724', 1.5);
      c.strokeStyle = '#f2d298';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(9, 42.5);
      c.lineTo(35, 42.5);
      c.stroke();
      rune(c, 22, 10, '#ffd48c', '#ff8c3a66');
      rivet(c, 15, 31, 1.5);
    });

    // Split Chest Blast-Door Plates (48x64)
    make(`guardian-plate-${side}`, 48, 64, (c) => {
      const mirror = side === 'left' ? 1 : -1;
      c.translate(24, 32);
      c.scale(mirror, 1);
      // Heavy outer stone-bronze armor door
      plate(c, [-19, -25, 4, -27, 13, -8, 11, 21, -2, 30, -17, 18], '#4c465e', '#191724', 2.2);
      // Raised beveled front shield facet
      plate(c, [-15, -21, 0, -22, 8, -7, 6, 16, -3, 23, -13, 14], '#7c738f', '#191724', 1.4);
      // Forged bronze inner latch rim
      plate(c, [-2, -23, 4, -24, 11, -8, 9, 19, 1, 26, 4, 14, 5, -7], '#c7965d', '#191724', 1.4);
      plate(c, [0, -21, 3, -21, 8, -8, 7, 14, 4, 14, 5, -7], '#f0cb8d', '#191724', 0);
      // Glowing carved furnace rune
      rune(c, -6, -2, '#ffe0a3', '#ff8e4277');
      rivet(c, -11, -15, 1.8);
      rivet(c, -10, 12, 1.8);
    });
  }

  // Radiant Molten Furnace Core (64x64)
  make('guardian-core', 64, 64, (c) => {
    const glow = c.createRadialGradient(32, 32, 2, 32, 32, 31);
    glow.addColorStop(0, '#fff7cc');
    glow.addColorStop(0.35, '#ffbe66bb');
    glow.addColorStop(0.68, '#ff683666');
    glow.addColorStop(1, '#ff482000');
    c.fillStyle = glow;
    c.fillRect(0, 0, 64, 64);

    // Inner bronze containment ring
    c.strokeStyle = '#c48f56';
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(32, 32, 20, 0, Math.PI * 2);
    c.stroke();

    // Multi-faceted reactor crystal
    plate(c, [32, 8, 45, 23, 46, 39, 32, 56, 18, 39, 19, 23], '#ff7a3b', '#26181f', 2);
    plate(c, [32, 12, 41, 25, 40, 38, 32, 51, 24, 38, 23, 25], '#ffb95e', '#26181f', 1.2);
    plate(c, [32, 15, 37, 27, 32, 44, 26, 27], '#fff2bd', '#26181f', 0);
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(25, 22);
    c.lineTo(31, 16);
    c.stroke();
  });

  // Composite full artwork & portrait (128x128, neatly framed so massive gauntlets never clip!)
  for (const enraged of [false, true]) {
    make(enraged ? 'enemy-boss-enraged-detail' : 'enemy-boss-detail', 128, 128, (c) => {
      c.save();
      c.translate(64, 66);
      c.scale(0.84, 0.84);
      const draw = (key: string, x: number, y: number, ox = 0.5, oy = 0.5, s = 1) => {
        const img = scene.textures.get(key).getSourceImage() as HTMLCanvasElement;
        c.save();
        c.translate(x, y);
        c.scale(s, s);
        c.drawImage(img, -img.width * ox, -img.height * oy);
        c.restore();
      };
      for (const [side, x] of [['left', -21], ['right', 21]] as const) {
        draw(`guardian-leg-${side}`, x, 16, 0.5, 0);
      }
      draw(`guardian-arm-left${enraged ? '-enraged' : ''}`, -42, -25, 0.5, 0.125, 1.12);
      draw(`guardian-arm-right${enraged ? '-enraged' : ''}`, 43, -23, 0.5, 0.125, 1);
      draw(enraged ? 'guardian-torso-enraged' : 'guardian-torso', 0, -3);
      draw('guardian-core', 0, 1);
      draw('guardian-plate-left', -9, 2);
      draw('guardian-plate-right', 9, 2);
      c.restore();
    });
  }

  // Organic irregular Sweep & Lane telegraphs/impacts (wavy flame-licked rims, zero uniform borders)
  for (const impact of [false, true]) {
    make(impact ? 'guardian-sweep-impact' : 'guardian-sweep-warning', 256, 256, (c) => {
      c.lineCap = 'round';
      c.lineJoin = 'round';
      const start = -Math.PI / 3, end = Math.PI / 3;
      const seed = impact ? 63.1 : 58.4;

      fillOrganicSector(
        c,
        128,
        128,
        112,
        start,
        end,
        impact ? 14 : 11,
        seed,
        impact
          ? [
              [0, 'rgba(255, 118, 48, 0)'],
              [0.28, 'rgba(255, 134, 58, 0.56)'],
              [0.72, 'rgba(255, 206, 118, 0.92)'],
              [0.9, 'rgba(255, 246, 206, 0.65)'],
              [1, 'rgba(255, 168, 86, 0)'],
            ]
          : [
              [0, 'rgba(255, 120, 66, 0)'],
              [0.36, 'rgba(255, 138, 76, 0.34)'],
              [0.76, 'rgba(255, 184, 108, 0.58)'],
              [1, 'rgba(255, 168, 96, 0)'],
            ],
        3,
      );
      paintOrganicPuffs(
        c,
        128,
        128,
        14,
        66,
        114,
        9,
        19,
        impact ? 'rgba(255, 206, 118, 0.45)' : 'rgba(255, 164, 92, 0.28)',
        'rgba(255, 120, 48, 0)',
        seed + 4,
        start + 0.08,
        end - 0.08,
      );

      if (impact) {
        // Uneven organic shockwave flame ribbons sweeping through the sector
        for (const [r, lw, col, pSeed] of [
          [100, 18, 'rgba(255, 138, 56, 0.34)', 2.1],
          [102, 8, 'rgba(255, 224, 146, 0.72)', 5.4],
          [80, 10, 'rgba(255, 178, 92, 0.38)', 8.7],
        ] as const) {
          c.strokeStyle = col;
          c.lineWidth = lw;
          c.beginPath();
          for (let i = 0; i <= 20; i++) {
            const f = i / 20;
            const a = start + 0.14 + (end - start - 0.28) * f;
            const rr = r + periodicNoise(a * 3.2, seed + pSeed) * 8 * Math.sin(f * Math.PI);
            const x = 128 + Math.cos(a) * rr, y = 128 + Math.sin(a) * rr;
            if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
          }
          c.stroke();
        }

        // Irregular magma fracture tongues of staggered lengths
        for (let i = 0; i < 7; i++) {
          const a = start + 0.18 + ((end - start - 0.36) * (i + (hash(seed + i * 5.1) - 0.5) * 0.5)) / 6;
          const ca = Math.cos(a), sa = Math.sin(a);
          const kink = (hash(seed + i * 8.3) - 0.5) * 0.16;
          const rMax = 88 + hash(seed + i * 3.7) * 32;
          const lg = c.createLinearGradient(128 + ca * 22, 128 + sa * 22, 128 + ca * rMax, 128 + sa * rMax);
          lg.addColorStop(0, 'rgba(255, 180, 96, 0)');
          lg.addColorStop(0.45, 'rgba(255, 232, 174, 0.85)');
          lg.addColorStop(1, 'rgba(255, 142, 62, 0)');
          c.strokeStyle = lg;
          c.lineWidth = 2.4 + hash(seed + i * 6.7) * 2.6;
          c.beginPath();
          c.moveTo(128 + ca * 22, 128 + sa * 22);
          c.lineTo(128 + Math.cos(a + kink) * (rMax * 0.6), 128 + Math.sin(a + kink) * (rMax * 0.6));
          c.lineTo(128 + ca * rMax, 128 + sa * rMax);
          c.stroke();
        }
      } else {
        c.strokeStyle = 'rgba(255, 224, 174, 0.38)';
        c.lineWidth = 2.6;
        for (let i = 0; i < 4; i++) {
          const a = start + 0.28 + ((end - start - 0.56) * i) / 3 + (hash(seed + i * 4.3) - 0.5) * 0.08;
          const ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
          const r = 76 + hash(seed + i * 7.1) * 18;
          c.beginPath();
          c.moveTo(128 + ca * (r - 8) - px * 6, 128 + sa * (r - 8) - py * 6);
          c.lineTo(128 + ca * r + px * 4, 128 + sa * r + py * 4);
          c.lineTo(128 + ca * (r + 8) - px * 6, 128 + sa * (r + 8) - py * 6);
          c.stroke();
        }
      }
    });

    make(impact ? 'guardian-lane-impact' : 'guardian-lane-warning', 256, 64, (c) => {
      c.lineCap = 'round';
      c.lineJoin = 'round';
      const seed = impact ? 71.2 : 67.8;

      fillOrganicRibbon(
        c,
        256,
        64,
        impact ? 23 : 20,
        impact ? 8 : 7,
        seed,
        impact
          ? [
              [0, 'rgba(255, 92, 42, 0)'],
              [0.24, 'rgba(255, 118, 52, 0.52)'],
              [0.44, 'rgba(255, 212, 132, 0.88)'],
              [0.5, 'rgba(255, 250, 220, 0.98)'],
              [0.56, 'rgba(255, 212, 132, 0.88)'],
              [0.76, 'rgba(255, 118, 52, 0.52)'],
              [1, 'rgba(255, 92, 42, 0)'],
            ]
          : [
              [0, 'rgba(255, 132, 74, 0)'],
              [0.28, 'rgba(255, 148, 84, 0.28)'],
              [0.5, 'rgba(255, 206, 134, 0.55)'],
              [0.72, 'rgba(255, 148, 84, 0.28)'],
              [1, 'rgba(255, 132, 74, 0)'],
            ],
        3,
        0.13,
        0.87,
      );

      if (impact) {
        // Staggered organic magma fissure spine & irregular lava branches
        c.strokeStyle = 'rgba(255, 250, 224, 0.88)';
        c.lineWidth = 3.6;
        c.beginPath();
        c.moveTo(22, 32);
        for (let x = 36; x <= 224; x += 20) {
          c.lineTo(x, 32 + (hash(seed + x * 0.37) - 0.5) * 10);
        }
        c.lineTo(236, 32);
        c.stroke();

        for (let i = 0; i < 8; i++) {
          const x = 36 + i * 24 + (hash(seed + i * 5.7) - 0.5) * 14;
          const dir = hash(seed + i * 9.3) > 0.5 ? 1 : -1;
          const reach = 14 + hash(seed + i * 3.1) * 12;
          c.strokeStyle = 'rgba(255, 138, 58, 0.55)';
          c.lineWidth = 4.2;
          c.beginPath();
          c.moveTo(x, 32);
          c.lineTo(x + (hash(seed + i * 2.3) - 0.3) * 14, 32 + dir * reach * 0.55);
          c.lineTo(x + (hash(seed + i * 7.9) - 0.2) * 20, 32 + dir * reach);
          c.stroke();
          c.strokeStyle = 'rgba(255, 240, 194, 0.78)';
          c.lineWidth = 1.5;
          c.stroke();
        }
      } else {
        c.strokeStyle = 'rgba(255, 228, 178, 0.42)';
        c.lineWidth = 2.8;
        for (const cx of [54, 102, 150, 198]) {
          const dy = (hash(seed + cx) - 0.5) * 5;
          c.beginPath();
          c.moveTo(cx - 10, 20 + dy);
          c.lineTo(cx + 4, 32 + dy);
          c.lineTo(cx - 10, 44 + dy);
          c.stroke();
        }
      }
    });
  }
}
