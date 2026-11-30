import type Phaser from 'phaser';
import type { EnemyKind } from '../enemies/roster';
import type { EnemyVariant } from '../enemies/variants';

type Ctx = CanvasRenderingContext2D;

const INK = '#1b1926';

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

function glowEye(c: Ctx, x: number, y: number, rx: number, ry: number, core: string, halo: string): void {
  const g = c.createRadialGradient(x, y, 1, x, y, Math.max(rx, ry) * 2.1);
  g.addColorStop(0, halo);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, Math.max(rx, ry) * 2.1, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = INK;
  c.beginPath();
  c.ellipse(x, y, rx + 2.4, ry + 2.4, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = core;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(x - rx * 0.3, y - ry * 0.35, Math.max(1.4, rx * 0.32), 0, Math.PI * 2);
  c.fill();
}

function jewel(c: Ctx, x: number, y: number, size: number, mid: string, light: string, halo?: string): void {
  if (halo) {
    const g = c.createRadialGradient(x, y, 1, x, y, size * 1.9);
    g.addColorStop(0, halo);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, size * 1.9, 0, Math.PI * 2);
    c.fill();
  }
  poly(c, [x, y - size, x + size * 0.68, y, x, y + size, x - size * 0.68, y], mid, INK, 1.8);
  poly(c, [x, y - size * 0.78, x + size * 0.32, y, x, y + size * 0.72, x - size * 0.45, y], light, INK, 0);
  c.strokeStyle = '#ffffffcc';
  c.lineWidth = 1.4;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x - size * 0.25, y - size * 0.3);
  c.lineTo(x + size * 0.12, y - size * 0.62);
  c.stroke();
}

