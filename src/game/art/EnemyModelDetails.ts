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
    // Redesigned Bloodfang Fiend: hunched broad-shouldered demon hunter with swept bone horns,
    // angular fanged beast head, sweeping clawed predator arms & digitigrade beast legs.
    // Legs kept cleanly inside ENEMY_LEGS.chaser (y>=94, left 29..61 pivot 45, right 68..100 pivot 82).
    for (const [cx, flip] of [[45, -1], [82, 1]] as const) {
      // Digitigrade thigh-to-ankle haunch
      const legPts = [
        cx - 8 * flip, 92,
        cx + 9 * flip, 92,
        cx + 11 * flip, 106,
        cx + 6 * flip, 114,
        cx + 14 * flip, 121,
        cx - 10 * flip, 122,
        cx - 8 * flip, 112,
        cx - 11 * flip, 102,
      ];
      const lg = c.createLinearGradient(cx - 10, 92, cx + 12, 123);
      lg.addColorStop(0, '#c44a5c');
      lg.addColorStop(0.52, '#7d283f');
      lg.addColorStop(1, '#3d1425');
      poly(c, legPts, lg, INK, 1.85);
      // Armored dark-crimson shin plate & knee ridge
      poly(c, [cx - 5 * flip, 96, cx + 5 * flip, 96, cx + 6 * flip, 110, cx - 3 * flip, 111], '#e06c78', '#5c1d31', 1.0);
      poly(c, [cx - 3, 100, cx + 3, 100, cx + 2, 106, cx - 2, 106], '#ffb2ad', INK, 0);
      // Triple curved ivory beast claws
      for (let i = -1; i <= 1; i++) {
        const cg = c.createLinearGradient(cx + i * 6.5, 116, cx + i * 6.5, 125.5);
        cg.addColorStop(0, '#fff5de');
        cg.addColorStop(1, '#c4a17a');
        poly(c, [cx + i * 6.5 - 2.3, 116, cx + i * 6.5 + 1.4 * flip, 126, cx + i * 6.5 + 2.8, 117], cg, INK, 1.3);
      }
    }

    // Jagged dark dorsal spine ridge behind shoulders
    for (const [sx, sy, tipX, tipY] of [
      [48, 34, 41, 18], [58, 28, 56, 12], [70, 28, 72, 12], [80, 34, 87, 18],
    ] as const) {
      poly(c, [sx - 5, sy, tipX, tipY, sx + 5, sy], '#5e1e34', INK, 1.5);
      poly(c, [sx - 2, sy - 2, tipX, tipY + 2, sx + 1.5, sy - 2], '#e88b88', INK, 0);
    }

    // Sweeping wide clawed predator arms with bone elbow spurs & iron shackles
    for (const side of [-1, 1] as const) {
      const armPts = [
        64 + side * 26, 46,
        64 + side * 48, 56,
        64 + side * 56, 74,
        64 + side * 46, 89,
        64 + side * 34, 84,
        64 + side * 39, 71,
        64 + side * 27, 62,
      ];
      const ag = c.createLinearGradient(64 + side * 24, 46, 64 + side * 56, 89);
      ag.addColorStop(0, '#e36370');
      ag.addColorStop(0.52, '#a33148');
      ag.addColorStop(1, '#4c172a');
      poly(c, armPts, ag, INK, 1.85);
      // Shoulder muscle specular & bone elbow spur
      poly(c, [64 + side * 31, 49, 64 + side * 45, 58, 64 + side * 48, 67, 64 + side * 35, 59], 'rgba(255, 196, 184, 0.42)', INK, 0);
      poly(c, [64 + side * 47, 56, 64 + side * 60, 52, 64 + side * 53, 66], '#f2dfc0', INK, 1.45);
      // Forged iron wrist shackle
      const wx = 64 + side * 43, wy = 80;
      poly(c, [wx - 6, wy - 3, wx + 6, wy - 2, wx + 5, wy + 4, wx - 5, wy + 3], '#332638', INK, 1.3);
      rivet(c, wx, wy + 0.5, 1.35);
      // Three menacing curved ivory slash-claws
      for (const [ox, oy, tipX, tipY] of [
        [-5, 6, -9, 19],
        [0, 8, 0, 22],
        [5, 6, 8, 18],
      ] as const) {
        const bx = 64 + side * 41 + ox * side, by = 84 + oy;
        poly(c, [bx - 2.2, by, bx + tipX * side * 0.55, by + tipY * 0.72, bx + 2.4, by + 1], '#fff2d6', INK, 1.25);
      }
    }

    // V-tapered hunched muscular demon torso (broad armored shoulders -> lean sinewy waist)
    const torsoPts = [28, 44, 46, 32, 82, 32, 100, 44, 92, 72, 78, 95, 50, 95, 36, 72];
    const tg = c.createRadialGradient(58, 48, 6, 64, 65, 48);
    tg.addColorStop(0, '#f0717a');
    tg.addColorStop(0.42, '#bd3a52');
    tg.addColorStop(0.78, '#752239');
    tg.addColorStop(1, '#3c1224');
    poly(c, torsoPts, tg, INK, 2.0);

    clipPoly(c, torsoPts, () => {
      // Dark under-ribs & waist shadow
      const ao = c.createLinearGradient(64, 68, 64, 96);
      ao.addColorStop(0, 'rgba(36, 10, 24, 0)');
      ao.addColorStop(1, 'rgba(30, 8, 22, 0.62)');
      c.fillStyle = ao;
      c.fillRect(28, 66, 72, 32);
      // Layered dark crimson shoulder plates
      poly(c, [26, 44, 46, 32, 54, 52, 33, 60], '#6e1f36', INK, 1.4);
      poly(c, [102, 44, 82, 32, 74, 52, 95, 60], '#59182d', INK, 1.4);
      // Sculpted pectoral & abdominal rib ridges
      c.strokeStyle = 'rgba(255, 190, 178, 0.52)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(43, 68);
      c.quadraticCurveTo(54, 73, 63, 70);
      c.moveTo(85, 68);
      c.quadraticCurveTo(74, 73, 65, 70);
      c.stroke();
      c.strokeStyle = 'rgba(52, 14, 28, 0.55)';
      c.lineWidth = 1.5;
      for (const ry of [76, 84]) {
        c.beginPath();
        c.moveTo(51, ry);
        c.quadraticCurveTo(64, ry + 3, 77, ry);
        c.stroke();
      }
      // Subtle glowing ember core scar on sternum
      const cg = c.createRadialGradient(64, 77, 1, 64, 77, 10);
      cg.addColorStop(0, 'rgba(255, 186, 98, 0.72)');
      cg.addColorStop(1, 'rgba(255, 92, 62, 0)');
      c.fillStyle = cg;
      c.beginPath();
      c.arc(64, 77, 10, 0, Math.PI * 2);
      c.fill();
    });

    // Dark tattered loin-belt framing the waist
    poly(c, [46, 86, 82, 86, 78, 96, 64, 99, 50, 96], '#3a1b2d', INK, 1.6);
    rivet(c, 64, 91, 2.0);

    // Swept dramatic curved demon horns flanking the head
    for (const side of [-1, 1] as const) {
      const bx = 64 + side * 20;
      const hornPts = [
        bx, 36,
        bx + side * 14, 24,
        bx + side * 24, 6,
        bx + side * 8, 17,
        bx - side * 5, 28,
      ];
      const hg = c.createLinearGradient(bx - side * 4, 34, bx + side * 24, 7);
      hg.addColorStop(0, '#4f1b2e');
      hg.addColorStop(0.34, '#c79b80');
      hg.addColorStop(0.75, '#f7e6c4');
      hg.addColorStop(1, '#fffaf0');
      poly(c, hornPts, hg, INK, 1.85);
      clipPoly(c, hornPts, () => {
        c.strokeStyle = 'rgba(92, 46, 48, 0.65)';
        c.lineWidth = 1.3;
        for (let r = 0; r < 4; r++) {
          const t = 0.24 + r * 0.17;
          const hx = bx + side * 21 * t;
          const hy = 32 - 22 * t;
          c.beginPath();
          c.moveTo(hx - side * 4, hy + 4);
          c.lineTo(hx + side * 4, hy - 2);
          c.stroke();
        }
      });
    }

    // Distinct forward-thrust angular Bloodfang beast head & horned brow crest
    const headPts = [37, 43, 47, 25, 64, 21, 81, 25, 91, 43, 82, 64, 64, 70, 46, 64];
    const hdg = c.createRadialGradient(58, 34, 4, 64, 46, 30);
    hdg.addColorStop(0, '#ff8d8e');
    hdg.addColorStop(0.48, '#c93e56');
    hdg.addColorStop(1, '#631c33');
    poly(c, headPts, hdg, INK, 2.0);
    // Crown brow armor plate & warm rim highlight
    poly(c, [46, 27, 64, 21.5, 82, 27, 75, 38, 64, 42, 53, 38], '#8c263f', INK, 1.3);
    c.strokeStyle = 'rgba(255, 224, 214, 0.72)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(49, 27);
    c.lineTo(64, 23);
    c.lineTo(79, 27);
    c.stroke();

    // Fierce slanted molten-amber predator eyes
    glowEye(c, 51.5, 45.5, 4.9, 4.3, '#ffdf6b', 'rgba(255, 184, 58, 0.75)', true);
    glowEye(c, 76.5, 45.5, 4.9, 4.3, '#ffdf6b', 'rgba(255, 184, 58, 0.75)', true);
    c.strokeStyle = '#381020';
    c.lineWidth = 3.6;
    c.beginPath();
    c.moveTo(40, 38);
    c.lineTo(58, 43.5);
    c.moveTo(88, 38);
    c.lineTo(70, 43.5);
    c.stroke();

    // Wide roaring fang-lined beast maw with ember glow throat
    const jawPts = [47, 55, 64, 52, 81, 55, 76, 66, 64, 68, 52, 66];
    const jg = c.createLinearGradient(64, 52, 64, 68);
    jg.addColorStop(0, '#240b18');
    jg.addColorStop(0.6, '#5e1427');
    jg.addColorStop(1, '#c94336');
    poly(c, jawPts, jg, INK, 1.75);
    // Oversized curved outer sabre fangs + inner teeth
    poly(c, [49.5, 54.5, 53.5, 67, 56.5, 54.5], '#fff4db', INK, 1.2);
    poly(c, [71.5, 54.5, 74.5, 67, 78.5, 54.5], '#fff4db', INK, 1.2);
    for (const fx of [59, 65]) poly(c, [fx, 53.5, fx + 2.2, 60.5, fx + 4.4, 53.5], '#f5e2c4', INK, 1.0);
    for (const fx of [56.5, 67.5]) poly(c, [fx, 66.5, fx + 2, 61.5, fx + 4, 66.5], '#f2dec0', INK, 0.95);
  } else if (kind === 'swift') {
    // Redesigned Jade Scythe-Mantis: sleek insectoid-drake stalker with veined speed wings,
    // sweeping twin razor forearm scythe-blades, segmented emerald thorax & agile raptor legs.
    // Legs kept cleanly inside ENEMY_LEGS.swift (y>=95, left 18..64 pivot 45, right 64..110 pivot 83).
    for (const [px, side] of [[45, -1], [83, 1]] as const) {
      const legPts = [
        px - 5 * side, 92,
        px + 6 * side, 92,
        px + 12 * side, 103,
        px + 2 * side, 113,
        px + 14 * side, 121,
        px - 5 * side, 120,
        px - 9 * side, 111,
        px - 2 * side, 102,
      ];
      const lg = c.createLinearGradient(px - 10, 92, px + 14, 122);
      lg.addColorStop(0, '#9be06b');
      lg.addColorStop(0.55, '#3b7347');
      lg.addColorStop(1, '#1b382d');
      poly(c, legPts, lg, INK, 1.8);
      // Angular knee spur & pale-lime shin edge
      poly(c, [px + 6 * side, 100, px + 16 * side, 99, px + 9 * side, 107], '#dcf7a6', INK, 1.25);
      // Twin needle raptor talons
      for (const ox of [-2, 5]) {
        poly(c, [px + ox * side, 117, px + (ox + 6) * side, 125, px + (ox - 2.5) * side, 122], '#f2fad0', INK, 1.2);
      }
    }

    // Swept-back translucent veined speed wings (aerodynamic mantis silhouettes)
    for (const side of [-1, 1] as const) {
      const wingPts = [
        64 + side * 12, 46,
        64 + side * 52, 24,
        64 + side * 60, 44,
        64 + side * 45, 66,
        64 + side * 16, 64,
      ];
      const wg = c.createLinearGradient(64 + side * 12, 44, 64 + side * 58, 28);
      wg.addColorStop(0, 'rgba(72, 168, 122, 0.85)');
      wg.addColorStop(0.55, 'rgba(132, 232, 152, 0.58)');
      wg.addColorStop(1, 'rgba(218, 255, 196, 0.32)');
      poly(c, wingPts, wg, '#234a39', 1.65);
      // Delicate luminous wing veins
      c.strokeStyle = 'rgba(222, 255, 186, 0.72)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(64 + side * 16, 48);
      c.lineTo(64 + side * 50, 31);
      c.moveTo(64 + side * 18, 53);
      c.lineTo(64 + side * 53, 44);
      c.moveTo(64 + side * 18, 58);
      c.lineTo(64 + side * 43, 59);
      c.stroke();
    }

    // Iconic twin sweeping razor mantis forearm scythe-blades
    for (const side of [-1, 1] as const) {
      // Upper muscular forearm
      const armPts = [
        64 + side * 15, 50,
        64 + side * 34, 48,
        64 + side * 43, 62,
        64 + side * 31, 68,
        64 + side * 16, 61,
      ];
      const ag = c.createLinearGradient(64 + side * 14, 48, 64 + side * 43, 68);
      ag.addColorStop(0, '#9be06e');
      ag.addColorStop(1, '#315e3e');
      poly(c, armPts, ag, INK, 1.75);

      // Sweeping curved razor scythe blade
      const bladePts = [
        64 + side * 38, 56,
        64 + side * 58, 68,
        64 + side * 52, 95,
        64 + side * 35, 86,
        64 + side * 43, 73,
        64 + side * 30, 65,
      ];
      const bg = c.createLinearGradient(64 + side * 34, 56, 64 + side * 58, 95);
      bg.addColorStop(0, '#f4ffcf');
      bg.addColorStop(0.4, '#9ee670');
      bg.addColorStop(0.85, '#3b7349');
      bg.addColorStop(1, '#1e3e32');
      poly(c, bladePts, bg, INK, 1.85);
      // Razor-bright outer bevel highlight
      c.strokeStyle = '#f8ffe0';
      c.lineWidth = 2.1;
      c.beginPath();
      c.moveTo(64 + side * 40, 58);
      c.quadraticCurveTo(64 + side * 57, 72, 64 + side * 51.5, 92.5);
      c.stroke();
    }

    // Slender segmented emerald-chitin mantis thorax & narrow hourglass hunter waist
    const thoraxPts = [44, 48, 64, 38, 84, 48, 77, 74, 79, 95, 64, 100, 49, 95, 51, 74];
    const sg = c.createLinearGradient(44, 38, 84, 99);
    sg.addColorStop(0, '#cdf27c');
    sg.addColorStop(0.45, '#5da34c');
    sg.addColorStop(0.85, '#2b543b');
    sg.addColorStop(1, '#173028');
    poly(c, thoraxPts, sg, INK, 1.95);

    clipPoly(c, thoraxPts, () => {
      // Segmented chitin bands + glowing chartreuse core ribs
      c.strokeStyle = 'rgba(18, 42, 32, 0.68)';
      c.lineWidth = 1.6;
      for (const y of [58, 69, 80, 90]) {
        c.beginPath();
        c.moveTo(45, y);
        c.quadraticCurveTo(64, y + 4, 83, y);
        c.stroke();
      }
      // Luminous bio-energy sternum diamond
      poly(c, [64, 52, 71, 63, 64, 75, 57, 63], '#e4ff9e', '#3d7840', 1.1);
      // Right contour shadow
      poly(c, [70, 42, 85, 48, 80, 96, 67, 99], 'rgba(14, 34, 28, 0.36)', INK, 0);
    });

    // Twin long swept-back serrated emerald crest-antennae
    for (const side of [-1, 1] as const) {
      const antPts = [
        64 + side * 8, 25,
        64 + side * 30, 5,
        64 + side * 22, 19,
        64 + side * 14, 30,
      ];
      const ag = c.createLinearGradient(64 + side * 8, 28, 64 + side * 30, 5);
      ag.addColorStop(0, '#5a994a');
      ag.addColorStop(1, '#ecffb0');
      poly(c, antPts, ag, INK, 1.65);
    }

    // Sculpted angular insectoid-drake predator head
    const headPts = [44, 30, 54, 16, 64, 13, 74, 16, 84, 30, 74, 47, 64, 51, 54, 47];
    const hdg = c.createLinearGradient(46, 14, 82, 50);
    hdg.addColorStop(0, '#e3fc97');
    hdg.addColorStop(0.5, '#6cb350');
    hdg.addColorStop(1, '#2a5239');
    poly(c, headPts, hdg, INK, 1.95);
    // Forehead chevron crest + dark predator eye-mask
    poly(c, [55, 22, 64, 15, 73, 22, 64, 31], '#f0ffb8', '#467a3f', 1.1);
    poly(c, [46, 31, 64, 35, 82, 31, 77, 42, 64, 41, 51, 42], 'rgba(20, 40, 32, 0.72)', INK, 0);

    // Slanted predatory golden-lime compound eyes
    glowEye(c, 53, 35.5, 4.7, 3.8, '#fff078', 'rgba(255, 232, 84, 0.72)', true);
    glowEye(c, 75, 35.5, 4.7, 3.8, '#fff078', 'rgba(255, 232, 84, 0.72)', true);

    // Razor pincer mandibles
    poly(c, [53, 44, 59, 54, 62, 46], '#f4fcc8', INK, 1.25);
    poly(c, [75, 44, 69, 54, 66, 46], '#f4fcc8', INK, 1.25);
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
    // Glowing bioluminescent teal mitosis sacs erupting from hunched shoulders + radiant vertical fission crack
    for (const [x, y] of [[31, 34], [97, 34]] as const) {
      const aura = ctx.createRadialGradient(x, y, 2, x, y, 18);
      aura.addColorStop(0, 'rgba(116, 255, 214, 0.78)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(x, y, 18, 0, Math.PI * 2);
      ctx.fill();

      const bulb = ctx.createRadialGradient(x - 3, y - 4, 1, x, y, 10.8);
      bulb.addColorStop(0, '#f4fffb');
      bulb.addColorStop(0.5, '#64ecc6');
      bulb.addColorStop(1, '#1c665d');
      ctx.fillStyle = bulb;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(x, y, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#1b544d';
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(x - 3, y - 4);
      ctx.lineTo(x + 1, y);
      ctx.lineTo(x - 2, y + 6);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
      ctx.beginPath();
      ctx.ellipse(x - 3.6, y - 4.2, 3, 1.7, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Glowing fission seam splitting brow & sternum
    ctx.beginPath();
    ctx.moveTo(64, 24);
    ctx.lineTo(60, 40);
    ctx.lineTo(67, 54);
    ctx.lineTo(61, 74);
    ctx.lineTo(65, 92);
    ctx.strokeStyle = 'rgba(116, 255, 214, 0.65)';
    ctx.lineWidth = 8.5;
    ctx.stroke();
    ctx.strokeStyle = '#194540';
    ctx.lineWidth = 4.6;
    ctx.stroke();
    ctx.strokeStyle = '#c8ffe8';
    ctx.lineWidth = 2.0;
    ctx.stroke();
    // Glowing teal mitosis core & knee nodes
    jewel(ctx, 64, 77, 6.2, '#4ee0be', '#e8fff9', 'rgba(112, 255, 218, 0.72)');
    for (const [x, y] of [[45, 103], [82, 103]]) {
      ctx.fillStyle = '#92fae0';
      ctx.beginPath();
      ctx.ellipse(x, y, 4.5, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (variant === 'dasher') {
    // Blazing forged-amber lance-horn jutting from crown + superheated scythe edges + thorax chevrons
    const hg = ctx.createLinearGradient(52, 1, 76, 28);
    hg.addColorStop(0, '#fff7cc');
    hg.addColorStop(0.45, '#ff943d');
    hg.addColorStop(1, '#9e3522');
    poly(ctx, [53, 22, 64, 0.5, 75, 22, 64, 29], hg, INK, 1.9);
    poly(ctx, [58, 21, 64, 4.5, 70, 21], '#ffebb3', INK, 0);
    // Superheated glowing orange edges on both mantis scythes
    for (const side of [-1, 1] as const) {
      ctx.strokeStyle = 'rgba(255, 146, 62, 0.72)';
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.moveTo(64 + side * 40, 58);
      ctx.quadraticCurveTo(64 + side * 57, 72, 64 + side * 51.5, 92.5);
      ctx.stroke();
      ctx.strokeStyle = '#fff0b8';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
    // Kinetic speed chevrons along slender thorax
    for (const y of [68, 82]) {
      ctx.strokeStyle = 'rgba(255, 146, 62, 0.75)';
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.moveTo(51, y);
      ctx.lineTo(64, y - 8);
      ctx.lineTo(77, y);
      ctx.stroke();
      ctx.strokeStyle = '#ffebb3';
      ctx.lineWidth = 2.4;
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
