import type Phaser from 'phaser';
import type { EnemyKind } from '../enemies/roster';
import type { EnemyVariant } from '../enemies/variants';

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

function glowEye(c: Ctx, x: number, y: number, rx: number, ry: number, core: string, halo: string, slit = false): void {
  const g = c.createRadialGradient(x, y, 0.8, x, y, Math.max(rx, ry) * 2.4);
  g.addColorStop(0, halo);
  g.addColorStop(0.55, halo.replace(/[\d.]+\)$/, '0.18)'));
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, Math.max(rx, ry) * 2.4, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = INK;
  c.beginPath();
  c.ellipse(x, y, rx + 2.1, ry + 2.1, 0, 0, Math.PI * 2);
  c.fill();

  const eg = c.createRadialGradient(x - rx * 0.2, y - ry * 0.25, 0.5, x, y, Math.max(rx, ry) * 1.15);
  eg.addColorStop(0, '#ffffff');
  eg.addColorStop(0.32, core);
  eg.addColorStop(1, core);
  c.fillStyle = eg;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();

  if (slit) {
    c.fillStyle = '#33121e';
    c.beginPath();
    c.ellipse(x + rx * 0.08, y, Math.max(1.1, rx * 0.26), ry * 0.78, 0, 0, Math.PI * 2);
    c.fill();
  }

  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(x - rx * 0.32, y - ry * 0.34, Math.max(1.2, rx * 0.3), 0, Math.PI * 2);
  c.fill();
}

function jewel(c: Ctx, x: number, y: number, size: number, mid: string, light: string, halo?: string): void {
  if (halo) {
    const g = c.createRadialGradient(x, y, 0.8, x, y, size * 2.1);
    g.addColorStop(0, halo);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, size * 2.1, 0, Math.PI * 2);
    c.fill();
  }
  const jg = c.createLinearGradient(x - size * 0.7, y - size, x + size * 0.7, y + size);
  jg.addColorStop(0, light);
  jg.addColorStop(0.5, mid);
  jg.addColorStop(1, '#241a36');
  poly(c, [x, y - size, x + size * 0.68, y, x, y + size, x - size * 0.68, y], jg, INK, 1.65);
  // Upper-left bright facet
  poly(c, [x, y - size * 0.88, x + size * 0.16, y - size * 0.04, x - size * 0.56, y], light, INK, 0);
  // Lower-right shadow facet
  poly(c, [x + size * 0.16, y - size * 0.04, x + size * 0.6, y, x, y + size * 0.88], 'rgba(20, 12, 34, 0.35)', INK, 0);
  // Crisp inner refraction line
  c.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  c.lineWidth = 1.25;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x - size * 0.28, y - size * 0.25);
  c.lineTo(x + size * 0.08, y - size * 0.64);
  c.stroke();
}

function rivet(c: Ctx, x: number, y: number, r = 1.9): void {
  c.fillStyle = '#201824';
  c.beginPath();
  c.arc(x, y + 0.7, r + 0.65, 0, Math.PI * 2);
  c.fill();
  const rg = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 0.3, x, y, r);
  rg.addColorStop(0, '#fff7de');
  rg.addColorStop(0.55, '#e8c07f');
  rg.addColorStop(1, '#8c6538');
  c.fillStyle = rg;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

/** Paint the articulated staff/orb accessory for ranged/volley or artillery/triple in 128×128 logical space. */
export function paintCoreEnemyFocusCanvas(
  c: Ctx,
  kind: 'ranged' | 'artillery',
  variant: EnemyVariant = 'normal',
): void {
  c.lineJoin = 'round';
  c.lineCap = 'round';

  if (kind === 'ranged') {
    // Ornate runic staff with gold ferrules & luminous amethyst finial (hand pivot ~100, 72)
    const shaftGrad = c.createLinearGradient(103, 30, 112, 111);
    shaftGrad.addColorStop(0, '#7c5c8c');
    shaftGrad.addColorStop(0.45, '#543c66');
    shaftGrad.addColorStop(1, '#2b1e38');
    poly(c, [104, 30, 111, 30, 110.5, 111, 104.5, 111], shaftGrad, INK, 1.85);
    // Shaft highlight edge
    c.strokeStyle = 'rgba(225, 198, 255, 0.42)';
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(105.6, 33);
    c.lineTo(105.8, 107);
    c.stroke();

    // Forged gold ferrules & wrap rings
    for (const sy of [46, 55, 76, 92]) {
      const fg = c.createLinearGradient(102, sy, 113, sy);
      fg.addColorStop(0, '#fff0c4');
      fg.addColorStop(0.5, '#d8b06a');
      fg.addColorStop(1, '#7a5832');
      poly(c, [102.5, sy - 2, 112.5, sy - 2, 112.5, sy + 2, 102.5, sy + 2], fg, INK, 1.1);
    }

    // Crescent bronze cradle holding the amethyst crystal
    const crGrad = c.createLinearGradient(94, 16, 121, 44);
    crGrad.addColorStop(0, '#f3d498');
    crGrad.addColorStop(0.5, '#a8814d');
    crGrad.addColorStop(1, '#5c4128');
    poly(c, [94, 27, 98.5, 15.5, 103, 29, 107.5, 36.5, 113.5, 29, 116.5, 16.5, 121, 27.5, 114, 43.5, 101, 42.5], crGrad, INK, 1.7);
    jewel(c, 107.5, 22.5, 13, '#b87df5', '#f5dfff', 'rgba(210, 140, 255, 0.82)');

    // Arcane halo ring around crystal
    c.strokeStyle = 'rgba(235, 196, 255, 0.55)';
    c.lineWidth = 1.25;
    c.beginPath();
    c.ellipse(107.5, 22.5, 16, 6.2, -0.32, 0, Math.PI * 2);
    c.stroke();

    if (variant === 'volley') {
      // Three orbiting magenta-rose volley crystals crowning the staff
      for (const [x, y] of [[90, 20], [107.5, 6.5], [121, 20]]) {
        jewel(c, x, y, 7.6, '#ff6ec4', '#ffe4f7', 'rgba(255, 126, 206, 0.78)');
      }
    }
    return;
  }

  // Artillery / Triple-Sigil overhead astral halo & orbiting crystals (pivot ~64, 22)
  if (variant === 'triple') {
    // Glowing triple orbital arc + 3 distinct chromatic sigil crystals
    c.strokeStyle = 'rgba(240, 202, 255, 0.72)';
    c.lineWidth = 1.9;
    c.beginPath();
    c.ellipse(64, 21, 44, 13, 0, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(176, 132, 232, 0.35)';
    c.lineWidth = 4.2;
    c.beginPath();
    c.ellipse(64, 21, 44, 13, 0, 0, Math.PI * 2);
    c.stroke();
    for (const [x, y, mid, light, halo] of [
      [22, 23, '#f07ec2', '#ffe2f6', 'rgba(255, 146, 214, 0.78)'],
      [64, 10.5, '#b87df5', '#f4e0ff', 'rgba(198, 146, 255, 0.82)'],
      [106, 23, '#5ed6f7', '#e0fbff', 'rgba(118, 226, 255, 0.78)'],
    ] as const) {
      c.strokeStyle = light;
      c.lineWidth = 1.35;
      c.beginPath();
      c.arc(x, y, 12.2, 0, Math.PI * 2);
      c.stroke();
      jewel(c, x, y, 9.2, mid, light, halo);
    }
  } else {
    // Astrolabe brass & starlight halo ring + central radiant astral orb
    const ringGrad = c.createLinearGradient(44, 4, 84, 40);
    ringGrad.addColorStop(0, '#f3dcff');
    ringGrad.addColorStop(0.5, '#9b96d6');
    ringGrad.addColorStop(1, '#57528c');
    c.strokeStyle = ringGrad;
    c.lineWidth = 3.6;
    c.beginPath();
    c.arc(64, 21, 19.5, 0, Math.PI * 2);
    c.stroke();

    c.strokeStyle = '#efe2ff';
    c.lineWidth = 1.5;
    c.beginPath();
    c.ellipse(64, 21, 26, 8.2, -0.18, 0, Math.PI * 2);
    c.stroke();

    // Four cardinal tick stars on halo
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI * 0.5;
      c.fillStyle = '#fff0ff';
      c.beginPath();
      c.arc(64 + Math.cos(a) * 19.5, 21 + Math.sin(a) * 19.5, 2, 0, Math.PI * 2);
      c.fill();
    }
    jewel(c, 64, 21, 14.2, '#9a7be8', '#f9ebff', 'rgba(186, 148, 255, 0.85)');
  }
}