function rivet(c: Ctx, x: number, y: number, r = 2): void {
  c.fillStyle = '#241e2b';
  c.beginPath();
  c.arc(x, y + 0.6, r + 0.6, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#ecc88d';
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#fff5da';
  c.beginPath();
  c.arc(x - r * 0.3, y - r * 0.35, r * 0.4, 0, Math.PI * 2);
  c.fill();
}

/** Paint upgraded Canvas 2D artwork for core enemies inside existing 128×128 cached textures. */
export function paintCoreEnemyCanvas(c: Ctx, kind: 'chaser' | 'swift' | 'ranged' | 'brute' | 'artillery'): void {
  c.lineJoin = 'round';
  c.lineCap = 'round';

  if (kind === 'chaser') {
    // Muscular crimson-rose imp with sculpted curved bone horns, fierce glowing amber eyes, fangs & clawed feet.
    // Legs kept inside ENEMY_LEGS.chaser (y>=94, left 29..61 pivot 45, right 68..100 pivot 82).
    for (const [cx, flip] of [[45, -1], [82, 1]] as const) {
      poly(c, [cx - 10, 90, cx + 10, 90, cx + 9, 113, cx + 13 * flip, 121, cx - 13 * flip, 122, cx - 9, 113], '#6f3e56', INK, 2);
      poly(c, [cx - 6, 94, cx + 6, 94, cx + 5, 112, cx - 5, 114], '#b8768c', INK, 1.2);
      c.fillStyle = '#e0a6b1';
      c.beginPath();
      c.ellipse(cx - 1, 105, 5, 4.5, 0, 0, Math.PI * 2);
      c.fill();
      for (let i = -1; i <= 1; i++) {
        poly(c, [cx + i * 7 - 2.5, 115, cx + i * 7, 125, cx + i * 7 + 3, 116], '#f2e0be', INK, 1.4);
      }
    }

    // Curved ridged bone horns
    for (const [bx, side] of [[31, -1], [97, 1]] as const) {
      poly(c, [bx, 42, bx + side * 19, 8, bx + side * 4, 24, bx - side * 14, 30], '#9e6274', INK, 2);
      poly(c, [bx - side * 2, 33, bx + side * 15, 11, bx + side * 1, 23, bx - side * 9, 29], '#ebd8ba', INK, 1.6);
      c.strokeStyle = '#9c7c6c';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(bx + side * 2, 27);
      c.lineTo(bx + side * 7, 23);
      c.moveTo(bx + side * 6, 20);
      c.lineTo(bx + side * 11, 17);
      c.stroke();
    }

    // Clawed side arms
    for (const [ax, side] of [[21, -1], [107, 1]] as const) {
      c.fillStyle = INK;
      c.beginPath();
      c.ellipse(ax, 78, 11, 16, side * 0.15, 0, Math.PI * 2);
      c.fill();
      const ag = c.createRadialGradient(ax - 2, 72, 2, ax, 78, 15);
      ag.addColorStop(0, '#e3a8b0');
      ag.addColorStop(0.7, '#b56e83');
      ag.addColorStop(1, '#6f3e55');
      c.fillStyle = ag;
      c.beginPath();
      c.ellipse(ax, 77, 8.8, 13.5, side * 0.15, 0, Math.PI * 2);
      c.fill();
      for (const ox of [-4, 2]) {
        poly(c, [ax + ox, 86, ax + ox + side * 2, 97, ax + ox + 4, 88], '#f5dfc0', INK, 1.3);
      }
    }

    // Main round shaded torso
    c.fillStyle = INK;
    c.beginPath();
    c.roundRect(22, 27, 84, 68, 27);
    c.fill();
    const bg = c.createRadialGradient(54, 44, 6, 64, 62, 50);
    bg.addColorStop(0, '#e5aab2');
    bg.addColorStop(0.5, '#b66c85');
    bg.addColorStop(0.88, '#7a425c');
    bg.addColorStop(1, '#552d45');
    c.fillStyle = bg;
    c.beginPath();
    c.roundRect(25, 30, 78, 62, 24);
    c.fill();

    // Rim highlight & shoulder creases
    c.strokeStyle = 'rgba(255, 224, 220, 0.55)';
    c.lineWidth = 2.4;
    c.beginPath();
    c.arc(62, 55, 29, -Math.PI * 0.82, -Math.PI * 0.18);
    c.stroke();

    // Fierce glowing golden eyes + heavy brow
    glowEye(c, 48, 57, 5.2, 6.2, '#ffe07d', 'rgba(255, 198, 84, 0.55)');
    glowEye(c, 79, 57, 5.2, 6.2, '#ffe07d', 'rgba(255, 198, 84, 0.55)');
    c.strokeStyle = '#5c2d45';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(35, 47);
    c.lineTo(54, 52);
    c.moveTo(92, 47);
    c.lineTo(74, 52);
    c.stroke();
    c.strokeStyle = '#f2c1c2';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(37, 45);
    c.lineTo(53, 49);
    c.moveTo(90, 45);
    c.lineTo(75, 49);
    c.stroke();

    // Snarling jaw with ivory fangs
    c.fillStyle = '#381e2f';
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(64, 76, 17, 7, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    for (const fx of [51, 61, 71]) {
      poly(c, [fx, 71, fx + 3.5, 81, fx + 7, 71], '#f8e6c4', INK, 1.3);
    }
    // Battle scar on cheek
    c.strokeStyle = '#653149';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(85, 69);
    c.lineTo(91, 82);
    c.stroke();
    c.strokeStyle = '#f5c7c2';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(83, 73);
    c.lineTo(91, 71);
    c.moveTo(85, 78);
    c.lineTo(93, 76);
    c.stroke();
  } else if (kind === 'swift') {
    // Sleek emerald blade-stalker with aerodynamic dorsal ridge, predatory amber eyes & scythe feet.
    // Legs kept inside ENEMY_LEGS.swift (y>=99, left 0..50 pivot 34, right 78..128 pivot 96).
    poly(c, [41, 88, 25, 97, 21, 108, 10, 116, 33, 114, 46, 98], '#446b42', INK, 2);
    poly(c, [37, 94, 27, 101, 21, 110, 32, 109, 41, 98], '#89ba60', INK, 1);
    poly(c, [87, 88, 103, 97, 107, 108, 118, 116, 95, 114, 82, 98], '#35563b', INK, 2);
    poly(c, [91, 94, 101, 101, 107, 110, 96, 109, 87, 98], '#6ea153', INK, 1);
    for (const [cx, side] of [[18, -1], [110, 1]] as const) {
      for (let i = 0; i < 3; i++) {
        poly(c, [cx + i * side * 4.5, 108, cx + side * (7 + i * 4.5), 118, cx + side * (1 + i * 4.5), 113], '#e4f0be', INK, 1.3);
      }
    }

    // Swept wing-crest fins & aerodynamic triangular carapace
    poly(c, [25, 75, 10, 100, 39, 92, 64, 101, 89, 92, 118, 100, 103, 75, 64, 14], '#2c4a3e', INK, 2.2);
    const sg = c.createLinearGradient(34, 24, 96, 96);
    sg.addColorStop(0, '#c7e87d');
    sg.addColorStop(0.45, '#6ca34f');
    sg.addColorStop(1, '#395d40');
    poly(c, [24, 83, 50, 27, 64, 11, 78, 27, 104, 83, 72, 97, 56, 97], sg, INK, 2.2);
    // Razor dorsal spine & luminous highlight facet
    poly(c, [34, 80, 62, 22, 70, 38, 58, 90], '#b4dd6f', '#4c7840', 1.4);
    poly(c, [49, 49, 64, 26, 79, 49, 73, 59, 55, 59], '#d6f296', '#4a7542', 1.3);
    // Swept ear-blades
    poly(c, [44, 37, 29, 9, 58, 25], '#b7dc78', INK, 1.8);
    poly(c, [84, 37, 99, 9, 70, 25], '#8cb864', INK, 1.8);
    // Dorsal crest spikes
    for (const [x, y] of [[64, 38], [64, 91]]) {
      poly(c, [x - 4, y, x, y - 9, x + 4, y + 1], '#e6f7b0', INK, 1.4);
    }

    // Predatory glowing eyes & jagged grin
    glowEye(c, 49, 65, 4.6, 5.4, '#ffeb82', 'rgba(255, 220, 92, 0.55)');
    glowEye(c, 79, 65, 4.6, 5.4, '#ffeb82', 'rgba(255, 220, 92, 0.55)');
    c.strokeStyle = '#243c32';
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(37, 53);
    c.lineTo(55, 59);
    c.moveTo(91, 53);
    c.lineTo(73, 59);
    c.stroke();

    c.fillStyle = INK;
    c.beginPath();
    c.ellipse(64, 82, 13, 5, 0, 0, Math.PI * 2);
    c.fill();
    for (const tx of [56, 64, 72]) {
      poly(c, [tx - 2.4, 78, tx, 86, tx + 2.4, 78], '#f7f5c8', INK, 1);
    }
  } else if (kind === 'ranged') {
    // Royal-violet hooded arcane acolyte with velvet robe folds, bronze clasp & luminous amethyst crystal staff.
    // Flowing cloak silhouette
    const rg = c.createLinearGradient(28, 42, 92, 110);
    rg.addColorStop(0, '#8d66ba');
    rg.addColorStop(0.55, '#543c78');
    rg.addColorStop(1, '#2b2044');
    poly(c, [34, 48, 79, 44, 99, 108, 71, 102, 58, 113, 40, 103, 20, 110], rg, INK, 2.2);
    // Light and shadow robe folds
    poly(c, [39, 54, 59, 66, 49, 103, 27, 105], '#a27ad0', '#4f3a70', 1.4);
    poly(c, [68, 60, 77, 50, 92, 104, 69, 99], '#32254d', '#241b38', 1.2);
    // Gold rune trim on robe hem
    c.strokeStyle = '#e8ca8e';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(31, 100);
    c.lineTo(48, 97);
    c.lineTo(59, 106);
    c.lineTo(71, 96);
    c.lineTo(89, 100);
    c.stroke();
    // Shoulder mantle plates + bronze rivets
    poly(c, [33, 60, 58, 70, 48, 82, 28, 73], '#74569e', INK, 1.8);
    poly(c, [66, 69, 81, 58, 92, 71, 73, 81], '#64498a', INK, 1.8);
    rivet(c, 42, 69, 2);
    rivet(c, 78, 69, 2);
    // Chest arcane diamond
    c.strokeStyle = '#e8ca8e';
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(49, 88);
    c.lineTo(59, 79);
    c.lineTo(69, 88);
    c.lineTo(59, 97);
    c.closePath();
    c.stroke();
    jewel(c, 59, 88, 5.5, '#c299f7', '#f0dcff', 'rgba(204, 156, 255, 0.45)');

    // Pointed arcane hood + dark shadow face + luminous eyes
    const hg = c.createLinearGradient(34, 15, 88, 66);
    hg.addColorStop(0, '#a67fd4');
    hg.addColorStop(0.6, '#6e4d99');
    hg.addColorStop(1, '#3d2a5c');
    poly(c, [27, 49, 38, 25, 62, 11, 83, 24, 92, 49, 78, 67, 41, 66], hg, INK, 2.2);
    poly(c, [37, 46, 46, 30, 64, 24, 78, 34, 82, 49, 72, 60, 44, 60], '#1c182c', '#caa8ee', 1.8);
    glowEye(c, 52, 45, 4, 3.2, '#f0ccff', 'rgba(224, 168, 255, 0.7)');
    glowEye(c, 69, 45, 4, 3.2, '#f0ccff', 'rgba(224, 168, 255, 0.7)');
    c.strokeStyle = '#e5cbff';
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(45, 25);
    c.lineTo(61, 16);
    c.stroke();

    // Staff hand & ornate runic staff with glowing amethyst finial
    c.fillStyle = '#c49ee0';
    c.strokeStyle = INK;
    c.lineWidth = 1.8;
    c.beginPath();
    c.roundRect(85, 66, 15, 14, 5);
    c.fill();
    c.stroke();
    poly(c, [104, 31, 111, 31, 111, 110, 104, 110], '#5a4168', INK, 2);
    c.strokeStyle = '#d9be92';
    c.lineWidth = 2;
    for (const sy of [49, 58, 90]) {
      c.beginPath();
      c.moveTo(103, sy);
      c.lineTo(112, sy);
      c.stroke();
    }
    poly(c, [95, 27, 99, 17, 103, 30, 107.5, 37, 114, 30, 116, 18, 121, 28, 114, 43, 101, 42], '#9b7b56', INK, 1.8);
    jewel(c, 107.5, 23, 13, '#b87df5', '#f2d9ff', 'rgba(206, 136, 255, 0.75)');
  } else if (kind === 'brute') {
    // Heavy sandstone & forged-bronze war juggernaut with cyan rune eyes & keystone core.
    // Boots kept inside ENEMY_LEGS.brute (y>=110, left 34..60 pivot 46, right 73..99 pivot 85).
    for (const lx of [35, 74]) {
      c.fillStyle = '#332c2b';
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(lx, 103, 23, 15, 4);
      c.fill();
      c.stroke();
      poly(c, [lx + 2, 111, lx + 21, 111, lx + 20, 117, lx + 3, 117], '#a88354', INK, 1.3);
      c.strokeStyle = '#f0d29b';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(lx + 4, 113);
      c.lineTo(lx + 19, 113);
      c.stroke();
    }

    // Massive armored torso & beveled stone shoulders
    const tg = c.createLinearGradient(16, 20, 110, 108);
    tg.addColorStop(0, '#856747');
    tg.addColorStop(0.5, '#5e4939');
    tg.addColorStop(1, '#3b2e2a');
    poly(c, [12, 39, 28, 25, 100, 25, 116, 41, 118, 103, 100, 112, 28, 112, 9, 100], tg, INK, 2.4);

    // Shoulder pauldrons with bright gold bevels & rivets
    poly(c, [10, 44, 26, 30, 42, 38, 41, 66, 16, 77, 8, 65], '#9e7a50', INK, 2);
    poly(c, [13, 44, 26, 34, 37, 40, 34, 52, 14, 56], '#d9b57a', INK, 1.2);
    poly(c, [118, 44, 102, 30, 86, 38, 87, 66, 112, 77, 120, 65], '#8f6c47', INK, 2);
    poly(c, [115, 44, 102, 34, 91, 40, 94, 52, 114, 56], '#cca76f', INK, 1.2);

    // Heavy armored head block
    poly(c, [31, 24, 43, 12, 85, 12, 97, 25, 93, 68, 78, 81, 48, 81, 33, 66], '#b88e58', INK, 2.2);
    poly(c, [35, 25, 45, 16, 83, 16, 92, 25, 82, 38, 46, 38], '#e5be7e', '#8e6b40', 1.3);
    poly(c, [84, 38, 94, 27, 90, 65, 77, 76, 75, 46], '#7a583a', '#593f2b', 1);

    // Recessed jaw grill & glowing ice-cyan eyes
    glowEye(c, 48, 49, 5, 6, '#9cf4ff', 'rgba(130, 232, 255, 0.65)');
    glowEye(c, 79, 49, 5, 6, '#9cf4ff', 'rgba(130, 232, 255, 0.65)');
    c.strokeStyle = '#5c412b';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(37, 36);
    c.lineTo(54, 41);
    c.moveTo(91, 36);
    c.lineTo(74, 41);
    c.stroke();

    poly(c, [43, 65, 85, 65, 80, 78, 48, 78], '#4f3c2d', INK, 1.8);
    c.strokeStyle = '#cfa972';
    c.lineWidth = 2;
    for (const gx of [51, 59, 67, 75]) {
      c.beginPath();
      c.moveTo(gx, 68);
      c.lineTo(gx, 75);
      c.stroke();
    }

    // Heavy siege gauntlets
    poly(c, [14, 76, 40, 74, 43, 105, 18, 109, 9, 98], '#a87f4d', INK, 2);
    poly(c, [17, 79, 36, 78, 38, 91, 16, 92], '#d9b578', INK, 1.1);
    poly(c, [88, 74, 114, 76, 119, 98, 110, 109, 85, 105], '#9d7548', INK, 2);
    poly(c, [92, 78, 111, 79, 112, 92, 90, 91], '#cca76e', INK, 1.1);
    c.strokeStyle = '#5e442f';
    c.lineWidth = 2.6;
    for (const x of [19, 29, 97, 107]) {
      c.beginPath();
      c.moveTo(x, 93);
      c.lineTo(x, 103);
      c.stroke();
    }

    // Armored belt buckle & glowing cyan keystone core
    poly(c, [44, 83, 84, 83, 80, 106, 64, 111, 48, 106], '#665647', INK, 2);
    poly(c, [48, 86, 80, 86, 76, 102, 52, 102], '#b8925d', INK, 1.3);
    jewel(c, 64, 95, 11, '#68ccd6', '#d6fbff', 'rgba(120, 230, 245, 0.55)');
    for (const [rx, ry] of [[21, 46], [107, 46], [22, 84], [106, 84]]) rivet(c, rx, ry, 2);
  } else {
    // Artillery: levitating astral orb-caster with sapphire-violet vestments, twin hand foci & radiant halo orb.
    c.fillStyle = 'rgba(22, 18, 36, 0.55)';
    c.beginPath();
    c.ellipse(64, 106, 38, 10, 0, 0, Math.PI * 2);
    c.fill();

    // Floating ceremonial robes
    const ag = c.createLinearGradient(32, 34, 96, 108);
    ag.addColorStop(0, '#8588c7');
    ag.addColorStop(0.55, '#52558a');
    ag.addColorStop(1, '#2b2d52');
    poly(c, [29, 101, 41, 47, 64, 29, 87, 47, 101, 101, 79, 111, 51, 111], ag, INK, 2.2);
    poly(c, [42, 48, 64, 33, 79, 50, 68, 98, 49, 99], '#9b9cd4', '#4d5082', 1.4);
    // Shoulder plates & gold embroidery
    poly(c, [37, 56, 53, 60, 48, 79, 31, 75], '#56598a', INK, 1.8);
    poly(c, [75, 60, 91, 56, 97, 75, 80, 79], '#474a78', INK, 1.8);
    c.strokeStyle = '#ebd098';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(46, 84);
    c.lineTo(64, 101);
    c.lineTo(82, 84);
    c.stroke();

    // Hood shadow & glowing starlight eyes
    c.fillStyle = '#1f1e35';
    c.strokeStyle = '#cbbcff';
    c.lineWidth = 1.6;
    c.beginPath();
    c.ellipse(64, 48, 18, 13, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    glowEye(c, 56, 48, 3.6, 3.2, '#f0e0ff', 'rgba(204, 184, 255, 0.7)');
    glowEye(c, 72, 48, 3.6, 3.2, '#f0e0ff', 'rgba(204, 184, 255, 0.7)');
    jewel(c, 64, 78, 7, '#a78ce8', '#ede0ff', 'rgba(182, 152, 255, 0.45)');

    // Overhead astral orb & orbital rings
    c.strokeStyle = '#8b8cc2';
    c.lineWidth = 3.5;
    c.beginPath();
    c.arc(64, 22, 20, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = '#dfd1ff';
    c.lineWidth = 1.6;
    c.beginPath();
    c.ellipse(64, 22, 25, 8.5, -0.15, 0, Math.PI * 2);
    c.stroke();
    jewel(c, 64, 22, 15, '#9d7fe6', '#f7e6ff', 'rgba(182, 146, 255, 0.75)');

    // Twin levitating hand focus crystals
    for (const hx of [25, 103]) {
      c.strokeStyle = '#dfc8ff';
      c.lineWidth = 1.6;
      c.beginPath();
      c.ellipse(hx, 67, 13, 6.5, 0, 0, Math.PI * 2);
      c.stroke();
      jewel(c, hx, 67, 9.5, '#9b7fd6', '#efe0ff', 'rgba(188, 154, 255, 0.55)');
    }
    for (const [rx, ry] of [[44, 63], [84, 63], [64, 99]]) rivet(c, rx, ry, 1.8);
  }
}

/** Paint upgraded Triple-Sigil Artillery variant on a fresh 128×128 Canvas. */
export function paintTripleArtilleryCanvas(c: Ctx): void {
  c.lineJoin = 'round';
  c.lineCap = 'round';

  c.fillStyle = 'rgba(22, 16, 34, 0.6)';
  c.beginPath();
  c.ellipse(64, 107, 38, 9, 0, 0, Math.PI * 2);
  c.fill();

  // Deep royal-plum robes
  const rg = c.createLinearGradient(32, 36, 98, 108);
  rg.addColorStop(0, '#9a68b8');
  rg.addColorStop(0.55, '#593d7d');
  rg.addColorStop(1, '#2b1e48');
  poly(c, [30, 101, 42, 48, 64, 34, 86, 48, 100, 101, 78, 111, 50, 111], rg, INK, 2.2);
  poly(c, [42, 52, 62, 38, 64, 98, 46, 104], '#be8cd6', '#563d78', 1.4);
  poly(c, [66, 40, 84, 53, 91, 104, 70, 103], '#322354', '#23183d', 1.2);

  // Bronze 3-pronged astral crown
  poly(c, [42, 41, 35, 22, 52, 30, 64, 15, 76, 30, 93, 22, 86, 41, 64, 36], '#c79c63', INK, 2);
  poly(c, [46, 38, 40, 26, 54, 33, 64, 20, 74, 33, 88, 26, 82, 38], '#f2d399', INK, 0);

  // Hood shadow & rose-starlight eyes
  c.fillStyle = '#1d162e';
  c.strokeStyle = '#f2bce8';
  c.lineWidth = 1.6;
  c.beginPath();
  c.ellipse(64, 53, 17, 12, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  glowEye(c, 56, 53, 3.6, 3.1, '#ffd4f0', 'rgba(255, 168, 226, 0.75)');
  glowEye(c, 72, 53, 3.6, 3.1, '#ffd4f0', 'rgba(255, 168, 226, 0.75)');

  // Orbital energy arc + 3 distinct sigil crystals
  c.strokeStyle = 'rgba(235, 194, 245, 0.75)';
  c.lineWidth = 2;
  c.beginPath();
  c.ellipse(64, 22, 44, 13, 0, 0, Math.PI * 2);
  c.stroke();
  for (const [x, y, mid, light, halo] of [
    [23, 24, '#f082c4', '#ffe0f5', 'rgba(255, 146, 214, 0.7)'],
    [64, 11, '#b87df5', '#f2deff', 'rgba(198, 146, 255, 0.75)'],
    [105, 24, '#66d6f5', '#dffaff', 'rgba(122, 226, 255, 0.7)'],
  ] as const) {
    c.strokeStyle = light;
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(x, y, 13, 0, Math.PI * 2);
    c.stroke();
    jewel(c, x, y, 9.5, mid, light, halo);
  }

  for (const hx of [26, 102]) {
    jewel(c, hx, 68, 8.5, '#c48de0', '#f7e0ff', 'rgba(208, 152, 240, 0.45)');
  }
  c.strokeStyle = '#f2cb96';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(47, 81);
  c.lineTo(64, 96);
  c.lineTo(81, 81);
  c.stroke();
  jewel(c, 64, 78, 7.5, '#df9ef0', '#fff0ff', 'rgba(232, 166, 255, 0.5)');
}

/** Paint upgraded variant overlays directly onto the cloned 128×128 base Canvas. */
export function paintVariantDetails(ctx: Ctx, variant: EnemyVariant): void {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (variant === 'splitter') {
    // Glowing bioluminescent teal spore bulbs & radiant fission seam
    for (const x of [38, 90]) {
      const aura = ctx.createRadialGradient(x, 22, 2, x, 22, 18);
      aura.addColorStop(0, 'rgba(116, 255, 214, 0.65)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(x, 22, 18, 0, Math.PI * 2);
      ctx.fill();

      const bulb = ctx.createRadialGradient(x - 3, 18, 1, x, 22, 11);
      bulb.addColorStop(0, '#e8fff7');
      bulb.addColorStop(0.55, '#68e8c4');
      bulb.addColorStop(1, '#2a786c');
      ctx.fillStyle = bulb;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(x, 22, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#255c54';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x - 3, 17);
      ctx.lineTo(x + 1, 22);
      ctx.lineTo(x - 2, 28);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(64, 33);
    ctx.lineTo(59, 53);
    ctx.lineTo(69, 73);
    ctx.lineTo(63, 93);
    ctx.strokeStyle = 'rgba(116, 255, 214, 0.55)';
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.strokeStyle = '#1f4a45';
    ctx.lineWidth = 5.5;
    ctx.stroke();
    ctx.strokeStyle = '#b8ffdf';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    for (const [x, y] of [[45, 106], [82, 107]]) {
      ctx.fillStyle = '#8ef5d4';
      ctx.beginPath();
      ctx.ellipse(x, y, 5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (variant === 'dasher') {
    // Blazing forged-amber charging horn & glowing speed chevrons
    const hg = ctx.createLinearGradient(52, 2, 74, 30);
    hg.addColorStop(0, '#fff0b8');
    hg.addColorStop(0.5, '#ff9447');
    hg.addColorStop(1, '#a8422b');
    poly(ctx, [46, 30, 64, 1, 82, 30, 64, 34], hg, INK, 2.2);
    poly(ctx, [55, 26, 64, 6, 73, 26], '#ffe4a6', INK, 0);
    for (const y of [76, 90]) {
      ctx.strokeStyle = 'rgba(255, 152, 72, 0.65)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(46, y);
      ctx.lineTo(64, y - 9);
      ctx.lineTo(82, y);
      ctx.stroke();
      ctx.strokeStyle = '#ffdf9e';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  } else if (variant === 'volley') {
    // Three glowing magenta-rose orbiting crystals & gilded hem accents
    for (const [x, y] of [[91, 21], [107, 6], [120, 21]]) {
      jewel(ctx, x, y, 8.5, '#ff6ec4', '#ffe0f5', 'rgba(255, 128, 206, 0.7)');
    }
    ctx.strokeStyle = '#ffb5e5';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(33, 86);
    ctx.lineTo(46, 92);
    ctx.lineTo(59, 86);
    ctx.stroke();
    for (const x of [39, 46, 53]) {
      ctx.fillStyle = '#ffe0f4';
      ctx.beginPath();
      ctx.arc(x, 93, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (variant === 'guardian') {
    // Steel & frost-crystal tower shield — uses exact clip polygon [10,61],[44,53],[52,83],[32,113],[9,93]
    const sh = ctx.createLinearGradient(10, 54, 50, 110);
    sh.addColorStop(0, '#d8f6ff');
    sh.addColorStop(0.42, '#78aac2');
    sh.addColorStop(1, '#315470');
    poly(ctx, [10, 61, 44, 53, 52, 83, 32, 113, 9, 93], sh, INK, 2.4);
    poly(ctx, [15, 65, 41, 59, 47, 82, 31, 105, 14, 90], '#5a8ba6', '#d8f3ff', 1.6);
    jewel(ctx, 30, 82, 12, '#7ee0f5', '#e8ffff', 'rgba(146, 236, 255, 0.65)');
    for (const [rx, ry] of [[16, 67], [40, 63], [43, 83], [31, 103], [16, 90]]) rivet(ctx, rx, ry, 1.8);
    // Reinforced steel brow plate
    poly(ctx, [45, 12, 83, 12, 79, 19, 49, 19], '#9ec8db', INK, 1.8);
    ctx.strokeStyle = '#e8fbff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(49, 14.5);
    ctx.lineTo(79, 14.5);
    ctx.stroke();
  }
}

/** Retained for compatibility; CharacterTextures now invokes paintCoreEnemyCanvas directly. */
export function paintEnemyDetails(_g: Phaser.GameObjects.Graphics, _kind: EnemyKind): void {
  // No-op: core enemy artwork is painted via Canvas 2D in paintCoreEnemyCanvas.
}
