import type Phaser from 'phaser';
import { ENEMY_ART_RES } from './EnemyLegTextures';
import { hasSpriteKey } from './SpriteAtlas';

type Ctx = CanvasRenderingContext2D;
const INK = '#191624';

function poly(c: Ctx, pts: number[], fill: string | CanvasGradient, stroke = INK, lw = 1.9): void {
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

function clipPoly(c: Ctx, pts: number[], paint: () => void): void {
  c.save();
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.clip();
  paint();
  c.restore();
}

function rivet(c: Ctx, x: number, y: number, r = 1.9): void {
  c.fillStyle = '#201824';
  c.beginPath();
  c.arc(x, y + 0.65, r + 0.55, 0, Math.PI * 2);
  c.fill();
  const rg = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 0.25, x, y, r);
  rg.addColorStop(0, '#fff7df');
  rg.addColorStop(0.55, '#ecc88d');
  rg.addColorStop(1, '#8c6438');
  c.fillStyle = rg;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

function plasmaCore(c: Ctx, x: number, y: number, r: number, inner: string, mid: string, outerGlow: string): void {
  const halo = c.createRadialGradient(x, y, r * 0.2, x, y, r + 14);
  halo.addColorStop(0, outerGlow);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = halo;
  c.beginPath();
  c.arc(x, y, r + 14, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = INK;
  c.beginPath();
  c.arc(x, y, r + 3.2, 0, Math.PI * 2);
  c.fill();

  const rim = c.createLinearGradient(x - r, y - r, x + r, y + r);
  rim.addColorStop(0, '#fff2c8');
  rim.addColorStop(0.5, '#d6a965');
  rim.addColorStop(1, '#6e4c2a');
  c.strokeStyle = rim;
  c.lineWidth = 2.1;
  c.beginPath();
  c.arc(x, y, r + 1.9, 0, Math.PI * 2);
  c.stroke();

  const orb = c.createRadialGradient(x - r * 0.26, y - r * 0.28, r * 0.1, x, y, r);
  orb.addColorStop(0, '#ffffff');
  orb.addColorStop(0.35, inner);
  orb.addColorStop(1, mid);
  c.fillStyle = orb;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();

  // Crisp crescent glass highlight
  c.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  c.lineWidth = 1.25;
  c.beginPath();
  c.arc(x, y, r * 0.72, -Math.PI * 0.85, -Math.PI * 0.35);
  c.stroke();
}

function magmaCrack(c: Ctx, pts: number[]): void {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.strokeStyle = 'rgba(255, 88, 42, 0.65)';
  c.lineWidth = 5.2;
  c.stroke();
  c.strokeStyle = '#ff9c54';
  c.lineWidth = 2.2;
  c.stroke();
  c.strokeStyle = '#fff5cc';
  c.lineWidth = 1.05;
  c.stroke();
  c.restore();
}

/** Paint the articulated floating sanctuary focus for Priest (jade reliquary orb) or Ward Priest (golden arch). */
export function paintPriestFocusCanvas(c: Ctx, variant: 'normal' | 'ward'): void {
  c.lineJoin = 'round';
  c.lineCap = 'round';
  if (variant === 'ward') {
    // Soaring antique-gold sanctuary halo arch + 3 glowing jade barrier orbs (behind hood)
    const wg = c.createLinearGradient(12, 8, 116, 58);
    wg.addColorStop(0, '#fff0ba');
    wg.addColorStop(0.45, '#cfa258');
    wg.addColorStop(1, '#7a592d');
    poly(c, [10, 51, 64, 6.5, 118, 51, 98, 60, 64, 29, 30, 60], wg, INK, 2.0);
    poly(c, [19, 50, 64, 13.5, 109, 50, 99, 54, 64, 24, 29, 54], '#ffebb5', '#8c6835', 1.0);
    for (const [x, y] of [[21, 40], [107, 40], [64, 9]]) {
      plasmaCore(c, x, y, 6.4, '#dcfff6', '#33c99e', 'rgba(110, 248, 208, 0.78)');
    }
  } else {
    // Orbiting gold ritual ring & radiant jade reliquary orb
    c.strokeStyle = 'rgba(232, 232, 168, 0.82)';
    c.lineWidth = 2.0;
    c.beginPath();
    c.ellipse(94, 40, 17.5, 11, -0.22, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(128, 245, 214, 0.45)';
    c.lineWidth = 4.2;
    c.beginPath();
    c.ellipse(94, 40, 17.5, 11, -0.22, 0, Math.PI * 2);
    c.stroke();
    plasmaCore(c, 106, 38, 8.2, '#dcfff6', '#33c99e', 'rgba(112, 248, 210, 0.84)');
  }
}

/** Paint upgraded supersampled Bomber / Chain Bomber / Priest / Ward Priest in 128×128 logical space. */
export function paintSpecialEnemyBodyCanvas(
  c: Ctx,
  kind: 'bomber' | 'priest',
  variant: 'normal' | 'chain' | 'ward',
  includeFocus = true,
): void {
  c.lineJoin = 'round';
  c.lineCap = 'round';

  if (kind === 'bomber') {
    // Chain variant: flared molten blast fins along shoulders
    if (variant === 'chain') {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const x = 64 + side * (31 + i * 5.5), y = 30 + i * 12;
          const fg = c.createLinearGradient(x, y - 10, x + side * 17, y + 14);
          fg.addColorStop(0, '#785549');
          fg.addColorStop(1, '#3b2929');
          poly(c, [x, y, x + side * 17, y - 13, x + side * 14, y + 9, x, y + 15], fg, INK, 1.85);
          c.strokeStyle = '#ff984d';
          c.lineWidth = 2.5;
          c.beginPath();
          c.moveTo(x + side * 2, y + 2);
          c.lineTo(x + side * 12, y - 6);
          c.stroke();
          c.strokeStyle = '#fff0b8';
          c.lineWidth = 1.0;
          c.beginPath();
          c.moveTo(x + side * 3, y + 1);
          c.lineTo(x + side * 11, y - 5.5);
          c.stroke();
        }
      }
    }

    // Sturdy riveted boiler feet kept inside ENEMY_LEGS.bomber (y>=104, left 33..58 pivot 46, right 72..97 pivot 84)
    for (const x of [35, 74]) {
      c.fillStyle = INK;
      c.beginPath();
      c.roundRect(x, 96, 21, 23, 5);
      c.fill();
      const fg = c.createLinearGradient(x, 98, x + 19, 117);
      fg.addColorStop(0, '#d8aa7d');
      fg.addColorStop(0.55, '#8c6148');
      fg.addColorStop(1, '#4a322b');
      c.fillStyle = fg;
      c.beginPath();
      c.roundRect(x + 2, 98, 17, 17, 3);
      c.fill();
      c.strokeStyle = '#f5d29c';
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(x + 4, 110);
      c.lineTo(x + 17, 110);
      c.stroke();
    }

    // Heavy riveted oxidized-copper & forged-iron boiler hull
    const hullPts = [31, 42, 47, 32, 81, 32, 97, 42, 94, 93, 79, 105, 49, 105, 34, 92];
    const hg = c.createLinearGradient(30, 34, 96, 104);
    hg.addColorStop(0, '#dfa979');
    hg.addColorStop(0.42, '#a36c4b');
    hg.addColorStop(0.8, '#664336');
    hg.addColorStop(1, '#3b2624');
    poly(c, hullPts, hg, INK, 2.2);

    clipPoly(c, hullPts, () => {
      // Metallic cylinder specular & cool shadow band
      poly(c, [37, 44, 52, 36, 52, 96, 37, 87], 'rgba(248, 206, 158, 0.42)', INK, 0);
      poly(c, [80, 38, 94, 46, 90, 92, 74, 101], 'rgba(42, 24, 24, 0.5)', INK, 0);
      // Horizontal forged iron seam strap
      c.strokeStyle = 'rgba(34, 22, 24, 0.65)';
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(32, 47);
      c.lineTo(96, 47);
      c.moveTo(34, 91);
      c.lineTo(94, 91);
      c.stroke();
    });

    // Armored piston arms with pressure cuffs & bronze shoulder bolts
    for (const x of [17, 91]) {
      c.fillStyle = INK;
      c.beginPath();
      c.roundRect(x, 51, 20, 44, 7);
      c.fill();
      const ag = c.createLinearGradient(x + 2, 53, x + 18, 92);
      ag.addColorStop(0, '#e5b886');
      ag.addColorStop(0.55, '#9e6d4d');
      ag.addColorStop(1, '#4c322c');
      c.fillStyle = ag;
      c.beginPath();
      c.roundRect(x + 2, 53, 16, 38, 5);
      c.fill();
      // Pressure cuff bands
      c.strokeStyle = '#332424';
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(x + 2, 69);
      c.lineTo(x + 18, 69);
      c.moveTo(x + 2, 81);
      c.lineTo(x + 18, 81);
      c.stroke();
      c.strokeStyle = '#f2cf9a';
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(x + 3, 67.5);
      c.lineTo(x + 17, 67.5);
      c.stroke();
      rivet(c, x + 10, 60, 2.3);
    }

    // Bolted iron furnace helm & recessed molten visor
    const helmPts = [42, 23, 50, 11, 78, 11, 86, 23, 82, 40, 46, 40];
    const hmg = c.createLinearGradient(42, 11, 86, 40);
    hmg.addColorStop(0, '#9e7459');
    hmg.addColorStop(0.6, '#6e4c3d');
    hmg.addColorStop(1, '#452f2b');
    poly(c, helmPts, hmg, INK, 2.0);
    poly(c, [47, 14.5, 76, 14.5, 81, 20.5, 47, 20.5], '#cfa076', INK, 0);
    c.fillStyle = '#15111b';
    c.beginPath();
    c.roundRect(48.5, 21, 31, 10.5, 3);
    c.fill();
    for (const ex of [56, 72]) {
      const eg = c.createRadialGradient(ex, 26, 1, ex, 26, 8.5);
      eg.addColorStop(0, '#fff6c4');
      eg.addColorStop(0.5, 'rgba(255, 158, 64, 0.72)');
      eg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = eg;
      c.beginPath();
      c.arc(ex, 26, 8.5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffeb9e';
      c.fillRect(ex - 3.6, 24, 7.2, 4.2);
    }

    // Incandescent magma fractures & corner rivets
    magmaCrack(c, [44, 49, 39, 64, 46, 75]);
    magmaCrack(c, [81, 85, 86, 95]);
    magmaCrack(c, [82, 50, 88, 60]);
    for (const [rx, ry] of [[44, 41], [84, 41], [44, 95], [84, 95]]) rivet(c, rx, ry, 1.8);

    // Volatile plasma core(s) with protective brass cage bars
    if (variant === 'chain') {
      magmaCrack(c, [64, 62, 62, 70, 65, 75]);
      plasmaCore(c, 64, 54, 10, '#ffec9e', '#ff642b', 'rgba(255, 118, 52, 0.78)');
      plasmaCore(c, 64, 83, 10, '#ffec9e', '#ff642b', 'rgba(255, 118, 52, 0.78)');
    } else {
      plasmaCore(c, 64, 69, 16.5, '#ffefa8', '#ff662e', 'rgba(255, 126, 54, 0.86)');
    }
  } else {
    // Priest & Ward Priest: jade-emerald & antique-gold ceremonial arcane priest
    if (includeFocus && variant === 'ward') {
      paintPriestFocusCanvas(c, 'ward');
    }

    // Flowing emerald-teal ceremonial robes with layered velvet pleat shading
    const robePts = [46, 42, 82, 42, 89, 79, 98, 108, 78, 102, 64, 118, 50, 102, 30, 108, 40, 78];
    const rg = c.createLinearGradient(32, 42, 94, 116);
    rg.addColorStop(0, '#5bb5a3');
    rg.addColorStop(0.45, '#2b6d6e');
    rg.addColorStop(0.85, '#18424c');
    rg.addColorStop(1, '#0f2933');
    poly(c, robePts, rg, INK, 2.0);

    clipPoly(c, robePts, () => {
      const pl = c.createLinearGradient(38, 48, 60, 104);
      pl.addColorStop(0, 'rgba(134, 224, 198, 0.52)');
      pl.addColorStop(1, 'rgba(72, 168, 148, 0.08)');
      poly(c, [44, 48, 61, 61, 55, 100, 38, 106], pl, INK, 0);
      poly(c, [74, 52, 83, 50, 88, 98, 69, 108, 65, 76], 'rgba(14, 40, 50, 0.56)', INK, 0);
      // Antique gold ceremonial stole & hem embroidery
      c.strokeStyle = '#f2d692';
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(46, 62);
      c.lineTo(41, 101);
      c.moveTo(80, 64);
      c.lineTo(86, 101);
      c.stroke();
      if (variant === 'ward') {
        c.strokeStyle = '#b4fae4';
        c.lineWidth = 2.1;
        c.beginPath();
        c.moveTo(37, 88);
        c.lineTo(64, 105);
        c.lineTo(91, 88);
        c.stroke();
      }
    });

    // Sculpted shoulder mantle plates
    const ml = c.createLinearGradient(23, 52, 46, 80);
    ml.addColorStop(0, '#6bc2b0');
    ml.addColorStop(1, '#316f6b');
    poly(c, [28, 57, 43, 52, 46, 75, 34, 80, 23, 68], ml, INK, 1.85);
    const mr = c.createLinearGradient(82, 52, 105, 80);
    mr.addColorStop(0, '#55a699');
    mr.addColorStop(1, '#265959');
    poly(c, [85, 52, 100, 57, 105, 68, 94, 80, 82, 75], mr, INK, 1.85);
    rivet(c, 35, 65, 1.6);
    rivet(c, 93, 65, 1.6);

    // Ceremonial hood & carved ivory-and-gold ritual mask
    const hg = c.createLinearGradient(40, 10, 88, 59);
    hg.addColorStop(0, '#6cc7b3');
    hg.addColorStop(0.55, '#317476');
    hg.addColorStop(1, '#184049');
    poly(c, [38, 37, 46, 18, 64, 10, 82, 18, 90, 37, 79, 59, 49, 59], hg, INK, 2.0);
    const mg = c.createLinearGradient(48, 22, 78, 52);
    mg.addColorStop(0, '#fff7de');
    mg.addColorStop(0.55, '#e8d4a4');
    mg.addColorStop(1, '#b09360');
    poly(c, [48, 34, 64, 21.5, 80, 34, 73, 52.5, 55, 52.5], mg, INK, 1.75);

    // Mask forehead filigree glyph
    c.strokeStyle = '#a88752';
    c.lineWidth = 1.25;
    c.beginPath();
    c.moveTo(64, 25);
    c.lineTo(64, 33);
    c.moveTo(60.5, 29);
    c.lineTo(67.5, 29);
    c.stroke();

    // Luminous aqua mask eyes
    for (const ex of [56, 72]) {
      const eg = c.createRadialGradient(ex, 38, 1, ex, 38, 7.5);
      eg.addColorStop(0, 'rgba(138, 255, 236, 0.82)');
      eg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = eg;
      c.beginPath();
      c.arc(ex, 38, 7.5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#153a40';
      c.beginPath();
      c.ellipse(ex, 38, 3.2, 4.4, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#a8fff2';
      c.beginPath();
      c.arc(ex, 37.5, 2.0, 0, Math.PI * 2);
      c.fill();
    }

    // Filigree gold collar & emerald reliquary brooch
    c.strokeStyle = '#f2d692';
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(44, 56);
    c.lineTo(64, 68.5);
    c.lineTo(84, 56);
    c.stroke();
    poly(c, [64, 60, 71, 68, 64, 76, 57, 68], '#62ebca', INK, 1.5);
    poly(c, [64, 62, 68, 68, 64, 73, 60, 68], '#e2fff7', INK, 0);

    if (includeFocus && variant !== 'ward') {
      paintPriestFocusCanvas(c, 'normal');
    }
  }
}

/** Paint composite Bomber/Priest artwork (body + static focus) in 128×128 logical space. */
export function paintSpecialEnemyCanvas(c: Ctx, kind: 'bomber' | 'priest', variant: 'normal' | 'chain' | 'ward'): void {
  paintSpecialEnemyBodyCanvas(c, kind, variant, true);
}

/** Four distinct supersampled cached silhouettes (256×256); no external image downloads. */
export function prepareSpecialEnemyTextures(scene: Phaser.Scene): void {
  const size = 128 * ENEMY_ART_RES;
  for (const [kind, variant] of [['bomber', 'normal'], ['bomber', 'chain'], ['priest', 'normal'], ['priest', 'ward']] as const) {
    const key = `enemy-${kind}-detail${variant === 'normal' ? '' : `-${variant}`}`;
    if (hasSpriteKey(scene, key)) continue;
    const tex = scene.textures.createCanvas(key, size, size)!;
    tex.context.save();
    tex.context.scale(ENEMY_ART_RES, ENEMY_ART_RES);
    paintSpecialEnemyCanvas(tex.context, kind, variant);
    tex.context.restore();
    tex.refresh();
  }
}