/** Paint upgraded supersampled body artwork for core enemies in 128×128 logical space. */
export function paintCoreEnemyBodyCanvas(
  c: Ctx,
  kind: 'chaser' | 'swift' | 'ranged' | 'brute' | 'artillery',
  includeFocus = true,
): void {
  c.lineJoin = 'round';
  c.lineCap = 'round';

  if (kind === 'chaser') {
    // Muscular crimson-plum imp with striated bone horns, clawed gauntlets, angular brow & fanged maw.
    // Legs kept cleanly inside ENEMY_LEGS.chaser (y>=94, left 29..61 pivot 45, right 68..100 pivot 82).
    for (const [cx, flip] of [[45, -1], [82, 1]] as const) {
      const lg = c.createLinearGradient(cx - 10, 90, cx + 11, 123);
      lg.addColorStop(0, '#c67c93');
      lg.addColorStop(0.55, '#864864');
      lg.addColorStop(1, '#4c253c');
      poly(c, [cx - 10, 90, cx + 10, 90, cx + 9, 113, cx + 13 * flip, 121, cx - 13 * flip, 122, cx - 9, 113], lg, INK, 1.9);
      // Sculpted knee & shin highlight
      poly(c, [cx - 6, 94, cx + 5.5, 94, cx + 4.5, 112, cx - 5, 113.5], '#cf889c', '#69344f', 1.0);
      const knee = c.createRadialGradient(cx - 1.5, 102, 0.5, cx - 1, 104, 5.8);
      knee.addColorStop(0, '#f5c6ca');
      knee.addColorStop(0.65, '#d690a0');
      knee.addColorStop(1, 'rgba(134, 72, 100, 0)');
      c.fillStyle = knee;
      c.beginPath();
      c.ellipse(cx - 1, 104, 5.6, 5, 0, 0, Math.PI * 2);
      c.fill();
      // Razor ivory toe claws
      for (let i = -1; i <= 1; i++) {
        const cg = c.createLinearGradient(cx + i * 7, 115, cx + i * 7, 125);
        cg.addColorStop(0, '#fff4dc');
        cg.addColorStop(1, '#c9ab85');
        poly(c, [cx + i * 7 - 2.6, 115, cx + i * 7 + 0.2 * flip, 125.5, cx + i * 7 + 3, 116], cg, INK, 1.35);
      }
    }

    // Curved ridged ivory bone horns with dark root cuffs
    for (const [bx, side] of [[31, -1], [97, 1]] as const) {
      const hornPts = [bx, 42, bx + side * 20, 7, bx + side * 4, 23, bx - side * 14, 30];
      const hg = c.createLinearGradient(bx - side * 10, 38, bx + side * 18, 9);
      hg.addColorStop(0, '#784659');
      hg.addColorStop(0.32, '#d1b096');
      hg.addColorStop(0.75, '#f7e9cf');
      hg.addColorStop(1, '#fff9eb');
      poly(c, hornPts, hg, INK, 1.9);
      clipPoly(c, hornPts, () => {
        c.strokeStyle = 'rgba(116, 76, 68, 0.65)';
        c.lineWidth = 1.4;
        for (let r = 0; r < 4; r++) {
          const t = 0.22 + r * 0.17;
          const hx = bx - side * 6 + side * 24 * t;
          const hy = 34 - 24 * t;
          c.beginPath();
          c.moveTo(hx - side * 4, hy + 4);
          c.quadraticCurveTo(hx, hy + 1, hx + side * 5, hy - 2);
          c.stroke();
        }
        // Specular ridge along outer horn curve
        c.strokeStyle = 'rgba(255, 250, 238, 0.7)';
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(bx - side * 7, 30);
        c.quadraticCurveTo(bx + side * 4, 22, bx + side * 16, 11);
        c.stroke();
      });
      // Dark chitin horn base collar
      poly(c, [bx - side * 11, 31, bx + side * 2, 38, bx - side * 2, 42, bx - side * 13, 35], '#4f243b', INK, 1.4);
    }

    // Muscular clawed forearms & wrist bracers
    for (const [ax, side] of [[20.5, -1], [107.5, 1]] as const) {
      c.fillStyle = INK;
      c.beginPath();
      c.ellipse(ax, 78, 11.2, 16.2, side * 0.16, 0, Math.PI * 2);
      c.fill();
      const ag = c.createRadialGradient(ax - 2.5 * side, 71, 2, ax, 78, 16);
      ag.addColorStop(0, '#f2bcc0');
      ag.addColorStop(0.58, '#bc6d85');
      ag.addColorStop(1, '#5e2f48');
      c.fillStyle = ag;
      c.beginPath();
      c.ellipse(ax, 77.5, 9.2, 14, side * 0.16, 0, Math.PI * 2);
      c.fill();
      // Subtle iron wrist band
      c.strokeStyle = '#3b2b3d';
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(ax - 7, 83);
      c.quadraticCurveTo(ax, 85.5, ax + 7, 83);
      c.stroke();
      c.strokeStyle = '#d4b494';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(ax - 6, 82.2);
      c.quadraticCurveTo(ax, 84.4, ax + 6, 82.2);
      c.stroke();
      for (const ox of [-4.5, 1.5]) {
        poly(c, [ax + ox, 86.5, ax + ox + side * 2.5, 98, ax + ox + 4.2, 88], '#faebd0', INK, 1.3);
      }
    }

    // Main sculpted round imp torso with rich rim light, cool under-AO & chest musculature
    c.fillStyle = INK;
    c.beginPath();
    c.roundRect(21.5, 26.5, 85, 69, 27);
    c.fill();
    const bg = c.createRadialGradient(52, 41, 5, 64, 62, 52);
    bg.addColorStop(0, '#f2bcc0');
    bg.addColorStop(0.42, '#c87790');
    bg.addColorStop(0.78, '#854563');
    bg.addColorStop(1, '#4c243d');
    c.fillStyle = bg;
    c.beginPath();
    c.roundRect(24.5, 29.5, 79, 63, 24);
    c.fill();

    // Clipped internal anatomical shading: top warm rim, bottom cool AO, subtle cheek contours
    c.save();
    c.beginPath();
    c.roundRect(24.5, 29.5, 79, 63, 24);
    c.clip();
    const ao = c.createLinearGradient(64, 72, 64, 94);
    ao.addColorStop(0, 'rgba(42, 16, 36, 0)');
    ao.addColorStop(1, 'rgba(34, 14, 30, 0.58)');
    c.fillStyle = ao;
    c.fillRect(24, 70, 80, 26);

    c.strokeStyle = 'rgba(255, 234, 228, 0.68)';
    c.lineWidth = 2.6;
    c.beginPath();
    c.arc(62, 56, 29.5, -Math.PI * 0.84, -Math.PI * 0.16);
    c.stroke();
    // Subtle dark spine/forehead V-ridge
    c.strokeStyle = 'rgba(78, 34, 58, 0.42)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(64, 30);
    c.lineTo(64, 44);
    c.stroke();
    c.restore();

    // Fierce slit-pupil molten amber eyes + heavy sculpted brow ridge
    glowEye(c, 48, 57, 5.2, 6.2, '#ffe078', 'rgba(255, 194, 76, 0.62)', true);
    glowEye(c, 79, 57, 5.2, 6.2, '#ffe078', 'rgba(255, 194, 76, 0.62)', true);
    c.strokeStyle = '#4e223b';
    c.lineWidth = 4.2;
    c.beginPath();
    c.moveTo(34, 46.5);
    c.lineTo(54.5, 52.5);
    c.moveTo(93, 46.5);
    c.lineTo(73.5, 52.5);
    c.stroke();
    c.strokeStyle = '#ffd4d0';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(36, 44.5);
    c.lineTo(53.5, 49.5);
    c.moveTo(91, 44.5);
    c.lineTo(74.5, 49.5);
    c.stroke();

    // Snarling jaw with layered fangs & crimson mouth interior
    const mg = c.createLinearGradient(64, 69, 64, 84);
    mg.addColorStop(0, '#2a1122');
    mg.addColorStop(1, '#5c1f35');
    c.fillStyle = mg;
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(64, 76.5, 17.5, 7.2, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    // Lower gum/tongue glint
    c.fillStyle = '#9e3b56';
    c.beginPath();
    c.ellipse(64, 80.5, 9.5, 2.6, 0, 0, Math.PI * 2);
    c.fill();
    for (const [fx, h] of [[49.5, 11], [60.5, 9.5], [71.5, 11]] as const) {
      poly(c, [fx, 70.5, fx + 3.4, 70.5 + h, fx + 6.8, 70.5], '#fff1d4', INK, 1.25);
    }
    // Lower side fangs
    for (const fx of [54.5, 68]) {
      poly(c, [fx, 83, fx + 2.4, 77.5, fx + 4.8, 83], '#f2dec0', INK, 1.1);
    }
    // Stitched battle scar on cheek
    c.strokeStyle = '#5e2842';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(85, 68);
    c.lineTo(91.5, 82);
    c.stroke();
    c.strokeStyle = '#ffd2cc';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(83, 72.5);
    c.lineTo(91.5, 70.5);
    c.moveTo(85, 77.5);
    c.lineTo(93.5, 75.5);
    c.stroke();
  } else if (kind === 'swift') {
    // Sleek emerald blade-mantis with multi-faceted chitin carapace, translucent wing membranes & scythe legs.
    // Legs kept cleanly inside ENEMY_LEGS.swift (y>=99, left 0..50 pivot 34, right 78..128 pivot 96).
    const lLeg = [41, 88, 25, 97, 20.5, 108, 9.5, 116.5, 33, 114, 46, 98];
    const rLeg = [87, 88, 103, 97, 107.5, 108, 118.5, 116.5, 95, 114, 82, 98];
    const llg = c.createLinearGradient(12, 90, 44, 116);
    llg.addColorStop(0, '#99cf68');
    llg.addColorStop(0.55, '#4b7847');
    llg.addColorStop(1, '#264234');
    poly(c, lLeg, llg, INK, 1.9);
    poly(c, [37, 94, 27, 101, 21.5, 110, 32, 109, 41, 98], '#b4e47d', '#3e693e', 1);

    const rlg = c.createLinearGradient(84, 90, 116, 116);
    rlg.addColorStop(0, '#7eb55b');
    rlg.addColorStop(0.55, '#3b613f');
    rlg.addColorStop(1, '#1e352c');
    poly(c, rLeg, rlg, INK, 1.9);
    poly(c, [91, 94, 101, 101, 106.5, 110, 96, 109, 87, 98], '#93c769', '#2e5236', 1);

    for (const [cx, side] of [[18, -1], [110, 1]] as const) {
      for (let i = 0; i < 3; i++) {
        poly(c, [cx + i * side * 4.5, 108, cx + side * (7.2 + i * 4.5), 118.5, cx + side * (1 + i * 4.5), 113], '#eef9c8', INK, 1.25);
      }
    }

    // Translucent swept wing-crest fins behind carapace
    const wingGrad = c.createLinearGradient(10, 74, 118, 98);
    wingGrad.addColorStop(0, '#447052');
    wingGrad.addColorStop(0.5, '#25423a');
    wingGrad.addColorStop(1, '#39614a');
    poly(c, [24, 74, 9, 100, 39, 92, 64, 101, 89, 92, 119, 100, 104, 74, 64, 14], wingGrad, INK, 2.0);
    // Wing vein highlights
    c.strokeStyle = 'rgba(198, 240, 146, 0.45)';
    c.lineWidth = 1.25;
    c.beginPath();
    c.moveTo(27, 81);
    c.lineTo(14, 96);
    c.moveTo(31, 85);
    c.lineTo(24, 94);
    c.moveTo(101, 81);
    c.lineTo(114, 96);
    c.moveTo(97, 85);
    c.lineTo(104, 94);
    c.stroke();

    // Multi-faceted aerodynamic triangular chitin carapace
    const bodyPts = [23.5, 83, 49, 26, 64, 10.5, 79, 26, 104.5, 83, 73, 97, 55, 97];
    const sg = c.createLinearGradient(30, 16, 98, 96);
    sg.addColorStop(0, '#d8f58e');
    sg.addColorStop(0.38, '#7eb856');
    sg.addColorStop(0.75, '#426e44');
    sg.addColorStop(1, '#234034');
    poly(c, bodyPts, sg, INK, 2.0);

    clipPoly(c, bodyPts, () => {
      // Segmented chitin plate seams
      c.strokeStyle = 'rgba(26, 48, 36, 0.55)';
      c.lineWidth = 1.6;
      for (const y of [45, 62, 78]) {
        c.beginPath();
        c.moveTo(26, y + 6);
        c.quadraticCurveTo(64, y - 5, 102, y + 6);
        c.stroke();
      }
      // Left metallic specular ridge
      poly(c, [33, 81, 61, 18, 69, 36, 56, 91], 'rgba(208, 247, 134, 0.48)', INK, 0);
      // Dark right contour shadow
      poly(c, [74, 24, 104, 83, 76, 96, 67, 46], 'rgba(22, 42, 36, 0.35)', INK, 0);
    });

    // Forehead diamond crest plate
    poly(c, [48.5, 48.5, 64, 25, 79.5, 48.5, 73, 58.5, 55, 58.5], '#def7a1', '#487542', 1.3);
    c.strokeStyle = 'rgba(255, 255, 224, 0.72)';
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(54, 46);
    c.lineTo(64, 29);
    c.stroke();

    // Swept razor ear-blades
    const elg = c.createLinearGradient(29, 9, 58, 36);
    elg.addColorStop(0, '#ebffa8');
    elg.addColorStop(1, '#6fa354');
    poly(c, [44, 37, 28, 8.5, 58, 25], elg, INK, 1.75);
    const erg = c.createLinearGradient(99, 9, 70, 36);
    erg.addColorStop(0, '#c8ec8a');
    erg.addColorStop(1, '#4d7d47');
    poly(c, [84, 37, 100, 8.5, 70, 25], erg, INK, 1.75);

    // Tucked mantis flank scythes
    poly(c, [24, 71, 15, 82, 29, 86, 33, 76], '#e6f5b8', INK, 1.45);
    poly(c, [104, 71, 113, 82, 99, 86, 95, 76], '#c9e096', INK, 1.45);

    // Dorsal crest spikes
    for (const [x, y] of [[64, 37], [64, 91]]) {
      poly(c, [x - 4.2, y, x, y - 9.5, x + 4.2, y + 1], '#efffbc', INK, 1.35);
    }

    // Dark hunter mask stripe + predatory slit eyes & jagged grin
    poly(c, [36, 56, 64, 62, 92, 56, 86, 73, 64, 70, 42, 73], 'rgba(24, 44, 36, 0.55)', INK, 0);
    glowEye(c, 49, 65, 4.7, 5.4, '#ffeb78', 'rgba(255, 224, 88, 0.65)', true);
    glowEye(c, 79, 65, 4.7, 5.4, '#ffeb78', 'rgba(255, 224, 88, 0.65)', true);
    c.strokeStyle = '#1f362d';
    c.lineWidth = 3.4;
    c.beginPath();
    c.moveTo(36, 53);
    c.lineTo(55, 59.5);
    c.moveTo(92, 53);
    c.lineTo(73, 59.5);
    c.stroke();

    c.fillStyle = INK;
    c.beginPath();
    c.ellipse(64, 82, 13.5, 5.2, 0, 0, Math.PI * 2);
    c.fill();
    for (const tx of [55.5, 64, 72.5]) {
      poly(c, [tx - 2.5, 78, tx, 86.5, tx + 2.5, 78], '#faf8cc', INK, 1);
    }
  } else if (kind === 'ranged') {
    // Twilight-violet arcane acolyte with velvet pleated robes, gilded rune trim & shadowed cowl.
    // Dark inner robe back-hem
    poly(c, [24, 103, 94, 102, 78, 114, 58, 116, 36, 113], '#1b142e', INK, 1.5);

    const robePts = [34, 48, 79, 44, 99, 108, 71, 102, 58, 113, 40, 103, 20, 110];
    const rg = c.createLinearGradient(24, 44, 94, 110);
    rg.addColorStop(0, '#9d74cc');
    rg.addColorStop(0.45, '#62458c');
    rg.addColorStop(0.82, '#39275c');
    rg.addColorStop(1, '#22173a');
    poly(c, robePts, rg, INK, 2.0);

    clipPoly(c, robePts, () => {
      // Draped velvet folds
      const pl = c.createLinearGradient(32, 54, 58, 104);
      pl.addColorStop(0, 'rgba(202, 166, 245, 0.52)');
      pl.addColorStop(1, 'rgba(130, 94, 184, 0.08)');
      poly(c, [38, 54, 58, 66, 48, 104, 25, 106], pl, INK, 0);
      poly(c, [68, 60, 77, 50, 92, 104, 69, 99], 'rgba(26, 17, 46, 0.56)', INK, 0);
      // Central tabard strip
      poly(c, [51, 68, 67, 68, 65, 112, 53, 112], 'rgba(34, 22, 58, 0.45)', 'rgba(235, 202, 140, 0.42)', 1.1);
      // Gilded rune hem band
      c.strokeStyle = '#efd292';
      c.lineWidth = 2.1;
      c.beginPath();
      c.moveTo(24, 103);
      c.lineTo(41, 98);
      c.lineTo(58, 107);
      c.lineTo(72, 97);
      c.lineTo(94, 102);
      c.stroke();
      c.strokeStyle = 'rgba(255, 242, 204, 0.55)';
      c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(27, 99.5);
      c.lineTo(41, 95);
      c.lineTo(58, 103.5);
      c.lineTo(72, 94);
      c.lineTo(91, 98.5);
      c.stroke();
    });

    // Layered shoulder mantle plates with specular trim & bronze rivets
    const ml = c.createLinearGradient(28, 60, 56, 82);
    ml.addColorStop(0, '#9674c4');
    ml.addColorStop(1, '#553d7d');
    poly(c, [32, 60, 58, 70, 48, 82, 27, 73], ml, INK, 1.75);
    const mr = c.createLinearGradient(66, 58, 92, 81);
    mr.addColorStop(0, '#7d5ea8');
    mr.addColorStop(1, '#443069');
    poly(c, [66, 69, 82, 58, 93, 71, 73, 81], mr, INK, 1.75);
    rivet(c, 42, 69, 1.9);
    rivet(c, 78, 69, 1.9);

    // Chest arcane filigree diamond & glowing amethyst clasp
    c.strokeStyle = '#efd292';
    c.lineWidth = 1.7;
    c.beginPath();
    c.moveTo(49, 88);
    c.lineTo(59, 78.5);
    c.lineTo(69, 88);
    c.lineTo(59, 97.5);
    c.closePath();
    c.stroke();
    jewel(c, 59, 88, 5.6, '#c296fa', '#f4e0ff', 'rgba(204, 156, 255, 0.52)');

    // Sculpted pointed arcane hood + abyssal shadow interior + glowing amethyst eyes
    const hoodPts = [26.5, 49, 38, 24.5, 62, 10.5, 83.5, 24, 92.5, 49, 78, 67, 41, 66];
    const hg = c.createLinearGradient(32, 14, 88, 66);
    hg.addColorStop(0, '#b58be6');
    hg.addColorStop(0.5, '#724fa3');
    hg.addColorStop(1, '#392659');
    poly(c, hoodPts, hg, INK, 2.0);
    clipPoly(c, hoodPts, () => {
      c.strokeStyle = 'rgba(244, 224, 255, 0.58)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(35, 39);
      c.quadraticCurveTo(44, 22, 62, 13.5);
      c.stroke();
    });
    poly(c, [37, 46, 46, 30, 64, 24, 78, 34, 82, 49, 72, 60, 44, 60], '#181428', '#d4b4f5', 1.75);
    glowEye(c, 52, 45, 4.0, 3.2, '#f2ceff', 'rgba(226, 168, 255, 0.78)');
    glowEye(c, 69, 45, 4.0, 3.2, '#f2ceff', 'rgba(226, 168, 255, 0.78)');

    // Gloved casting hand
    const handGrad = c.createRadialGradient(90, 70, 1, 92, 73, 10);
    handGrad.addColorStop(0, '#dbb8f2');
    handGrad.addColorStop(1, '#7c5c9c');
    c.fillStyle = handGrad;
    c.strokeStyle = INK;
    c.lineWidth = 1.7;
    c.beginPath();
    c.roundRect(85, 66, 14.5, 13.5, 5);
    c.fill();
    c.stroke();

    if (includeFocus) paintCoreEnemyFocusCanvas(c, 'ranged', 'normal');
  } else if (kind === 'brute') {
    // Monumental forged-sandstone & weathered-bronze war golem with cyan rune-furnace core.
    // Boots kept cleanly inside ENEMY_LEGS.brute (y>=110, left 34..60 pivot 46, right 73..99 pivot 85).
    for (const lx of [35, 74]) {
      const bg = c.createLinearGradient(lx, 103, lx + 23, 118);
      bg.addColorStop(0, '#54453d');
      bg.addColorStop(1, '#261f22');
      c.fillStyle = bg;
      c.strokeStyle = INK;
      c.lineWidth = 1.9;
      c.beginPath();
      c.roundRect(lx, 103, 23, 15, 4);
      c.fill();
      c.stroke();
      const toeGrad = c.createLinearGradient(lx + 2, 110, lx + 21, 117);
      toeGrad.addColorStop(0, '#d6b076');
      toeGrad.addColorStop(1, '#7a5937');
      poly(c, [lx + 2, 110.5, lx + 21, 110.5, lx + 20, 117, lx + 3, 117], toeGrad, INK, 1.25);
      c.strokeStyle = '#fff0c4';
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(lx + 4, 112.4);
      c.lineTo(lx + 19, 112.4);
      c.stroke();
    }

    // Massive chiseled sandstone torso
    const torsoPts = [12, 39, 28, 25, 100, 25, 116, 41, 118, 103, 100, 112, 28, 112, 9, 100];
    const tg = c.createLinearGradient(14, 22, 112, 110);
    tg.addColorStop(0, '#967652');
    tg.addColorStop(0.45, '#66503e');
    tg.addColorStop(0.85, '#42332d');
    tg.addColorStop(1, '#2a2020');
    poly(c, torsoPts, tg, INK, 2.2);

    // Subtle stone battle cracks on chest
    clipPoly(c, torsoPts, () => {
      c.strokeStyle = 'rgba(28, 20, 22, 0.55)';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(38, 86);
      c.lineTo(44, 96);
      c.lineTo(39, 104);
      c.moveTo(92, 68);
      c.lineTo(86, 78);
      c.stroke();
    });

    // Forged bronze shoulder pauldrons with warm beveled sheen
    for (const [pts, topPts, rx] of [
      [[10, 44, 26, 30, 42, 38, 41, 66, 16, 77, 8, 65], [13, 44, 26, 33.5, 37.5, 40, 34, 52, 14, 56], 21],
      [[118, 44, 102, 30, 86, 38, 87, 66, 112, 77, 120, 65], [115, 44, 102, 33.5, 90.5, 40, 94, 52, 114, 56], 107],
    ] as const) {
      const pg = c.createLinearGradient(pts[0], 30, pts[8], 76);
      pg.addColorStop(0, '#c29864');
      pg.addColorStop(0.55, '#8a6642');
      pg.addColorStop(1, '#4f3829');
      poly(c, [...pts], pg, INK, 1.9);
      const hg = c.createLinearGradient(topPts[0], 33, topPts[6], 56);
      hg.addColorStop(0, '#f5d59c');
      hg.addColorStop(1, '#be955c');
      poly(c, [...topPts], hg, '#755333', 1.1);
      rivet(c, rx, 46, 2.0);
    }

    // Heavy beveled siege helm
    const headPts = [31, 24, 43, 12, 85, 12, 97, 25, 93, 68, 78, 81, 48, 81, 33, 66];
    const hdg = c.createLinearGradient(32, 12, 94, 80);
    hdg.addColorStop(0, '#d4aa6e');
    hdg.addColorStop(0.5, '#a87f4c');
    hdg.addColorStop(1, '#61452e');
    poly(c, headPts, hdg, INK, 2.0);
    const browGrad = c.createLinearGradient(36, 15, 90, 38);
    browGrad.addColorStop(0, '#f7d89e');
    browGrad.addColorStop(1, '#c99f65');
    poly(c, [35, 25, 45, 15.5, 83, 15.5, 92, 25, 82, 38, 46, 38], browGrad, '#87633b', 1.2);
    poly(c, [84, 38, 94, 27, 90, 65, 77, 76, 75, 46], 'rgba(72, 48, 32, 0.55)', INK, 0);

    // Glowing cyan furnace eyes & riveted jaw grate
    glowEye(c, 48, 49, 5, 6, '#9cf6ff', 'rgba(126, 236, 255, 0.72)');
    glowEye(c, 79, 49, 5, 6, '#9cf6ff', 'rgba(126, 236, 255, 0.72)');
    c.strokeStyle = '#4e3524';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(37, 36);
    c.lineTo(54, 41);
    c.moveTo(91, 36);
    c.lineTo(74, 41);
    c.stroke();

    poly(c, [43, 65, 85, 65, 80, 78, 48, 78], '#3b2b22', INK, 1.75);
    c.strokeStyle = '#dfb87d';
    c.lineWidth = 2.1;
    for (const gx of [51, 59, 67, 75]) {
      c.beginPath();
      c.moveTo(gx, 67.5);
      c.lineTo(gx, 75.5);
      c.stroke();
    }

    // Colossal riveted siege gauntlets
    for (const [gPts, capPts, knuckles, rx] of [
      [[14, 76, 40, 74, 43, 105, 18, 109, 9, 98], [17, 78.5, 36.5, 77.5, 38.5, 91, 15.5, 92], [19, 29], 22],
      [[88, 74, 114, 76, 119, 98, 110, 109, 85, 105], [91.5, 77.5, 111, 78.5, 112.5, 92, 89.5, 91], [97, 107], 106],
    ] as const) {
      const gg = c.createLinearGradient(gPts[0], 74, gPts[4], 108);
      gg.addColorStop(0, '#c2945c');
      gg.addColorStop(0.6, '#8f683e');
      gg.addColorStop(1, '#543c29');
      poly(c, [...gPts], gg, INK, 1.9);
      poly(c, [...capPts], '#e6c286', '#7d5a37', 1.1);
      c.strokeStyle = '#4f3827';
      c.lineWidth = 2.5;
      for (const kx of knuckles) {
        c.beginPath();
        c.moveTo(kx, 93);
        c.lineTo(kx, 103.5);
        c.stroke();
        rivet(c, kx, 93, 1.5);
      }
      rivet(c, rx, 84, 2.0);
    }

    // Reinforced war-belt buckle & glowing turquoise keystone core
    poly(c, [44, 83, 84, 83, 80, 106, 64, 111.5, 48, 106], '#594a3f', INK, 1.9);
    poly(c, [48, 86, 80, 86, 76, 102, 52, 102], '#c49b63', '#6b4e32', 1.25);
    jewel(c, 64, 95, 11.2, '#62ced9', '#dcfeff', 'rgba(118, 234, 250, 0.65)');
  } else {
    // Artillery: levitating astral chronomancer with layered sapphire vestments & twin hand foci.
    c.fillStyle = 'rgba(20, 16, 36, 0.45)';
    c.beginPath();
    c.ellipse(64, 108, 34, 8, 0, 0, Math.PI * 2);
    c.fill();

    // Layered ceremonial sapphire robes
    const robePts = [29, 101, 41, 47, 64, 29, 87, 47, 101, 101, 79, 111, 51, 111];
    const ag = c.createLinearGradient(30, 34, 98, 109);
    ag.addColorStop(0, '#9699db');
    ag.addColorStop(0.45, '#595c96');
    ag.addColorStop(0.85, '#343666');
    ag.addColorStop(1, '#1e2042');
    poly(c, robePts, ag, INK, 2.0);

    clipPoly(c, robePts, () => {
      poly(c, [42, 48, 64, 33, 79, 50, 68, 98, 49, 99], 'rgba(176, 180, 240, 0.45)', INK, 0);
      poly(c, [72, 48, 88, 52, 95, 102, 74, 108], 'rgba(22, 24, 52, 0.45)', INK, 0);
      // Starlight gold chevron embroidery
      c.strokeStyle = '#f2d89c';
      c.lineWidth = 2.0;
      c.beginPath();
      c.moveTo(45, 84);
      c.lineTo(64, 102);
      c.lineTo(83, 84);
      c.stroke();
      c.strokeStyle = 'rgba(242, 216, 156, 0.45)';
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(48, 92);
      c.lineTo(64, 107);
      c.lineTo(80, 92);
      c.stroke();
    });

    // Structured astral shoulder plates
    poly(c, [37, 56, 53, 60, 48, 79, 31, 75], '#6367a0', INK, 1.75);
    poly(c, [75, 60, 91, 56, 97, 75, 80, 79], '#4d5185', INK, 1.75);
    rivet(c, 44, 63, 1.8);
    rivet(c, 84, 63, 1.8);
    rivet(c, 64, 99, 1.8);

    // Deep starry hood interior & luminous starlight eyes
    c.fillStyle = '#19172e';
    c.strokeStyle = '#d4c4ff';
    c.lineWidth = 1.65;
    c.beginPath();
    c.ellipse(64, 48, 18, 13, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    glowEye(c, 56, 48, 3.6, 3.2, '#f2e2ff', 'rgba(208, 186, 255, 0.78)');
    glowEye(c, 72, 48, 3.6, 3.2, '#f2e2ff', 'rgba(208, 186, 255, 0.78)');
    jewel(c, 64, 78, 7.2, '#ab8ef0', '#f0e4ff', 'rgba(186, 156, 255, 0.52)');

    // Twin levitating hand crystal foci
    for (const hx of [24.5, 103.5]) {
      c.strokeStyle = '#e6d2ff';
      c.lineWidth = 1.55;
      c.beginPath();
      c.ellipse(hx, 67, 13, 6.2, 0, 0, Math.PI * 2);
      c.stroke();
      jewel(c, hx, 67, 9.2, '#9e82de', '#f2e4ff', 'rgba(190, 158, 255, 0.62)');
    }

    if (includeFocus) paintCoreEnemyFocusCanvas(c, 'artillery', 'normal');
  }
}

/** Paint full core enemy artwork (body + any static focus) for previews and portraits. */
export function paintCoreEnemyCanvas(c: Ctx, kind: 'chaser' | 'swift' | 'ranged' | 'brute' | 'artillery'): void {
  paintCoreEnemyBodyCanvas(c, kind, true);
}

/** Paint Triple-Sigil Artillery body without the animated overhead triple-crystal focus. */
export function paintTripleArtilleryBodyCanvas(c: Ctx, includeFocus = true): void {
  c.lineJoin = 'round';
  c.lineCap = 'round';

  c.fillStyle = 'rgba(20, 14, 34, 0.5)';
  c.beginPath();
  c.ellipse(64, 108, 35, 8.2, 0, 0, Math.PI * 2);
  c.fill();

  // Deep royal-plum ceremonial vestments
  const robePts = [30, 101, 42, 48, 64, 34, 86, 48, 100, 101, 78, 111, 50, 111];
  const rg = c.createLinearGradient(30, 36, 98, 109);
  rg.addColorStop(0, '#aa74c9');
  rg.addColorStop(0.5, '#60418a');
  rg.addColorStop(0.85, '#372459');
  rg.addColorStop(1, '#21153b');
  poly(c, robePts, rg, INK, 2.0);

  clipPoly(c, robePts, () => {
    poly(c, [42, 52, 62, 38, 64, 98, 46, 104], 'rgba(210, 162, 236, 0.45)', INK, 0);
    poly(c, [66, 40, 84, 53, 91, 104, 70, 103], 'rgba(30, 18, 52, 0.52)', INK, 0);
    c.strokeStyle = '#f5d29c';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(46, 81);
    c.lineTo(64, 97);
    c.lineTo(82, 81);
    c.stroke();
  });

  // Forged gilded 3-pronged astral crown
  const cg = c.createLinearGradient(36, 15, 92, 42);
  cg.addColorStop(0, '#ffe8b0');
  cg.addColorStop(0.55, '#cf9f5f');
  cg.addColorStop(1, '#7a5632');
  poly(c, [42, 41, 35, 22, 52, 30, 64, 14.5, 76, 30, 93, 22, 86, 41, 64, 36], cg, INK, 1.85);
  poly(c, [46, 38, 40, 26, 54, 33, 64, 19.5, 74, 33, 88, 26, 82, 38], '#ffebb8', INK, 0);

  // Hood shadow & rose-starlight eyes
  c.fillStyle = '#19132a';
  c.strokeStyle = '#f5c2ec';
  c.lineWidth = 1.6;
  c.beginPath();
  c.ellipse(64, 53, 17, 12, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  glowEye(c, 56, 53, 3.6, 3.1, '#ffd8f4', 'rgba(255, 168, 226, 0.82)');
  glowEye(c, 72, 53, 3.6, 3.1, '#ffd8f4', 'rgba(255, 168, 226, 0.82)');

  for (const hx of [25.5, 102.5]) {
    jewel(c, hx, 68, 8.5, '#c890e6', '#f9e4ff', 'rgba(212, 154, 245, 0.52)');
  }
  jewel(c, 64, 78, 7.6, '#e2a0f4', '#fff2ff', 'rgba(234, 168, 255, 0.56)');

  if (includeFocus) paintCoreEnemyFocusCanvas(c, 'artillery', 'triple');
}

/** Paint upgraded Triple-Sigil Artillery composite on a fresh logical 128×128 Canvas. */
export function paintTripleArtilleryCanvas(c: Ctx): void {
  paintTripleArtilleryBodyCanvas(c, true);
}

/** Paint upgraded variant overlays directly onto the cloned base Canvas (128×128 logical space). */
export function paintVariantDetails(ctx: Ctx, variant: EnemyVariant, includeFocus = true): void {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (variant === 'splitter') {
    // Glowing bioluminescent teal spore sacs with specular bubble sheen & radiant fission seam
    for (const x of [38, 90]) {
      const aura = ctx.createRadialGradient(x, 22, 2, x, 22, 19);
      aura.addColorStop(0, 'rgba(116, 255, 214, 0.72)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(x, 22, 19, 0, Math.PI * 2);
      ctx.fill();

      const bulb = ctx.createRadialGradient(x - 3.2, 17.5, 1, x, 22, 11.2);
      bulb.addColorStop(0, '#f2fffb');
      bulb.addColorStop(0.5, '#68ebc6');
      bulb.addColorStop(1, '#226d62');
      ctx.fillStyle = bulb;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(x, 22, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#1f5750';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x - 3, 17);
      ctx.lineTo(x + 1, 22);
      ctx.lineTo(x - 2, 28);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.beginPath();
      ctx.ellipse(x - 3.8, 17.5, 3, 1.8, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(64, 32);
    ctx.lineTo(59, 53);
    ctx.lineTo(69, 73);
    ctx.lineTo(63, 93);
    ctx.strokeStyle = 'rgba(116, 255, 214, 0.62)';
    ctx.lineWidth = 9.5;
    ctx.stroke();
    ctx.strokeStyle = '#1d4743';
    ctx.lineWidth = 5.4;
    ctx.stroke();
    ctx.strokeStyle = '#c4ffe6';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    for (const [x, y] of [[45, 106], [82, 107]]) {
      ctx.fillStyle = '#92fae0';
      ctx.beginPath();
      ctx.ellipse(x, y, 5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (variant === 'dasher') {
    // Blazing forged-amber charging lance-horn & luminous kinetic slipstream chevrons
    const hg = ctx.createLinearGradient(50, 2, 76, 32);
    hg.addColorStop(0, '#fff5c4');
    hg.addColorStop(0.48, '#ff9442');
    hg.addColorStop(1, '#a63b26');
    poly(ctx, [46, 30, 64, 1, 82, 30, 64, 34.5], hg, INK, 2.0);
    poly(ctx, [55, 26, 64, 5.5, 73, 26], '#ffe8ad', INK, 0);
    for (const y of [75.5, 89.5]) {
      ctx.strokeStyle = 'rgba(255, 152, 68, 0.72)';
      ctx.lineWidth = 7.2;
      ctx.beginPath();
      ctx.moveTo(46, y);
      ctx.lineTo(64, y - 9);
      ctx.lineTo(82, y);
      ctx.stroke();
      ctx.strokeStyle = '#ffe4a8';
      ctx.lineWidth = 2.8;
      ctx.stroke();
    }
  } else if (variant === 'volley') {
    if (includeFocus) {
      for (const [x, y] of [[90, 20], [107.5, 6.5], [121, 20]]) {
        jewel(ctx, x, y, 7.6, '#ff6ec4', '#ffe4f7', 'rgba(255, 126, 206, 0.78)');
      }
    }
    ctx.strokeStyle = '#ffb8e8';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(33, 86);
    ctx.lineTo(46, 92);
    ctx.lineTo(59, 86);
    ctx.stroke();
    for (const x of [39, 46, 53]) {
      ctx.fillStyle = '#ffe4f6';
      ctx.beginPath();
      ctx.arc(x, 93, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (variant === 'guardian') {
    // Frost-forged steel tower shield — exact clip polygon [10,61],[44,53],[52,83],[32,113],[9,93]
    const shPts = [10, 61, 44, 53, 52, 83, 32, 113, 9, 93];
    const sh = ctx.createLinearGradient(10, 54, 50, 112);
    sh.addColorStop(0, '#e2f9ff');
    sh.addColorStop(0.4, '#79acc4');
    sh.addColorStop(1, '#2b4d69');
    poly(ctx, shPts, sh, INK, 2.2);
    clipPoly(ctx, shPts, () => {
      // Diagonal polished steel glint
      poly(ctx, [12, 74, 46, 56, 49, 64, 15, 84], 'rgba(255, 255, 255, 0.28)', INK, 0);
    });
    poly(ctx, [15, 65, 41, 59, 47, 82, 31, 105, 14, 90], '#5a8ca8', '#e0f6ff', 1.5);
    jewel(ctx, 30, 82, 11.8, '#7ce0f5', '#ebffff', 'rgba(146, 238, 255, 0.72)');
    for (const [rx, ry] of [[16, 67], [40, 63], [43, 83], [31, 103], [16, 90]]) rivet(ctx, rx, ry, 1.8);
    // Reinforced steel brow crest
    const bp = ctx.createLinearGradient(45, 12, 83, 19);
    bp.addColorStop(0, '#d2f2ff');
    bp.addColorStop(1, '#6f9cb5');
    poly(ctx, [45, 12, 83, 12, 79, 19, 49, 19], bp, INK, 1.75);
    ctx.strokeStyle = '#f0fcff';
    ctx.lineWidth = 1.5;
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
